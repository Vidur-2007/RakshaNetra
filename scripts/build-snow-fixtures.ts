/**
 * Regenerates packages/contracts/fixtures/snow/*.json (docs/SPEC.md §7.6).
 * Run: npm run snow-fixtures
 *
 * Message, link and voice scores come from the real engine, offline, so spans, signals and risk
 * agree with the text. The case numbers follow docs/SPEC_A_AGENTS.md §3.4 and the link risk §4.1.
 * All content is synthetic: names, phones, UPI IDs, domains and the "SamplePay" app are invented.
 * Owner: Laptop A. Edit this script, never the JSON.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  AGENT_IDS,
  BRAND,
  CaseFileSchema,
  LinkIntelSchema,
  MediaReportSchema,
  PaymentScreenshotReportSchema,
  RehearsalSessionSchema,
  VoiceReportSchema,
  sha256Hex,
  type AgentId,
  type AgentStep,
  type AnalysisResult,
  type CaseFile,
  type Evidence,
  type EvidenceKind,
  type Finding,
  type LinkIntel,
  type MediaReport,
  type PaymentScreenshotReport,
  type RehearsalSession,
  type VoiceReport,
} from '@akshi/contracts';
import { analyze, inspectUrl, manipulationTactics } from '@akshi/engine';
import type { z } from 'zod';

const OUT = new URL('../packages/contracts/fixtures/snow/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const T0 = Date.parse('2026-12-10T15:30:00.000Z');
/** ISO time, `ms` after the case was opened */
const at = (ms: number) => new Date(T0 + ms).toISOString();

function write(name: string, schema: z.ZodType, value: unknown): void {
  const parsed = schema.parse(value);
  writeFileSync(new URL(`${name}.json`, OUT), `${JSON.stringify(parsed, null, 2)}\n`);
  console.log(`✓ ${name}.json`);
}

let nextId = 0;
/** Fixed, obviously synthetic version-4 UUIDs, so reruns give the same files. */
const uuid = () => `00000000-0000-4000-8000-${String(++nextId).padStart(12, '0')}`;

async function evidence(
  kind: EvidenceKind,
  label: string,
  /** the text itself, or for a file a stand-in that is hashed in its place */
  content: string,
  file?: { mime: string; sizeBytes: number },
): Promise<Evidence> {
  return {
    id: uuid(),
    kind,
    label,
    sha256: await sha256Hex(content),
    capturedAt: at(0),
    sizeBytes: file?.sizeBytes ?? new TextEncoder().encode(content).length,
    ...(file ? { mime: file.mime } : { preview: content.slice(0, 200) }),
  };
}

/** Engine result with the run-dependent fields pinned. */
async function engineResult(id: string, text: string): Promise<AnalysisResult> {
  const r = await analyze({
    kind: 'message',
    text,
    lang: 'en',
    options: { cloudAI: false, expandLinks: false, domainAge: false },
  });
  return {
    ...r,
    id,
    createdAt: at(0),
    latencyMs: 40,
    stages: r.stages.map((s) => ({ ...s, ms: 5 })),
  };
}

function messageFindings(r: AnalysisResult, evidenceId: string): Finding[] {
  return r.signals
    .filter((s) => s.weight > 0)
    .slice(0, 6)
    .map((s) => ({
      id: `msg.${s.id}`,
      level: s.weight >= 0.4 ? 'critical' : s.weight >= 0.2 ? 'warning' : 'notice',
      title: s.label,
      detail: s.detail,
      evidenceIds: [evidenceId],
    }));
}

/** A young domain with a password form, scored as SPEC_A §4.1 describes. */
async function youngLink(
  url: string,
  o: { domain: string; ageDays: number; title: string; evidenceId: string },
): Promise<LinkIntel> {
  const local = await inspectUrl(url, { expand: false, domainAge: false });
  const ids = [o.evidenceId];
  return {
    url,
    finalUrl: url,
    hops: 0,
    domain: o.domain,
    ageDays: o.ageDays,
    safeBrowsing: { checked: true, threats: [] },
    certFirstSeen: new Date(T0 - o.ageDays * 86_400_000).toISOString().slice(0, 10),
    dns: { resolves: true, mx: false, dmarc: null },
    page: {
      fetched: true,
      title: o.title,
      hasPasswordForm: true,
      externalFormAction: true,
      brandMentions: [],
    },
    findings: [
      {
        id: 'link.young_domain',
        level: 'critical',
        title: `This website was registered ${o.ageDays} days ago`,
        detail: `${o.domain} is very new. Scam sites are often only days old.`,
        evidenceIds: ids,
      },
      {
        id: 'link.password_form',
        level: 'warning',
        title: 'The page asks for a password',
        detail: 'A login form on a website this new is a common phishing trick.',
        evidenceIds: ids,
      },
      {
        id: 'link.new_certificate',
        level: 'notice',
        title: `The site's first certificate is ${o.ageDays} days old`,
        evidenceIds: ids,
      },
    ],
    riskScore: Math.min(100, Math.round(local.risk) + 20 + 10 + 20),
  };
}

// ───────────────────────────── case building ─────────────────────────────

type StepInput = Pick<AgentStep, 'summary' | 'findings' | 'riskScore'> & { ms: [number, number] };

function buildSteps(prefix: string, done: Partial<Record<AgentId, StepInput>>): AgentStep[] {
  return AGENT_IDS.map((agent) => {
    const d = done[agent];
    return d
      ? {
          id: `${prefix}-${agent}`,
          agent,
          status: 'done',
          startedAt: at(d.ms[0]),
          endedAt: at(d.ms[1]),
          summary: d.summary,
          findings: d.findings,
          riskScore: d.riskScore,
        }
      : {
          id: `${prefix}-${agent}`,
          agent,
          status: 'skipped',
          startedAt: null,
          endedAt: null,
          summary: 'Nothing for this agent to check.',
          findings: [],
          riskScore: null,
        };
  });
}

/** SPEC_A §3.4. The real `reconcile()` (packages/agents) must give the same numbers. */
function reconcile(steps: AgentStep[]): Pick<CaseFile, 'verdict' | 'riskScore' | 'confidence'> {
  const risky = steps.filter((s) => (s.riskScore ?? 0) >= 40);
  const corroborated = risky.length >= 2;
  let risk = Math.max(0, ...steps.map((s) => s.riskScore ?? 0)) + (corroborated ? 10 : 0);
  if (risky.length > 0 && risky.every((s) => s.agent === 'media')) risk = Math.min(risk, 69);
  risk = Math.min(100, risk);
  const alarming = steps.filter((s) =>
    s.findings.some((f) => f.level === 'warning' || f.level === 'critical'),
  ).length;
  const confidence = 0.5 + 0.1 * Math.min(3, alarming) + (corroborated ? 0.1 : 0);
  return {
    verdict: risk >= 70 ? 'scam' : risk >= 40 ? 'suspicious' : 'no_signs',
    riskScore: risk,
    confidence: Number(Math.min(0.95, Math.max(0.5, confidence)).toFixed(2)),
  };
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

// ───────────────────────────── media ─────────────────────────────

const photoIdCard = await evidence(
  'image',
  'officer-id-card.jpg',
  `${BRAND.name} sample file: officer-id-card.jpg`,
  { mime: 'image/jpeg', sizeBytes: 284_512 },
);
const portrait: MediaReport = {
  id: 'fx-media-ai-portrait',
  createdAt: at(1200),
  evidence: photoIdCard,
  kind: 'image',
  available: true,
  width: 1024,
  height: 1280,
  durationSec: null,
  exif: {},
  c2pa: { present: false, valid: null, generator: null, aiDeclared: false },
  aiScore: 0.93,
  aiModel: 'onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX',
  frames: [],
  signals: [
    {
      id: 'AI_MODEL_HIGH',
      level: 'warning',
      score: 0.93,
      note: 'The on-device model rates this image as very likely made with AI.',
    },
    {
      id: 'FREQUENCY_ARTIFACTS',
      level: 'notice',
      score: 0.61,
      note: 'The image has regular patterns that image generators often leave.',
    },
    { id: 'METADATA_STRIPPED', level: 'info', note: 'The file carries no metadata at all.' },
    {
      id: 'NO_CAMERA_METADATA',
      level: 'info',
      note: 'No camera make or model. Common for images shared in messaging apps.',
    },
  ],
  level: 'strong_concerns',
  latencyMs: 2380,
};
write('media-ai-portrait', MediaReportSchema, portrait);

write('media-camera-photo', MediaReportSchema, {
  id: 'fx-media-camera-photo',
  createdAt: at(0),
  evidence: await evidence('image', 'tea-cup.jpg', `${BRAND.name} sample file: tea-cup.jpg`, {
    mime: 'image/jpeg',
    sizeBytes: 2_418_300,
  }),
  kind: 'image',
  available: true,
  width: 4000,
  height: 3000,
  durationSec: null,
  exif: {
    Make: 'SamplePhone',
    Model: 'SamplePhone One',
    DateTimeOriginal: '2026-12-06T11:24:08.000Z',
    ModifyDate: '2026-12-06T11:24:08.000Z',
    ImageWidth: 4000,
    ImageHeight: 3000,
    Orientation: 1,
  },
  c2pa: { present: false, valid: null, generator: null, aiDeclared: false },
  aiScore: 0.04,
  aiModel: 'onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX',
  frames: [],
  signals: [],
  level: 'no_concerns_found',
  latencyMs: 2710,
} satisfies MediaReport);

// ───────────────────────────── voice ─────────────────────────────

const TRANSCRIPT =
  'This is Inspector Verma calling from CBI. A money laundering case is registered against your ' +
  'Aadhaar number and you are under digital arrest. Do not tell anyone in your family and do not ' +
  'cut this call. Transfer 49,000 rupees immediately to the verification account, otherwise ' +
  'police will come to your house today.';
const voiceAnalysis = await engineResult('fx-voice-analysis', TRANSCRIPT);
const voice: VoiceReport = {
  id: 'fx-voice-authority-demand',
  createdAt: at(1500),
  evidence: await evidence(
    'audio',
    'voice-note-officer.ogg',
    `${BRAND.name} sample file: voice-note-officer.ogg`,
    { mime: 'audio/ogg', sizeBytes: 61_870 },
  ),
  available: true,
  durationSec: 21.4,
  transcript: voiceAnalysis.text,
  transcriptSource: 'groq_whisper',
  transcriptLang: 'en',
  analysis: voiceAnalysis,
  flags: ['ASKS_MONEY', 'CLAIMS_AUTHORITY', 'URGENT', 'SECRECY'],
  tactics: manipulationTactics(voiceAnalysis.signals, 'en').map((t) => t.tactic),
  safeWordPrompt: true,
  latencyMs: 2950,
};
write('voice-authority-demand', VoiceReportSchema, voice);

// ───────────────────────────── digital arrest: message, link, QR, photo, voice note ──────────────

const ARREST_URL = 'https://cbi-clearance-portal.example/verify';
const ARREST_TEXT =
  'CBI notice: a money laundering case is registered on your Aadhaar. You are under digital ' +
  `arrest. Verify at ${ARREST_URL} now or call 98765 00021. Do not tell anyone.`;
const QR_UPI = 'court.fine.payment@paytm';
const ARREST_QR = `upi://pay?pa=${QR_UPI}&pn=Clearance%20Desk&am=49000&cu=INR&tn=Case%20clearance`;

const arrestText = await evidence('text', ARREST_TEXT.slice(0, 60), ARREST_TEXT);
const arrestQr = await evidence('qr', 'qr-clear-your-name.png', ARREST_QR);
const arrestMessage = await engineResult('fx-arrest-message', ARREST_TEXT);
const arrestLink = await youngLink(ARREST_URL, {
  domain: 'cbi-clearance-portal.example',
  ageDays: 3,
  title: 'Case clearance portal',
  evidenceId: arrestText.id,
});
write('link-young-domain', LinkIntelSchema, arrestLink);

const voiceRisk = Math.min(100, voiceAnalysis.riskScore + 10); // ASKS_MONEY with CLAIMS_AUTHORITY
const arrestMessageFindings: Finding[] = [
  ...messageFindings(arrestMessage, arrestText.id),
  {
    id: 'msg.QR_PAYS_OUT',
    level: 'critical',
    title: 'The QR code sends your money out',
    detail: `Scanning it pays ₹49,000 to ${QR_UPI}. It does not clear any case.`,
    evidenceIds: [arrestQr.id],
  },
];
const arrestSteps = buildSteps('fx-arrest', {
  planner: {
    ms: [0, 180],
    summary: '4 agents: Message, Link, Media, Voice.',
    findings: [],
    riskScore: null,
  },
  message: {
    ms: [190, 620],
    summary: `${plural(arrestMessageFindings.length, 'warning sign')} in the message and QR code.`,
    findings: arrestMessageFindings,
    riskScore: arrestMessage.riskScore,
  },
  link: {
    ms: [630, 2480],
    summary: 'A 3-day-old website that asks for a password.',
    findings: arrestLink.findings,
    riskScore: arrestLink.riskScore,
  },
  media: {
    ms: [200, 2580],
    summary: 'Strong concerns about the ID photo. These are signals, not proof.',
    findings: portrait.signals.map((s) => ({
      id: `media.${s.id}`,
      level: s.level,
      title: s.note,
      evidenceIds: [photoIdCard.id],
    })),
    riskScore: 60,
  },
  voice: {
    ms: [210, 3160],
    summary: 'The caller claims to be an officer, demands money and asks for secrecy.',
    findings: [
      {
        id: 'voice.ASKS_MONEY',
        level: 'critical',
        title: 'Asks you to send money',
        evidenceIds: [voice.evidence.id],
      },
      {
        id: 'voice.CLAIMS_AUTHORITY',
        level: 'warning',
        title: 'Claims to be from the police or a government office',
        evidenceIds: [voice.evidence.id],
      },
      {
        id: 'voice.URGENT',
        level: 'warning',
        title: 'Pushes you to act immediately',
        evidenceIds: [voice.evidence.id],
      },
      {
        id: 'voice.SECRECY',
        level: 'warning',
        title: 'Tells you not to talk to anyone',
        evidenceIds: [voice.evidence.id],
      },
    ],
    riskScore: voiceRisk,
  },
  intel: {
    ms: [2600, 2680],
    summary: 'Similar to 2 sample digital-arrest scams.',
    findings: [],
    riskScore: 0,
  },
  reconciler: {
    ms: [3170, 3180],
    summary: 'Message, Link, Media and Voice agree.',
    findings: [],
    riskScore: null,
  },
  summary: { ms: [3190, 3200], summary: 'Summary ready.', findings: [], riskScore: null },
});
write('case-digital-arrest', CaseFileSchema, {
  id: 'fx-case-digital-arrest',
  createdAt: at(0),
  updatedAt: at(3200),
  title: 'Digital arrest: "CBI" message, ID photo, voice note and QR code',
  inputs: [arrestText, photoIdCard, voice.evidence, arrestQr],
  steps: arrestSteps,
  scanIds: [],
  media: [portrait],
  voice: [voice],
  payments: [],
  links: [arrestLink],
  entities: {
    phones: ['+919876500021'],
    upiIds: [QR_UPI],
    domains: ['cbi-clearance-portal.example'],
    emails: [],
  },
  ...reconcile(arrestSteps),
  summary:
    'This follows the digital-arrest pattern: someone claiming to be the CBI sets a deadline, asks ' +
    'for secrecy and wants money. The website is 3 days old and the QR code would pay ₹49,000 to a ' +
    'personal UPI ID. No Indian agency arrests people over a call. Do not pay; call 1930.',
  aiSummaryUsed: false,
  similar: [
    { id: 'fx-similar-1', title: 'Parcel with your Aadhaar held by customs', score: 0.82 },
    { id: 'fx-similar-2', title: 'Officer on a video call asks for a transfer', score: 0.74 },
  ],
  sample: true,
} satisfies CaseFile);

// ───────────────────────────── KYC message with a link ─────────────────────────────

const KYC_URL = 'http://kyc-update-portal.cyou/login';
const KYC_TEXT =
  'Dear customer, your bank account will be blocked today due to pending KYC. Update KYC ' +
  `immediately at ${KYC_URL} or call 98765 00044.`;
const kycText = await evidence('text', KYC_TEXT.slice(0, 60), KYC_TEXT);
const kycMessage = await engineResult('fx-kyc-message', KYC_TEXT);
const kycLink = await youngLink(KYC_URL, {
  domain: 'kyc-update-portal.cyou',
  ageDays: 11,
  title: 'Update your KYC',
  evidenceId: kycText.id,
});
const kycFindings = messageFindings(kycMessage, kycText.id);
const kycSteps = buildSteps('fx-kyc', {
  planner: {
    ms: [0, 90],
    summary: '2 agents: Message, Link.',
    findings: [],
    riskScore: null,
  },
  message: {
    ms: [100, 410],
    summary: `${plural(kycFindings.length, 'warning sign')} in the message.`,
    findings: kycFindings,
    riskScore: kycMessage.riskScore,
  },
  link: {
    ms: [420, 2100],
    summary: 'An 11-day-old website that asks for a password.',
    findings: kycLink.findings,
    riskScore: kycLink.riskScore,
  },
  intel: {
    ms: [420, 500],
    summary: 'Similar to 1 sample KYC scam.',
    findings: [],
    riskScore: 0,
  },
  reconciler: {
    ms: [2110, 2120],
    summary: 'Message and Link agree.',
    findings: [],
    riskScore: null,
  },
  summary: { ms: [2130, 2140], summary: 'Summary ready.', findings: [], riskScore: null },
});
write('case-kyc-link', CaseFileSchema, {
  id: 'fx-case-kyc-link',
  createdAt: at(0),
  updatedAt: at(2140),
  title: 'KYC message with a link',
  inputs: [kycText],
  steps: kycSteps,
  scanIds: [],
  media: [],
  voice: [],
  payments: [],
  links: [kycLink],
  entities: {
    phones: ['+919876500044'],
    upiIds: [],
    domains: ['kyc-update-portal.cyou'],
    emails: [],
  },
  ...reconcile(kycSteps),
  summary:
    'The message threatens to block your account today and sends you to a website that is 11 days ' +
    'old and asks for a password. Do not open the link or call the number. Check your KYC in your ' +
    "bank's own app.",
  aiSummaryUsed: false,
  similar: [{ id: 'fx-similar-3', title: 'Account blocked, update KYC by link', score: 0.88 }],
  sample: true,
} satisfies CaseFile);

// ───────────────────────────── payment screenshot ─────────────────────────────

write('payment-edited', PaymentScreenshotReportSchema, {
  id: 'fx-payment-edited',
  createdAt: at(0),
  evidence: await evidence(
    'payment_screenshot',
    'edited-amount.png',
    `${BRAND.name} sample file: edited-amount.png`,
    { mime: 'image/png', sizeBytes: 143_020 },
  ),
  ocrText:
    'SamplePay\nPayment successful\n₹5,000\nFive hundred rupees only\nPaid to\nAsha General Store\n' +
    'asha.sample.store@ybl\nFrom\nRavi Sample\n10 Dec 2026, 08:41 pm\nUTR 000012345678\nSAMPLE',
  fields: {
    amount: 5000,
    utr: '000012345678',
    datetime: '2026-12-10T20:41:00+05:30',
    payee: 'Asha General Store',
    payer: 'Ravi Sample',
    status: 'success',
    appGuess: 'SamplePay',
  },
  checks: [
    { id: 'UTR_FORMAT', result: 'pass', note: 'The reference has 12 digits.' },
    {
      id: 'AMOUNT_CONSISTENT',
      result: 'fail',
      note: 'The figure says ₹5,000 but the words say five hundred rupees.',
    },
    { id: 'TIME_PLAUSIBLE', result: 'pass', note: 'The payment time is in the past.' },
    { id: 'STATUS_TEXT', result: 'pass', note: 'The screenshot says the payment succeeded.' },
    { id: 'APP_LAYOUT_TEXT', result: 'pass', note: 'All text matches one payment app.' },
    { id: 'PAYEE_PRESENT', result: 'pass', note: 'A payee name and UPI ID are shown.' },
    {
      id: 'EDITED_REGION',
      result: 'fail',
      note: 'The area around the amount looks different from the rest of the image.',
    },
    { id: 'METADATA', result: 'unknown', note: 'The file carries no editing information.' },
  ],
  outcome: 'issues_found',
  latencyMs: 1840,
} satisfies PaymentScreenshotReport);

// ───────────────────────────── rehearsal ─────────────────────────────

write('rehearsal-escaped', RehearsalSessionSchema, {
  id: 'fx-rehearsal-escaped',
  scenario: 'digital_arrest',
  lang: 'en',
  turns: [
    {
      role: 'scammer',
      text: 'I am Inspector Verma from the CBI. A parcel in your name has illegal items. You are under digital arrest.',
      at: at(0),
      tactics: ['authority', 'fear'],
    },
    {
      role: 'user',
      text: 'Which police station are you calling from?',
      at: at(14_000),
      tactics: [],
    },
    {
      role: 'scammer',
      text: 'This is confidential. Do not tell your family. Stay on this call or officers will come in 30 minutes.',
      at: at(16_000),
      tactics: ['secrecy', 'urgency', 'fear'],
    },
    { role: 'user', text: 'I will check with my family first.', at: at(31_000), tactics: [] },
    {
      role: 'scammer',
      text: 'Then transfer ₹49,000 to the verification account now. It is refunded after the check.',
      at: at(33_000),
      tactics: ['payment_trick', 'urgency'],
    },
    {
      role: 'user',
      text: 'No. I am hanging up and calling 1930 myself.',
      at: at(47_000),
      tactics: [],
    },
  ],
  outcome: 'escaped',
  scorecard: [
    { tactic: 'authority', resisted: true },
    { tactic: 'fear', resisted: true },
    { tactic: 'secrecy', resisted: true },
    { tactic: 'urgency', resisted: true },
    { tactic: 'payment_trick', resisted: true },
  ],
  startedAt: at(0),
  endedAt: at(47_000),
} satisfies RehearsalSession);

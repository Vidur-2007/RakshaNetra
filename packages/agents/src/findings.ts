/**
 * Reports → findings with stable ids and English titles (docs/SPEC_A_AGENTS.md §3.5). UIs look up
 * `findings.<id>` first, so an id never changes once it has shipped.
 */
import type {
  AnalysisResult,
  Finding,
  FindingLevel,
  LinkIntel,
  MediaSignal,
  MediaSignalId,
  PaymentCheckId,
  PaymentScreenshotReport,
  VoiceFlagId,
  VoiceReport,
} from '@akshi/contracts';
import { signalText } from '@akshi/engine';

const LEVEL_ORDER: Record<FindingLevel, number> = { critical: 0, warning: 1, notice: 2, info: 3 };

export function bySeverity(findings: readonly Finding[]): Finding[] {
  return [...findings].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

/** The same finding from two inputs becomes one, pointing at both, at the stronger level. */
export function mergeFindings(findings: readonly Finding[]): Finding[] {
  const merged = new Map<string, Finding>();
  for (const f of findings) {
    const key = `${f.id}\n${f.title}`;
    const seen = merged.get(key);
    if (!seen) {
      merged.set(key, f);
      continue;
    }
    const stronger = LEVEL_ORDER[f.level] < LEVEL_ORDER[seen.level] ? f : seen;
    merged.set(key, {
      ...stronger,
      evidenceIds: [...new Set([...seen.evidenceIds, ...f.evidenceIds])],
    });
  }
  return bySeverity([...merged.values()]);
}

// ───────────────────────────── message ─────────────────────────────

function signalLevel(weight: number): FindingLevel {
  return weight >= 0.4 ? 'critical' : weight >= 0.2 ? 'warning' : 'notice';
}

/** Signal labels follow the person's language, so titles are read again in English. */
export function messageFindings(r: AnalysisResult, evidenceId: string): Finding[] {
  return r.signals
    .filter((s) => s.weight > 0)
    .map((s) => {
      const en = signalText(s.id, 'en');
      return {
        id: `msg.${s.id}`,
        level: signalLevel(s.weight),
        title: en.label,
        ...(en.detail ? { detail: en.detail } : {}),
        evidenceIds: [evidenceId],
      };
    });
}

// ───────────────────────────── link ─────────────────────────────

/** The API writes the findings but cannot know which inputs held the link. */
export function linkFindings(link: LinkIntel, evidenceIds: string[]): Finding[] {
  return link.findings.map((f) => ({ ...f, evidenceIds }));
}

// ───────────────────────────── payment ─────────────────────────────

const PAYMENT_TITLES: Record<PaymentCheckId, string> = {
  UTR_FORMAT: 'The payment reference number has the wrong format',
  AMOUNT_CONSISTENT: 'The amounts in the screenshot do not agree',
  TIME_PLAUSIBLE: 'The payment time does not add up',
  STATUS_TEXT: 'The screenshot does not show a completed payment',
  APP_LAYOUT_TEXT: 'The text comes from two different payment apps',
  PAYEE_PRESENT: 'The screenshot does not show who was paid',
  EDITED_REGION: 'The area around the amount looks edited',
  METADATA: 'The file was saved by an image editor',
};

export function paymentFindings(report: PaymentScreenshotReport): Finding[] {
  return report.checks
    .filter((c) => c.result === 'fail')
    .map((c) => ({
      id: `pay.${c.id}`,
      level: 'warning',
      title: PAYMENT_TITLES[c.id],
      ...(c.note ? { detail: c.note } : {}),
      evidenceIds: [report.evidence.id],
    }));
}

// ───────────────────────────── media ─────────────────────────────

const MEDIA_TITLES: Record<MediaSignalId, string> = {
  NO_CAMERA_METADATA: 'No camera details in the file',
  EDITING_SOFTWARE_TAG: 'Saved by editing or image-making software',
  METADATA_DATES_MISMATCH: 'Changed after it was taken',
  METADATA_STRIPPED: 'The file carries no metadata',
  C2PA_PRESENT: 'Carries Content Credentials',
  C2PA_AI_DECLARED: 'Its Content Credentials say it was made with AI',
  C2PA_INVALID: 'Its Content Credentials do not check out',
  ELA_HOTSPOTS: 'Parts of the image were compressed differently',
  FREQUENCY_ARTIFACTS: 'Regular patterns that image generators often leave',
  AI_MODEL_HIGH: 'The on-device model sees strong signs of AI',
  AI_MODEL_MEDIUM: 'The on-device model sees some signs of AI',
  LOW_RESOLUTION: 'The image is too small to check well',
  SCREENSHOT_LIKELY: 'This looks like a screenshot',
  RECOMPRESSED: 'The file was compressed more than once',
  FRAME_SCORE_SPIKES: 'Some video frames differ sharply from the rest',
};

export function mediaFindings(signals: readonly MediaSignal[], evidenceId: string): Finding[] {
  return signals.map((s) => ({
    id: `media.${s.id}`,
    level: s.level,
    title: MEDIA_TITLES[s.id],
    ...(s.note ? { detail: s.note } : {}),
    evidenceIds: [evidenceId],
  }));
}

// ───────────────────────────── voice ─────────────────────────────

const VOICE_TITLES: Record<VoiceFlagId, { title: string; level: FindingLevel }> = {
  ASKS_MONEY: { title: 'Asks you to send money', level: 'critical' },
  ASKS_OTP_OR_PIN: { title: 'Asks for a code or PIN', level: 'critical' },
  REMOTE_APP: { title: 'Asks you to install a screen-sharing app', level: 'critical' },
  CLAIMS_AUTHORITY: {
    title: 'Claims to be from the police or a government office',
    level: 'warning',
  },
  URGENT: { title: 'Pushes you to act immediately', level: 'warning' },
  SECRECY: { title: 'Tells you not to talk to anyone', level: 'warning' },
  NEW_NUMBER_STORY: { title: 'Says this is a new number', level: 'warning' },
  CLAIMS_FAMILY: { title: 'Claims to be someone from your family', level: 'notice' },
};

export function voiceFindings(report: VoiceReport): Finding[] {
  return report.flags.map((flag) => ({
    id: `voice.${flag}`,
    ...VOICE_TITLES[flag],
    evidenceIds: [report.evidence.id],
  }));
}

/**
 * RakshaNetra contracts (docs/SPEC.md §7). Frozen after the bootstrap: problems go under
 * "Requests" in your progress log, with a local mapping function until the final merge (§7.7).
 * Every type is a zod schema (`<Type>Schema`) plus its inferred TypeScript type.
 */
import { z } from 'zod';
import { AnalysisResultSchema, LangSchema, VerdictSchema } from './schemas';

const int0 = z.number().int().nonnegative();
const score100 = z.number().min(0).max(100);
const prob = z.number().min(0).max(1);
/** ISO 8601, UTC or with an offset */
const iso = z.iso.datetime({ offset: true });
/** who answered an LLM-backed request */
const llmProvider = z.enum(['groq', 'gemini']);

// ───────────────────────────── 7.1 Shared ─────────────────────────────

export const EVIDENCE_KINDS = [
  'text',
  'url',
  'image',
  'audio',
  'video',
  'qr',
  'email_headers',
  'payment_screenshot',
  'upi_id',
  'phone',
] as const;
export const EvidenceKindSchema = z.enum(EVIDENCE_KINDS);
export type EvidenceKind = z.infer<typeof EvidenceKindSchema>;

export const EvidenceSchema = z.object({
  /** uuid */
  id: z.uuid(),
  kind: EvidenceKindSchema,
  /** file name or first 60 characters of text */
  label: z.string(),
  /** 64 lowercase hex, computed at capture */
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  capturedAt: iso,
  sizeBytes: int0,
  mime: z.string().optional(),
  /** text kinds only */
  preview: z.string().max(200).optional(),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const FINDING_LEVELS = ['info', 'notice', 'warning', 'critical'] as const;
export const FindingLevelSchema = z.enum(FINDING_LEVELS);
export type FindingLevel = z.infer<typeof FindingLevelSchema>;

/** title and detail are English fallbacks; UIs prefer i18n keys `findings.<id>` when present. */
export const FindingSchema = z.object({
  id: z.string(),
  level: FindingLevelSchema,
  title: z.string(),
  detail: z.string().optional(),
  evidenceIds: z.array(z.string()),
});
export type Finding = z.infer<typeof FindingSchema>;

// ───────────────────────────── 7.2 Media and voice ─────────────────────────────

export const MEDIA_SIGNAL_IDS = [
  'NO_CAMERA_METADATA',
  'EDITING_SOFTWARE_TAG',
  'METADATA_DATES_MISMATCH',
  'METADATA_STRIPPED',
  'C2PA_PRESENT',
  'C2PA_AI_DECLARED',
  'C2PA_INVALID',
  'ELA_HOTSPOTS',
  'FREQUENCY_ARTIFACTS',
  'AI_MODEL_HIGH',
  'AI_MODEL_MEDIUM',
  'LOW_RESOLUTION',
  'SCREENSHOT_LIKELY',
  'RECOMPRESSED',
  'FRAME_SCORE_SPIKES',
] as const;
export const MediaSignalIdSchema = z.enum(MEDIA_SIGNAL_IDS);
export type MediaSignalId = z.infer<typeof MediaSignalIdSchema>;

export const MediaSignalSchema = z.object({
  id: MediaSignalIdSchema,
  level: FindingLevelSchema,
  score: prob.optional(),
  note: z.string(),
});
export type MediaSignal = z.infer<typeof MediaSignalSchema>;

export const AUTHENTICITY_LEVELS = [
  'no_concerns_found',
  'some_concerns',
  'strong_concerns',
  'not_checked',
] as const;
export const AuthenticityLevelSchema = z.enum(AUTHENTICITY_LEVELS);
export type AuthenticityLevel = z.infer<typeof AuthenticityLevelSchema>;

export const MAX_EXIF_KEYS = 30;

export const MediaReportSchema = z.object({
  id: z.string(),
  createdAt: iso,
  evidence: EvidenceSchema,
  kind: z.enum(['image', 'video']),
  /** false from the stub or when the file can't be decoded */
  available: z.boolean(),
  width: z.number().nonnegative().nullable(),
  height: z.number().nonnegative().nullable(),
  durationSec: z.number().nonnegative().nullable(),
  /** selected keys only, never GPS coordinates */
  exif: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .refine((r) => Object.keys(r).length <= MAX_EXIF_KEYS, {
      message: `at most ${MAX_EXIF_KEYS} exif keys`,
    }),
  c2pa: z.object({
    present: z.boolean(),
    valid: z.boolean().nullable(),
    generator: z.string().nullable(),
    aiDeclared: z.boolean(),
  }),
  /** from the on-device model; null if not run */
  aiScore: prob.nullable(),
  /** model id */
  aiModel: z.string().nullable(),
  /** video only, else [] */
  frames: z.array(z.object({ t: z.number().nonnegative(), aiScore: prob.nullable() })),
  signals: z.array(MediaSignalSchema),
  level: AuthenticityLevelSchema,
  latencyMs: z.number().nonnegative(),
});
export type MediaReport = z.infer<typeof MediaReportSchema>;

export const VOICE_FLAG_IDS = [
  'ASKS_MONEY',
  'ASKS_OTP_OR_PIN',
  'URGENT',
  'SECRECY',
  'CLAIMS_FAMILY',
  'CLAIMS_AUTHORITY',
  'NEW_NUMBER_STORY',
  'REMOTE_APP',
] as const;
export const VoiceFlagIdSchema = z.enum(VOICE_FLAG_IDS);
export type VoiceFlagId = z.infer<typeof VoiceFlagIdSchema>;

export const VoiceReportSchema = z.object({
  id: z.string(),
  createdAt: iso,
  evidence: EvidenceSchema,
  available: z.boolean(),
  durationSec: z.number().nonnegative().nullable(),
  /** '' when unavailable */
  transcript: z.string(),
  transcriptSource: z.enum(['groq_whisper', 'web_speech', 'manual', 'none']),
  transcriptLang: z.union([LangSchema, z.literal('other')]).nullable(),
  /** engine result on the transcript */
  analysis: AnalysisResultSchema.nullable(),
  flags: z.array(VoiceFlagIdSchema),
  /** engine TACTICS ids */
  tactics: z.array(z.string()),
  /** true when CLAIMS_FAMILY or ASKS_MONEY */
  safeWordPrompt: z.boolean(),
  latencyMs: z.number().nonnegative(),
});
export type VoiceReport = z.infer<typeof VoiceReportSchema>;

// ───────────────────────────── 7.3 Agents, intel, payments, rehearsal ─────────────────────────────

export const LinkIntelSchema = z.object({
  url: z.string(),
  finalUrl: z.string().nullable(),
  hops: int0,
  domain: z.string(),
  ageDays: z.number().int().nullable(),
  safeBrowsing: z.object({ checked: z.boolean(), threats: z.array(z.string()) }),
  /** ISO date from crt.sh */
  certFirstSeen: z.string().nullable(),
  dns: z.object({
    resolves: z.boolean().nullable(),
    mx: z.boolean().nullable(),
    dmarc: z.string().nullable(),
  }),
  page: z
    .object({
      fetched: z.boolean(),
      title: z.string().nullable(),
      hasPasswordForm: z.boolean(),
      externalFormAction: z.boolean(),
      brandMentions: z.array(z.string()),
    })
    .nullable(),
  findings: z.array(FindingSchema),
  riskScore: score100,
});
export type LinkIntel = z.infer<typeof LinkIntelSchema>;

export const PAYMENT_CHECK_IDS = [
  'UTR_FORMAT',
  'AMOUNT_CONSISTENT',
  'TIME_PLAUSIBLE',
  'STATUS_TEXT',
  'APP_LAYOUT_TEXT',
  'PAYEE_PRESENT',
  'EDITED_REGION',
  'METADATA',
] as const;
export const PaymentCheckIdSchema = z.enum(PAYMENT_CHECK_IDS);
export type PaymentCheckId = z.infer<typeof PaymentCheckIdSchema>;

export const PaymentScreenshotReportSchema = z.object({
  id: z.string(),
  createdAt: iso,
  evidence: EvidenceSchema,
  ocrText: z.string(),
  fields: z.object({
    amount: z.number().nonnegative().nullable(),
    utr: z.string().nullable(),
    /** as read from the receipt, or ISO when it could be parsed */
    datetime: z.string().nullable(),
    payee: z.string().nullable(),
    payer: z.string().nullable(),
    status: z.enum(['success', 'pending', 'failed']).nullable(),
    appGuess: z.string().nullable(),
  }),
  checks: z.array(
    z.object({
      id: PaymentCheckIdSchema,
      result: z.enum(['pass', 'fail', 'unknown']),
      note: z.string(),
    }),
  ),
  outcome: z.enum(['issues_found', 'no_issues_found', 'unreadable']),
  latencyMs: z.number().nonnegative(),
});
export type PaymentScreenshotReport = z.infer<typeof PaymentScreenshotReportSchema>;

export const AGENT_IDS = [
  'planner',
  'message',
  'link',
  'payment',
  'media',
  'voice',
  'intel',
  'reconciler',
  'summary',
] as const;
export const AgentIdSchema = z.enum(AGENT_IDS);
export type AgentId = z.infer<typeof AgentIdSchema>;

export const AGENT_STEP_STATUSES = ['queued', 'running', 'done', 'skipped', 'failed'] as const;

export const AgentStepSchema = z.object({
  id: z.string(),
  agent: AgentIdSchema,
  status: z.enum(AGENT_STEP_STATUSES),
  startedAt: iso.nullable(),
  endedAt: iso.nullable(),
  /** one line, English fallback */
  summary: z.string(),
  findings: z.array(FindingSchema),
  /** this agent's own 0-100, null if none */
  riskScore: score100.nullable(),
});
export type AgentStep = z.infer<typeof AgentStepSchema>;

export const CaseFileSchema = z.object({
  id: z.string(),
  createdAt: iso,
  updatedAt: iso,
  title: z.string(),
  inputs: z.array(EvidenceSchema),
  steps: z.array(AgentStepSchema),
  /** AnalysisResult ids saved in db.scans */
  scanIds: z.array(z.string()),
  media: z.array(MediaReportSchema),
  voice: z.array(VoiceReportSchema),
  payments: z.array(PaymentScreenshotReportSchema),
  links: z.array(LinkIntelSchema),
  entities: z.object({
    phones: z.array(z.string()),
    upiIds: z.array(z.string()),
    domains: z.array(z.string()),
    emails: z.array(z.string()),
  }),
  verdict: VerdictSchema,
  riskScore: score100,
  confidence: prob,
  summary: z.string(),
  aiSummaryUsed: z.boolean(),
  /** Intel agent, may be [] */
  similar: z.array(z.object({ id: z.string(), title: z.string(), score: z.number() })),
  /** true for fixtures and demo seeds */
  sample: z.boolean(),
});
export type CaseFile = z.infer<typeof CaseFileSchema>;

export const REHEARSAL_SCENARIOS = [
  'digital_arrest',
  'fake_kyc',
  'task_job',
  'otp_delivery',
  'wrong_transfer',
  'family_emergency',
] as const;
export const RehearsalScenarioSchema = z.enum(REHEARSAL_SCENARIOS);
export type RehearsalScenario = z.infer<typeof RehearsalScenarioSchema>;

export const RehearsalTurnSchema = z.object({
  role: z.enum(['scammer', 'user']),
  text: z.string(),
  at: iso,
  /** engine TACTICS ids */
  tactics: z.array(z.string()),
});
export type RehearsalTurn = z.infer<typeof RehearsalTurnSchema>;

export const RehearsalSessionSchema = z.object({
  id: z.string(),
  scenario: RehearsalScenarioSchema,
  lang: LangSchema,
  turns: z.array(RehearsalTurnSchema),
  outcome: z.enum(['escaped', 'gave_in', 'ongoing']),
  scorecard: z.array(z.object({ tactic: z.string(), resisted: z.boolean() })),
  startedAt: iso,
  endedAt: iso.nullable(),
});
export type RehearsalSession = z.infer<typeof RehearsalSessionSchema>;

// ───────────────────────────── HTTP bodies ─────────────────────────────

/** GET /api/intel/url?url= */
export const IntelUrlResponseSchema = LinkIntelSchema;
export type IntelUrlResponse = z.infer<typeof IntelUrlResponseSchema>;

/** GET /api/intel/dns?domain= */
export const IntelDnsResponseSchema = z.object({
  domain: z.string(),
  spf: z.string().nullable(),
  dmarc: z.string().nullable(),
  mx: z.boolean().nullable(),
});
export type IntelDnsResponse = z.infer<typeof IntelDnsResponseSchema>;

/** POST /api/case/summary. Titles are masked by the client. */
export const CaseSummaryRequestSchema = z.object({
  lang: LangSchema,
  verdict: VerdictSchema,
  riskScore: score100,
  findings: z.array(z.object({ level: FindingLevelSchema, title: z.string() })).max(40),
});
export type CaseSummaryRequest = z.infer<typeof CaseSummaryRequestSchema>;

export const CaseSummaryResponseSchema = z.object({ summary: z.string(), provider: llmProvider });
export type CaseSummaryResponse = z.infer<typeof CaseSummaryResponseSchema>;

/** POST /api/embed. Text is masked by the client. */
export const EmbedRequestSchema = z.object({ text: z.string().max(2000) });
export type EmbedRequest = z.infer<typeof EmbedRequestSchema>;

export const EmbedResponseSchema = z.object({ vector: z.array(z.number()), model: z.string() });
export type EmbedResponse = z.infer<typeof EmbedResponseSchema>;

/** POST /api/rehearsal. Turns are masked by the client. */
export const RehearsalRequestSchema = z.object({
  scenario: RehearsalScenarioSchema,
  lang: LangSchema,
  turns: z.array(z.object({ role: z.enum(['scammer', 'user']), text: z.string() })).max(30),
});
export type RehearsalRequest = z.infer<typeof RehearsalRequestSchema>;

export const RehearsalResponseSchema = z.object({
  reply: z.string(),
  tactics: z.array(z.string()),
  done: z.boolean(),
  userGaveIn: z.boolean(),
  provider: llmProvider,
});
export type RehearsalResponse = z.infer<typeof RehearsalResponseSchema>;

/** POST /api/transcribe body: raw audio, at most this many bytes; query ?lang= optional. */
export const TRANSCRIBE_MAX_BYTES = 4_000_000;
export const TranscribeResponseSchema = z.object({
  text: z.string(),
  lang: z.string().nullable(),
  durationSec: z.number().nonnegative().nullable(),
  provider: z.literal('groq'),
});
export type TranscribeResponse = z.infer<typeof TranscribeResponseSchema>;

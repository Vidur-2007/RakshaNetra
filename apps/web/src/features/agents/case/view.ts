/** What the case pages show, worked out from a CaseFile. No React here. */
import {
  AGENT_IDS,
  BRAND,
  type AgentId,
  type AgentStep,
  type CaseFile,
  type Finding,
  type FindingLevel,
} from '@akshi/contracts';
import type { i18n } from 'i18next';
import {
  SIGNAL_IDS,
  signalText,
  type AnalysisResult,
  type Lang,
  type SignalId,
} from '@/lib/engine';

export const localeOf = (lang: Lang) => (lang === 'en' ? 'en-IN' : `${lang}-IN`);

export const formatTime = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(localeOf(lang), { dateStyle: 'medium', timeStyle: 'short' });

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const shortHash = (sha256: string) => `${sha256.slice(0, 8)}…${sha256.slice(-8)}`;

/** Milliseconds a step took, or null while it runs. */
export function stepMs(s: Pick<AgentStep, 'startedAt' | 'endedAt'>): number | null {
  if (!s.startedAt || !s.endedAt) return null;
  return Math.max(0, Date.parse(s.endedAt) - Date.parse(s.startedAt));
}

/** Steps in the order the agents work; a step that has not started is not shown. */
export function shownSteps(c: CaseFile): AgentStep[] {
  return [...c.steps]
    .filter((s) => s.status !== 'queued')
    .sort((a, b) => AGENT_IDS.indexOf(a.agent) - AGENT_IDS.indexOf(b.agent));
}

export const stepOf = (c: CaseFile, agent: AgentId) => c.steps.find((s) => s.agent === agent);

/**
 * `verdict` is only meaningful once the agents' results were weighed up. Before that, and when
 * nothing could be checked, the page must not show "No warning signs found".
 */
export type CaseStage = 'checking' | 'stopped' | 'unchecked' | 'decided';

const CHECKERS: readonly AgentId[] = ['message', 'link', 'payment', 'media', 'voice'];

/** The same rule as `anythingChecked` in @akshi/agents, which these pages load only for a run. */
const anyCheckDone = (c: CaseFile) =>
  c.steps.some((s) => s.status === 'done' && CHECKERS.includes(s.agent));

export function caseStage(c: CaseFile, running: boolean): CaseStage {
  if (stepOf(c, 'reconciler')?.status === 'done') return anyCheckDone(c) ? 'decided' : 'unchecked';
  return running ? 'checking' : 'stopped';
}

// ───────────── the kit's verdict header ─────────────

function severityOf(c: Pick<CaseFile, 'verdict' | 'riskScore'>): AnalysisResult['severity'] {
  if (c.verdict === 'scam') return c.riskScore >= 85 ? 'critical' : 'high';
  if (c.verdict === 'suspicious') return 'medium';
  return c.riskScore >= 15 ? 'low' : 'none';
}

/** The case in the shape VerdictHeader draws. Never stored, and no other field is filled. */
export function asResult(
  c: CaseFile,
  explanation: string,
  category: AnalysisResult['category'],
): AnalysisResult {
  return {
    id: c.id,
    createdAt: c.createdAt,
    kind: 'message',
    lang: 'en',
    detectedLang: 'other',
    text: '',
    verdict: c.verdict,
    riskScore: c.riskScore,
    severity: severityOf(c),
    confidence: c.confidence,
    category,
    categoryConfidence: 0,
    signals: [],
    claimVsReality: [],
    entities: {
      urls: [],
      upiIds: [],
      phones: [],
      amounts: [],
      emails: [],
      apkMentions: [],
      brands: [],
    },
    layers: [],
    explanation,
    actions: [],
    stages: [],
    aiUsed: false,
    offline: false,
    latencyMs: 0,
    engineVersion: '',
  };
}

// ───────────── findings ─────────────

export const LEVEL_COLOR: Record<FindingLevel, string> = {
  critical: 'var(--risk-scam)',
  warning: 'var(--risk-warn)',
  notice: 'var(--brand)',
  info: 'var(--text-2)',
};

const isSignalId = (id: string): id is SignalId => (SIGNAL_IDS as readonly string[]).includes(id);

export interface FindingText {
  title: string;
  detail: string | null;
  /** set when the text is still in English */
  lang: 'en' | undefined;
}

/**
 * Titles are stored in English. Message signals come from the engine in all four languages; the
 * others from `findings.<id>` in this folder's strings.
 */
export function findingText(
  f: Finding,
  lang: Lang,
  i18next: Pick<i18n, 'exists' | 't'>,
): FindingText {
  if (lang === 'en') return { title: f.title, detail: f.detail ?? null, lang: undefined };
  const signal = f.id.startsWith('msg.') ? f.id.slice(4) : '';
  if (isSignalId(signal)) {
    const s = signalText(signal, lang);
    return { title: s.label, detail: s.detail || null, lang: undefined };
  }
  const key = `findings.${f.id}`;
  if (i18next.exists(key, { ns: 'agents', lng: lang, fallbackLng: [] }))
    return { title: i18next.t(key, { ns: 'agents', lng: lang }), detail: null, lang: undefined };
  return { title: f.title, detail: f.detail ?? null, lang: 'en' };
}

// ───────────── sharing and export ─────────────

/** WhatsApp's link wants digits with the country code. A bare 10-digit number is Indian. */
export function whatsappHref(phone: string | null, text: string): string {
  const digits = (phone ?? '').replace(/\D/g, '').replace(/^0+/, '');
  const to = digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : '';
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

/** The case with its evidence hashes. The original files are never part of it. */
export function exportCase(c: CaseFile, now: Date) {
  return {
    app: BRAND.name,
    exportedAt: now.toISOString(),
    note: 'Original files are not included. Compare them with these SHA-256 hashes.',
    evidenceHashes: c.inputs.map(({ id, kind, label, sha256, sizeBytes, capturedAt }) => ({
      id,
      kind,
      label,
      sha256,
      sizeBytes,
      capturedAt,
    })),
    case: c,
  };
}

export function downloadJson(data: unknown, filename: string): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

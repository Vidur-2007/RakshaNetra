/**
 * SEBI's validated UPI handles. SEBI-registered brokers and mutual funds collect UPI payments
 * through IDs of the form <name>.<category>@valid<bank>, e.g. abc.brk@validhdfc, xyz.mf@validicici
 * (SEBI press release No. 64 of 2025). A @valid handle is a format, not proof: the entity still
 * has to be confirmed on SEBI Check.
 */
import type { AnalysisResult, Finding } from '@akshi/contracts';

export interface ValidHandle {
  /** the UPI ID as written, trimmed and lower case */
  vpa: string;
  name: string;
  /** "brk", "mf", … */
  category: string;
  /** the bank after "@valid", e.g. "hdfc" */
  bank: string;
}

export type HandleReading =
  | { kind: 'valid'; handle: ValidHandle }
  /** "@va1id", "@vaIid", "@valid-hdfc", or no category suffix */
  | { kind: 'lookalike'; vpa: string }
  | { kind: 'other'; vpa: string }
  | { kind: 'invalid' };

/** Category suffixes SEBI names; others may exist, so unknown ones are still read as the format. */
export const VALID_CATEGORIES: Readonly<Record<string, string>> = {
  brk: 'broker',
  mf: 'mutual fund',
};

const VPA = /^[a-z0-9._-]{2,256}@[a-z0-9.-]{2,64}$/;

export function normalizeVpa(raw: string): string {
  return raw.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
}

/** 1 → l, i → l, 0 → o, "rn" → "m": enough to catch "@va1id", "@vaIid" and "@vaiid". */
const looksLike = (s: string) => s.replace(/rn/g, 'm').replace(/[1i|]/g, 'l').replace(/0/g, 'o');

export function readHandle(raw: string): HandleReading {
  const vpa = normalizeVpa(raw);
  if (!VPA.test(vpa)) return { kind: 'invalid' };
  const [local, provider] = vpa.split('@') as [string, string];
  const exact = /^valid([a-z]{2,20})$/.exec(provider);
  const dot = local.lastIndexOf('.');
  const name = dot > 0 ? local.slice(0, dot) : '';
  const category = dot > 0 ? local.slice(dot + 1) : '';
  if (exact && name && /^[a-z]{2,5}$/.test(category)) {
    return { kind: 'valid', handle: { vpa, name, category, bank: exact[1]! } };
  }
  // "@valid" written with look-alike characters, with a separator, or without a category
  if (exact || looksLike(provider).startsWith(looksLike('valid')))
    return { kind: 'lookalike', vpa };
  return { kind: 'other', vpa };
}

const INVESTMENT_CATEGORIES = new Set(['investment_crypto', 'job_task']);
const INVESTMENT_SIGNALS = new Set(['TOO_GOOD_RETURNS', 'TASK_JOB_PAYMENT']);
const INVESTMENT_WORDS =
  /\b(?:ipo|stocks?|share market|trading|trader|demat|mutual funds?|sebi|nifty|sensex|f&o|intraday|stock tips?|invest(?:ment|ing)?|daily returns?|guaranteed returns?)\b|निवेश|शेयर|ट्रेडिंग|పెట్టుబడి|বিনিয়োগ/iu;

/** True when the engine's result points at investment, trading, IPO, stock tips or paid tasks. */
export function isInvestmentPitch(
  r: Pick<AnalysisResult, 'text' | 'category' | 'signals'>,
): boolean {
  if (r.category && INVESTMENT_CATEGORIES.has(r.category)) return true;
  if (r.signals.some((s) => s.weight > 0 && INVESTMENT_SIGNALS.has(s.id))) return true;
  return INVESTMENT_WORDS.test(r.text);
}

/** UPI IDs a message asks you to pay: the QR payee and every UPI ID in the text. */
export function payeesOf(r: Pick<AnalysisResult, 'entities' | 'qr'>): string[] {
  const ids = [...(r.qr?.pa ? [r.qr.pa] : []), ...r.entities.upiIds.map((u) => u.raw)];
  return [...new Set(ids.map(normalizeVpa))];
}

/** `india.investment_not_valid_handle` (warning) or `india.valid_handle` (info). */
export function investmentHandleFindings(
  r: Pick<AnalysisResult, 'text' | 'category' | 'signals' | 'entities' | 'qr'>,
  evidenceIds: string[] = [],
): Finding[] {
  if (!isInvestmentPitch(r)) return [];
  const readings = payeesOf(r).map((v) => [v, readHandle(v)] as const);
  const out: Finding[] = [];
  const notValid = readings.filter(([, h]) => h.kind === 'other' || h.kind === 'lookalike');
  if (notValid.length) {
    const lookalike = notValid.some(([, h]) => h.kind === 'lookalike');
    out.push({
      id: 'india.investment_not_valid_handle',
      level: 'warning',
      title: 'An investment payment to a UPI ID that is not a SEBI @valid handle',
      detail:
        `${notValid.map(([v]) => v).join(', ')} ${notValid.length === 1 ? 'is' : 'are'} not in the form name.category@validbank. ` +
        (lookalike
          ? 'It imitates the @valid format with look-alike characters or a changed layout. '
          : '') +
        'SEBI-registered brokers and mutual funds collect UPI payments through @valid handles such as abc.brk@validhdfc. Check the entity on SEBI Check before you pay.',
      evidenceIds,
    });
  }
  const valid = readings.flatMap(([, h]) => (h.kind === 'valid' ? [h.handle] : []));
  if (valid.length) {
    const h = valid[0]!;
    const kind = VALID_CATEGORIES[h.category];
    out.push({
      id: 'india.valid_handle',
      level: 'info',
      title: 'A registered-intermediary UPI format (@valid)',
      detail: `${h.vpa} uses the @valid format${kind ? ` for a ${kind}` : ''}. The format alone is not proof: confirm the entity on SEBI Check.`,
      evidenceIds,
    });
  }
  return out;
}

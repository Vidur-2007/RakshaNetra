/**
 * The response agent: what to do next, with drafts the person can edit, copy or share. Built only
 * from the case's own facts (its result, findings, numbers, IDs and evidence hashes) and what the
 * person tells us about money lost. Nothing here is ever sent anywhere: the page shows the text and
 * the person decides. Pure functions, so the wording is tested.
 */
import { BRAND, type Lang, type Verdict } from '@akshi/contracts';
import { TEXTS, type Texts } from './texts';

export const DRAFT_IDS = ['complaint_1930', 'chakshu', 'bank_dispute', 'family_warning'] as const;
export type DraftId = (typeof DRAFT_IDS)[number];

/** A step on the page: a phone call, or one of the drafts. */
export type ActionId = 'call_1930' | DraftId;

export const HELPLINE = '1930';
export const CYBERCRIME_URL = 'https://cybercrime.gov.in/';
export const CHAKSHU_URL = 'https://sancharsaathi.gov.in/sfc/';
/** the first hour after the money left, when reporting matters most */
export const GOLDEN_HOUR_MIN = 60;

export interface MoneyLost {
  /** rupees; null when the person has not said */
  amount: number | null;
  /** ISO time the money left; null when the person has not said */
  at: string | null;
}

export interface ResponseFacts {
  lang: Lang;
  verdict: Verdict;
  riskScore: number;
  caseId: string;
  /** ISO time the case was checked */
  checkedAt: string;
  /** finding titles in the person's language, most serious first */
  findings: readonly string[];
  phones: readonly string[];
  upiIds: readonly string[];
  domains: readonly string[];
  emails: readonly string[];
  evidence: readonly { label: string; sha256: string }[];
  /** null when no money left the account */
  moneyLost: MoneyLost | null;
  sample: boolean;
  /** for dates in the drafts; Indian time unless a test says otherwise */
  timeZone?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  /** the case already holds this fact */
  done: boolean;
}

export interface Draft {
  id: DraftId;
  title: string;
  /** where the text goes, for the page's link */
  url: string | null;
  body: string;
  checklist: ChecklistItem[];
}

/** Drafts whose wording depends on a verdict; "no signs" cases get no response plan. */
export const needsResponse = (verdict: Verdict) => verdict === 'scam' || verdict === 'suspicious';

/**
 * The order of the steps. When money left the account, calling 1930 comes first and the bank
 * second; otherwise reporting the attempt and warning family come first.
 */
export function actionOrder(moneyLost: boolean): ActionId[] {
  return moneyLost
    ? ['call_1930', 'bank_dispute', 'complaint_1930', 'family_warning', 'chakshu']
    : ['chakshu', 'family_warning', 'complaint_1930', 'bank_dispute'];
}

export interface GoldenHour {
  elapsedMin: number;
  /** minutes left in the first hour; 0 once it has passed */
  remainingMin: number;
  within: boolean;
}

/** Minutes since the money left; null when the time is unknown or in the future. */
export function goldenHour(at: string | null, now: Date): GoldenHour | null {
  if (!at) return null;
  const t = Date.parse(at);
  if (Number.isNaN(t)) return null;
  const elapsedMin = Math.floor((now.getTime() - t) / 60_000);
  if (elapsedMin < 0) return null;
  return {
    elapsedMin,
    remainingMin: Math.max(0, GOLDEN_HOUR_MIN - elapsedMin),
    within: elapsedMin < GOLDEN_HOUR_MIN,
  };
}

// ───────────────────────────── filling ─────────────────────────────

const locale = (lang: Lang) => (lang === 'en' ? 'en-IN' : `${lang}-IN`);

export function formatWhen(iso: string, lang: Lang, timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat(locale(lang), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(iso));
}

export const formatRupees = (n: number) =>
  `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Replaces {name} with its value; a missing value leaves the slot for the person to fill. */
export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => vars[name] ?? slot);
}

const bullets = (items: readonly string[]) => items.map((i) => `- ${i}`).join('\n');

/** Up to `max` items, then "+ n more". */
function some(items: readonly string[], max: number, t: Texts): string[] {
  return items.length > max
    ? [...items.slice(0, max), fill(t.more, { n: String(items.length - max) })]
    : [...items];
}

function factLines(f: ResponseFacts, t: Texts): string {
  const rows: string[] = [];
  if (f.phones.length) rows.push(`${t.label.phones}: ${some(f.phones, 5, t).join(', ')}`);
  if (f.upiIds.length) rows.push(`${t.label.upiIds}: ${some(f.upiIds, 5, t).join(', ')}`);
  if (f.domains.length) rows.push(`${t.label.domains}: ${some(f.domains, 5, t).join(', ')}`);
  if (f.emails.length) rows.push(`${t.label.emails}: ${some(f.emails, 3, t).join(', ')}`);
  return rows.join('\n');
}

function vars(f: ResponseFacts, t: Texts): Record<string, string> {
  const tz = f.timeZone ?? 'Asia/Kolkata';
  const lost = f.moneyLost;
  return {
    app: BRAND.name,
    verdict: t.verdict[f.verdict],
    score: String(Math.round(f.riskScore)),
    checkedAt: formatWhen(f.checkedAt, f.lang, tz),
    caseId: f.caseId.slice(0, 8),
    amount: lost?.amount != null ? formatRupees(lost.amount) : t.slot.amount,
    lostAt: lost?.at ? formatWhen(lost.at, f.lang, tz) : t.slot.lostAt,
    findings: f.findings.length ? bullets(some(f.findings, 6, t)) : t.slot.findings,
    topFindings: f.findings.length ? bullets(f.findings.slice(0, 3)) : t.slot.findings,
    facts: factLines(f, t) || t.slot.facts,
    contacts: [...f.phones, ...f.upiIds].length
      ? some([...f.phones, ...f.upiIds], 4, t).join(', ')
      : t.slot.contacts,
    beneficiary: f.upiIds.length ? f.upiIds.join(', ') : t.slot.beneficiary,
    evidence: f.evidence.length
      ? bullets(
          some(
            f.evidence.map((e) => `${e.label} (SHA-256 ${e.sha256.slice(0, 16)}…)`),
            5,
            t,
          ),
        )
      : t.slot.evidence,
    sample: f.sample ? `\n\n${t.sampleNote}` : '',
  };
}

function checklist(f: ResponseFacts, t: Texts): ChecklistItem[] {
  const lost = f.moneyLost;
  const items: [string, boolean][] = [
    ['when', !!lost?.at],
    ['amount', lost?.amount != null],
    ['utr', false],
    ['contacts', f.phones.length + f.upiIds.length > 0],
    ['links', f.domains.length > 0],
    ['evidence', f.evidence.length > 0],
    ['account', false],
    ['id', false],
  ];
  // without money lost, the amount, the reference and the account are not needed
  const needed = lost ? items : items.filter(([id]) => !['amount', 'utr', 'account'].includes(id));
  return needed.map(([id, done]) => ({ id, label: t.check[id] ?? id, done }));
}

/** Every draft, filled from the case. The page orders them with actionOrder(). */
export function buildDrafts(f: ResponseFacts): Draft[] {
  const t = TEXTS[f.lang] ?? TEXTS.en;
  const v = vars(f, t);
  const complaint = f.moneyLost
    ? [t.complaint.lost, t.complaint.money, t.complaint.body]
    : [t.complaint.attempt, t.complaint.body];
  return [
    {
      id: 'complaint_1930',
      title: t.title.complaint_1930,
      url: CYBERCRIME_URL,
      body: fill(complaint.join('\n\n'), v),
      checklist: checklist(f, t),
    },
    {
      id: 'chakshu',
      title: t.title.chakshu,
      url: CHAKSHU_URL,
      body: fill(t.chakshu, v),
      checklist: [],
    },
    {
      id: 'bank_dispute',
      title: t.title.bank_dispute,
      url: null,
      body: fill(t.bank, v),
      checklist: [],
    },
    {
      id: 'family_warning',
      title: t.title.family_warning,
      url: null,
      body: fill(t.family, v),
      checklist: [],
    },
  ];
}

export type { Texts } from './texts';

/** Reads the fields of a payment receipt from OCR (docs/SPEC_A_AGENTS.md §7.2). Pure functions. */
import type { OcrResult, PaymentScreenshotReport } from '@akshi/contracts';
import { amountInWords, amountsIn, mainAmount, type Amount } from './amounts';
import { toLines, type Line } from './lines';
import { whenIn, type When } from './when';

export interface Receipt {
  lines: Line[];
  amounts: Amount[];
  main: Amount | null;
  inWords: number | null;
  /** the digits next to a reference label; not always 12 */
  utr: string | null;
  when: When | null;
  payee: string | null;
  payeeUpi: string | null;
  payer: string | null;
  succeeded: boolean;
  pending: boolean;
  failed: boolean;
  /** payment apps the receipt itself seems to come from */
  apps: string[];
}

// ───────────────────────────── reference ─────────────────────────────

const UTR_LABEL =
  /\b(?:UTR|RRN|UPI\s*(?:transaction|txn|ref(?:erence)?)|ref(?:erence)?(?=\.?\s*(?:no|number|id)\b))\b\.?(?:\s*(?:no|number|id)\b\.?)?/i;
/** Apps show their own, longer ids under this label, so only a 12-digit one counts. */
const LOOSE_LABEL = /\b(?:transaction|txn)\s*(?:id|no|number)\b/i;
const MOBILE = /^(?:91)?[6-9]\d{9}$/;
/** fewer digits than this next to a label are something else */
const MIN_REFERENCE = 8;

/** The first reference in a text. Its digits may be in groups, and OCR confuses 0 with O. */
function referenceIn(text: string): string | null {
  const tokens = text
    .split(/\s+/)
    .map((t) => t.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
    .filter(Boolean);
  const start = tokens.findIndex((t) => /\d/.test(t));
  const [first = '', ...rest] = tokens.slice(Math.max(start, 0));
  const digits = first.replace(/[Oo]/g, '0').replace(/[Il]/g, '1');
  // with letters it is a bank or app reference, not a UPI one
  if (start < 0 || !/^\d+$/.test(digits)) return null;
  if (digits.length >= MIN_REFERENCE) return digits;
  const end = rest.findIndex((t) => !/^\d+$/.test(t));
  const joined = digits + rest.slice(0, end < 0 ? undefined : end).join('');
  return joined.length >= MIN_REFERENCE ? joined : null;
}

function utrIn(lines: readonly Line[]): string | null {
  for (const label of [UTR_LABEL, LOOSE_LABEL]) {
    for (const [i, { text }] of lines.entries()) {
      const m = label.exec(text);
      if (!m) continue;
      const beside = text.slice(m.index + m[0].length);
      const below = /\d/.test(beside) ? null : referenceIn(lines[i + 1]?.text ?? '');
      // a phone number under the label is another field
      const found = referenceIn(beside) ?? (below && !MOBILE.test(below) ? below : null);
      if (found && (label === UTR_LABEL || found.length === 12)) return found;
    }
  }
  return null;
}

// ───────────────────────────── people ─────────────────────────────

const UPI_ID = /[\w.-]{2,}@[a-z][a-z0-9]+(?![\w.]*\.[a-z])/i;
const END = String.raw`(?![\p{L}\p{M}])\s*:?\s*`;
const TO = new RegExp(
  String.raw`^(?:(?:paid|sent|transferred|payment|money\s+sent)\s+to|to|payee|receiver|beneficiary|प्राप्तकर्ता|పొందినవారు|প্রাপক)${END}`,
  'iu',
);
const FROM = new RegExp(
  String.raw`^(?:(?:paid|sent)\s+by|(?:debited|received)\s+from|from|payer|sender|remitter|प्रेषक|పంపినవారు|প্রেরক)${END}`,
  'iu',
);
const OTHER_LABEL =
  /^(?:UTR|RRN|UPI|ref|reference|transaction|txn|date|time|status|amount|note|remarks?|message|bank|completed|success|pending|failed)\b/i;

/** "Asha General Store", not "report a problem with this payment". */
const isName = (s: string) =>
  /\p{L}[\p{L}\p{M}]/u.test(s) &&
  s.length <= 60 &&
  s.split(' ').length <= 7 &&
  !/^[a-z]+\s[a-z]/.test(s) &&
  !/\d{1,2}:\d{2}|₹/.test(s);

interface Party {
  name: string | null;
  upi: string | null;
  /** the lines about this person, where the names of other apps are normal */
  lines: number[];
}

function partyIn(lines: readonly Line[], label: RegExp): Party {
  for (const [i, { text }] of lines.entries()) {
    const m = label.exec(text);
    if (!m) continue;
    const block = [text.slice(m[0].length)];
    for (const { text: next } of lines.slice(i + 1, i + 4)) {
      if (TO.test(next) || FROM.test(next) || OTHER_LABEL.test(next)) break;
      block.push(next);
    }
    const upi = block.map((b) => UPI_ID.exec(b)?.[0]).find(Boolean) ?? null;
    const name = block
      .slice(0, 2)
      .map((b) => b.replace(UPI_ID, '').replace(/^[\s(•·|-]+|[\s(•·|),-]+$/g, ''))
      .find(isName);
    if (name || upi) return { name: name ?? null, upi, lines: block.map((_, at) => i + at) };
  }
  return { name: null, upi: null, lines: [] };
}

// ───────────────────────────── status and app ─────────────────────────────

const FAILED =
  /\b(?:fail(?:ed|ure)|declined|unsuccessful|rejected|cancell?ed|expired|not\s+(?:completed|successful|paid))\b|असफल|विफल|విఫల|ব্যর্থ|অসফল/giu;
const PENDING =
  /\b(?:pending|processing|in\s+progress|initiated|awaiting|on\s+hold|not\s+yet)\b|लंबित|पेंडिंग|పెండింగ్|পেন্ডিং|মুলতুবি/giu;
const SUCCEEDED =
  /\b(?:success|successful|successfully|completed|credited)\b|\b(?:paid|sent|received)\b(?!\s+(?:to|by|from|via|on)\b)|सफल|పూర్తయింది|విజయవంత|সফল|সম্পন্ন/iu;

const APPS: readonly [name: string, re: RegExp][] = [
  ['PhonePe', /\bphone\s?pe\b/i],
  ['Google Pay', /\bg(?:oogle)?\s?pay\b/i],
  ['Paytm', /\bpaytm\b/i],
  ['Amazon Pay', /\bamazon\s?pay\b/i],
  ['CRED', /\bCRED\b/],
  ['MobiKwik', /\bmobikwik\b/i],
  ['Freecharge', /\bfreecharge\b/i],
  ['Navi', /\bNavi\b/],
  ['super.money', /\bsuper\.money\b/i],
  ['SamplePay', /\bsamplepay\b/i],
];

export function parseReceipt(ocr: Pick<OcrResult, 'text' | 'boxes'>): Receipt {
  const lines = toLines(ocr);
  const to = partyIn(lines, TO);
  const from = partyIn(lines, FROM);
  // "PhonePe • name@ybl" next to the payee is normal on another app's receipt
  const aboutPeople = new Set([...to.lines, ...from.lines]);
  const ownText = lines
    .filter((_, i) => !aboutPeople.has(i))
    .map((l) => l.text.replace(UPI_ID, ' '))
    .join('\n');
  const text = lines.map((l) => l.text).join('\n');
  const notFailed = text.replace(FAILED, ' ');
  const amounts = amountsIn(lines);
  return {
    lines,
    amounts,
    main: mainAmount(amounts),
    inWords: lines.map((l) => amountInWords(l.text)).find((v) => v !== null) ?? null,
    utr: utrIn(lines),
    when: whenIn(lines),
    payee: to.name,
    payeeUpi: to.upi,
    payer: from.name ?? from.upi,
    // "unsuccessful" holds "successful", so failure words are taken out first
    failed: notFailed !== text,
    pending: notFailed.replace(PENDING, ' ') !== notFailed,
    succeeded: SUCCEEDED.test(notFailed),
    apps: APPS.filter(([, re]) => re.test(ownText)).map(([name]) => name),
  };
}

export function toFields(r: Receipt): PaymentScreenshotReport['fields'] {
  return {
    amount: r.main?.value ?? null,
    utr: r.utr,
    datetime: r.when?.iso ?? null,
    payee: r.payee ?? r.payeeUpi,
    payer: r.payer,
    status: r.failed ? 'failed' : r.pending ? 'pending' : r.succeeded ? 'success' : null,
    appGuess: r.apps[0] ?? null,
  };
}

/** How many of the fields that matter were read; used to choose between two OCR results. */
export function fieldsRead(r: Receipt): number {
  const { amount, utr, datetime, payee, status } = toFields(r);
  return [amount, utr, datetime, payee, status].filter((v) => v !== null).length;
}

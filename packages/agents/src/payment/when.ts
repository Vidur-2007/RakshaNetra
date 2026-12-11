/** Date and time on a receipt. The apps are Indian, so a time is Indian time. */

export interface When {
  /** "2026-12-10T21:41:00+05:30", or "2026-12-10" when no time is shown */
  iso: string;
  /** the first moment it can mean */
  ms: number;
}

/** English by its first three letters, then Hindi, Telugu and Bengali as receipts print them. */
const MONTHS: readonly (readonly string[])[] = [
  ['jan', 'जनवरी', 'జనవరి', 'জানুয়ারি'],
  ['feb', 'फरवरी', 'ఫిబ్రవరి', 'ফেব্রুয়ারি'],
  ['mar', 'मार्च', 'మార్చి', 'মার্চ'],
  ['apr', 'अप्रैल', 'ఏప్రిల్', 'এপ্রিল'],
  ['may', 'मई', 'మే', 'মে'],
  ['jun', 'जून', 'జూన్', 'জুন'],
  ['jul', 'जुलाई', 'జులై', 'জুলাই'],
  ['aug', 'अगस्त', 'ఆగస్టు', 'আগস্ট'],
  ['sep', 'सितंबर', 'సెప్టెంబర్', 'সেপ্টেম্বর'],
  ['oct', 'अक्टूबर', 'అక్టోబర్', 'অক্টোবর'],
  ['nov', 'नवंबर', 'నవంబర్', 'নভেম্বর'],
  ['dec', 'दिसंबर', 'డిసెంబర్', 'ডিসেম্বর'],
].map((names) => names.map((n) => n.normalize('NFKC')));
const ENGLISH_MONTH =
  /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/;

/** 1 to 12, or 0 when it is not a month. */
function monthOf(word: string): number {
  const w = word.toLowerCase();
  const key = ENGLISH_MONTH.test(w) ? w.slice(0, 3) : w;
  return MONTHS.findIndex((names) => names.includes(key)) + 1;
}

const WORD = String.raw`[\p{L}\p{M}]{2,12}`;
/** 10 Dec 2026, 10th December, 2026, 10-Dec-26 */
const DAY_FIRST = new RegExp(
  String.raw`(?<!\d)(\d{1,2})(?:st|nd|rd|th)?[\s-]*(${WORD})\.?,?[\s'’-]*(\d{4}|\d{2})(?![\d:])`,
  'gu',
);
/** Dec 10, 2026 */
const MONTH_FIRST = new RegExp(
  String.raw`(${WORD})\.?\s(\d{1,2})(?:st|nd|rd|th)?,?\s(\d{4})(?!\d)`,
  'gu',
);
/** 10/12/2026: the day comes first in India */
const NUMERIC = /(?<!\d)(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/g;
/** 2026-12-10 */
const YEAR_FIRST = /(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/g;
const TIME = /(?<![\d:])(\d{1,2}):(\d{2})(?::\d{2})?(?!\d)(?:\s*([ap])\.?\s?m\b)?/i;

const IST_MS = 5.5 * 3_600_000;
const two = (n: number) => String(n).padStart(2, '0');

interface Day {
  y: number;
  m: number;
  d: number;
}

/** null for a date that does not exist, which is usually a misread digit. */
function realDay(year = '', m: number, day = ''): Day | null {
  const y = Number(year) + (year.length === 2 ? 2000 : 0);
  const d = Number(day);
  const real = m >= 1 && m <= 12 && d >= 1 && new Date(Date.UTC(y, m - 1, d)).getUTCDate() === d;
  return real ? { y, m, d } : null;
}

function dayIn(text: string): Day | null {
  const found = [
    ...[...text.matchAll(DAY_FIRST)].map((m) => realDay(m[3], monthOf(m[2] ?? ''), m[1])),
    ...[...text.matchAll(MONTH_FIRST)].map((m) => realDay(m[3], monthOf(m[1] ?? ''), m[2])),
    ...[...text.matchAll(YEAR_FIRST)].map((m) => realDay(m[1], Number(m[2]), m[3])),
    ...[...text.matchAll(NUMERIC)].map((m) => realDay(m[3], Number(m[2]), m[1])),
  ];
  return found.find((d) => d !== null) ?? null;
}

function timeIn(text = ''): { h: number; min: number } | null {
  const m = TIME.exec(text);
  if (!m) return null;
  const half = m[3]?.toLowerCase();
  const shown = Number(m[1]);
  const h = half && shown <= 12 ? (shown % 12) + (half === 'p' ? 12 : 0) : shown;
  const min = Number(m[2]);
  return h < 24 && min < 60 ? { h, min } : null;
}

/** The first real date, with the time beside it or on the next or previous line. */
export function whenIn(lines: readonly { text: string }[]): When | null {
  for (const [i, { text }] of lines.entries()) {
    const day = dayIn(text);
    if (!day) continue;
    const time = timeIn(text) ?? timeIn(lines[i + 1]?.text) ?? timeIn(lines[i - 1]?.text);
    const date = `${day.y}-${two(day.m)}-${two(day.d)}`;
    return {
      iso: time ? `${date}T${two(time.h)}:${two(time.min)}:00+05:30` : date,
      ms: Date.UTC(day.y, day.m - 1, day.d, time?.h ?? 0, time?.min ?? 0) - IST_MS,
    };
  }
  return null;
}

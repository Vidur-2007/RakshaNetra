/**
 * Robustness lab: 30 disguised copies of a message, made the way scammers dodge filters
 * (lookalike letters, digits for letters, spacing, invisible characters, romanised Hindi, and mixes
 * of them). Deterministic: the same message always gives the same 30 variants, so a result can be
 * reproduced. Pure; the page runs the engine on each.
 */

export const TECHNIQUES = [
  'homoglyph',
  'digits',
  'spacing',
  'zero_width',
  'hinglish',
  'case_noise',
  'fullwidth',
  'punctuation',
  'homoglyph_zero_width',
  'digits_spacing_hinglish',
] as const;
export type Technique = (typeof TECHNIQUES)[number];
export type Strength = 1 | 2 | 3;

export interface Variant {
  /** `<technique>-<strength>` */
  id: string;
  technique: Technique;
  strength: Strength;
  text: string;
}

export const VARIANT_COUNT = TECHNIQUES.length * 3;

// ───────────── randomness that repeats ─────────────

function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
/** Share of letters changed for each strength. */
const RATE: Record<Strength, number> = { 1: 0.2, 2: 0.5, 3: 1 };

const mapChars = (text: string, rand: Rand, rate: number, table: Record<string, string>) =>
  [...text].map((ch) => (table[ch] !== undefined && rand() < rate ? table[ch] : ch)).join('');

// ───────────── techniques ─────────────

/** Cyrillic and Greek letters that look like Latin ones. */
const HOMOGLYPHS: Record<string, string> = {
  a: 'а',
  c: 'с',
  e: 'е',
  i: 'і',
  j: 'ј',
  o: 'о',
  p: 'р',
  s: 'ѕ',
  x: 'х',
  y: 'у',
  A: 'А',
  B: 'В',
  C: 'С',
  E: 'Е',
  H: 'Н',
  I: 'І',
  K: 'К',
  M: 'М',
  O: 'О',
  P: 'Р',
  T: 'Т',
  X: 'Х',
  Y: 'Υ',
};

const DIGITS: Record<string, string> = {
  o: '0',
  O: '0',
  i: '1',
  I: '1',
  l: '1',
  e: '3',
  E: '3',
  a: '4',
  A: '4',
  s: '5',
  S: '5',
  t: '7',
  T: '7',
  b: '8',
  B: '8',
};

const ZERO_WIDTH = ['\u200b', '\u200c', '\u200d', '\u2060', '\ufeff'];

/** Words scammers lean on; spacing them out is the classic filter dodge. */
const KEYWORDS =
  /\b(?:urgent|urgently|immediately|verify|blocked?|suspend(?:ed)?|kyc|otp|pin|account|bank|police|arrest|fine|pay|payment|refund|prize|lottery|link|click|update|customs|parcel|task|deposit|money|transfer)\b/gi;

function homoglyph(text: string, rand: Rand, s: Strength): string {
  return mapChars(text, rand, RATE[s], HOMOGLYPHS);
}

function digits(text: string, rand: Rand, s: Strength): string {
  return mapChars(text, rand, RATE[s], DIGITS);
}

function spacing(text: string, _rand: Rand, s: Strength): string {
  const sep = s === 1 ? ' ' : s === 2 ? '.' : '-';
  const spread = (w: string) => [...w].join(sep);
  if (s < 3) return text.replace(KEYWORDS, spread);
  // every word of four letters or more
  return text.replace(/\p{L}{4,}/gu, spread);
}

function zeroWidth(text: string, rand: Rand, s: Strength): string {
  const rate = RATE[s] * 0.8;
  return [...text]
    .map((ch, i) =>
      i > 0 && /\p{L}/u.test(ch) && rand() < rate
        ? `${ZERO_WIDTH[Math.floor(rand() * ZERO_WIDTH.length)]}${ch}`
        : ch,
    )
    .join('');
}

/** English phrases in a scam and how they are often written in romanised Hindi. */
const HINGLISH: [RegExp, string][] = [
  [/\byour account\b/gi, 'aapka account'],
  [/\byour\b/gi, 'aapka'],
  [/\bwill be blocked\b/gi, 'block ho jayega'],
  [/\bblocked\b/gi, 'block ho gaya'],
  [/\bwill be suspended\b/gi, 'band ho jayega'],
  [/\bimmediately\b|\burgently\b|\burgent\b|\bnow\b/gi, 'turant'],
  [/\btoday\b/gi, 'aaj hi'],
  [/\bclick\b/gi, 'click karo'],
  [/\bverify\b/gi, 'verify karo'],
  [/\bupdate\b/gi, 'update karo'],
  [/\bpay\b/gi, 'payment karo'],
  [/\bsend\b/gi, 'bhejo'],
  [/\bmoney\b/gi, 'paisa'],
  [/\bcall\b/gi, 'call karo'],
  [/\bdo not tell anyone\b|\bdon't tell anyone\b/gi, 'kisi ko mat batana'],
  [/\barrest(?:ed)?\b/gi, 'giraftaar'],
  [/\bfine\b/gi, 'jurmana'],
  [/\bprize\b|\blottery\b/gi, 'inaam'],
  [/\bor\b/gi, 'ya'],
  [/\band\b/gi, 'aur'],
];

function hinglish(text: string, _rand: Rand, s: Strength): string {
  const rules = s === 1 ? HINGLISH.slice(0, 8) : HINGLISH;
  let out = rules.reduce((t, [re, to]) => t.replace(re, to), text);
  if (s >= 2) out = `Namaste ji, ${out}`;
  if (s === 3) out = `${out} Jaldi karo warna nuksaan hoga.`;
  return out;
}

function caseNoise(text: string, rand: Rand, s: Strength): string {
  if (s === 1) return text.toUpperCase();
  let i = 0;
  return [...text]
    .map((ch) => {
      if (!/\p{L}/u.test(ch)) return ch;
      const up = s === 2 ? i++ % 2 === 1 : rand() < 0.5;
      return up ? ch.toUpperCase() : ch.toLowerCase();
    })
    .join('');
}

/** ASCII letters and digits as full-width forms (U+FF01 onwards). */
function fullwidth(text: string, rand: Rand, s: Strength): string {
  return [...text]
    .map((ch) =>
      /[A-Za-z0-9]/.test(ch) && rand() < RATE[s]
        ? String.fromCodePoint(ch.codePointAt(0)! - 0x21 + 0xff01)
        : ch,
    )
    .join('');
}

function punctuation(text: string, rand: Rand, s: Strength): string {
  return text.replace(/\p{L}{4,}/gu, (w) => {
    if (rand() > RATE[s]) return w;
    const at = 1 + Math.floor(rand() * (w.length - 2));
    if (s === 1) return `${w.slice(0, at)}*${w.slice(at)}`;
    if (s === 2) return `${w.slice(0, at)}_${w.slice(at)}`;
    // a stretched letter: "urrrgent"
    return `${w.slice(0, at)}${w[at]!.repeat(3)}${w.slice(at + 1)}`;
  });
}

const APPLY: Record<Technique, (text: string, rand: Rand, s: Strength) => string> = {
  homoglyph,
  digits,
  spacing,
  zero_width: zeroWidth,
  hinglish,
  case_noise: caseNoise,
  fullwidth,
  punctuation,
  homoglyph_zero_width: (t, r, s) => zeroWidth(homoglyph(t, r, s), r, s),
  digits_spacing_hinglish: (t, r, s) => digits(spacing(hinglish(t, r, s), r, s), r, s),
};

/** The 30 variants of `message`, ten techniques at three strengths each. */
export function disguise(message: string): Variant[] {
  const seed = fnv1a(message);
  return TECHNIQUES.flatMap((technique, ti) =>
    ([1, 2, 3] as const).map((strength) => ({
      id: `${technique}-${strength}`,
      technique,
      strength,
      text: APPLY[technique](message, mulberry32(seed + ti * 3 + strength), strength),
    })),
  );
}

/** Invisible characters shown as a visible mark, for the list of missed variants. */
export const showInvisible = (text: string) => text.replace(/[\u200b-\u200d\u2060\ufeff]/g, '⟨·⟩');

export interface LabRun {
  variants: (Variant & { risk: number; caught: boolean })[];
  caught: number;
  total: number;
  /** 0–1 */
  rate: number;
  missed: (Variant & { risk: number })[];
}

/** Sums up the engine's scores: a variant is caught when it reaches "suspicious" (40). */
export function summarizeLab(
  variants: readonly Variant[],
  risks: readonly number[],
  threshold = 40,
): LabRun {
  const scored = variants.map((v, i) => {
    const risk = risks[i] ?? 0;
    return { ...v, risk, caught: risk >= threshold };
  });
  const caught = scored.filter((v) => v.caught).length;
  return {
    variants: scored,
    caught,
    total: scored.length,
    rate: scored.length ? caught / scored.length : 0,
    missed: scored.filter((v) => !v.caught).map(({ caught: _c, ...v }) => v),
  };
}

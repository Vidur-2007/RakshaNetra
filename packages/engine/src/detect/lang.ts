/**
 * Script and language detection (SPEC_A_ENGINE.md §4.1).
 * Counts letters per Unicode block on normalised text.
 */
import type { AnalysisResult } from '@akshi/contracts';

/**
 * Scripts with lexicon packs. Tamil, Kannada, Malayalam and Gujarati have rules but are not app
 * languages (contracts' LANGS), so their letters also count as `other` for language detection.
 * Marathi is written in Devanagari and runs with Hindi.
 */
export type Script = 'latn' | 'deva' | 'beng' | 'telu' | 'taml' | 'knda' | 'mlym' | 'gujr';
export type DetectedLang = AnalysisResult['detectedLang'];

export interface ScriptCounts {
  latn: number;
  deva: number;
  beng: number;
  telu: number;
  /** letters in any other script (Cyrillic, Tamil, …), the four below included */
  other: number;
  taml: number;
  knda: number;
  mlym: number;
  gujr: number;
}

const LETTER = /\p{L}/u;

export function countScripts(text: string): ScriptCounts {
  const c: ScriptCounts = {
    latn: 0,
    deva: 0,
    beng: 0,
    telu: 0,
    other: 0,
    taml: 0,
    knda: 0,
    mlym: 0,
    gujr: 0,
  };
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x0900 && cp <= 0x097f) c.deva++;
    else if (cp >= 0x0980 && cp <= 0x09ff) c.beng++;
    else if (cp >= 0x0c00 && cp <= 0x0c7f) c.telu++;
    else if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) c.latn++;
    else if (cp >= 0xc0 && LETTER.test(ch)) {
      // Latin-1 / Latin Extended letters count as Latin; everything else is "other"
      if (cp <= 0x024f) c.latn++;
      else {
        c.other++;
        if (cp >= 0x0a80 && cp <= 0x0aff) c.gujr++;
        else if (cp >= 0x0b80 && cp <= 0x0bff) c.taml++;
        else if (cp >= 0x0c80 && cp <= 0x0cff) c.knda++;
        else if (cp >= 0x0d00 && cp <= 0x0d7f) c.mlym++;
      }
    }
  }
  return c;
}

/** Scripts with at least one letter in the text. */
export function scriptsPresent(counts: ScriptCounts): Set<Script> {
  const s = new Set<Script>();
  if (counts.latn > 0) s.add('latn');
  if (counts.deva > 0) s.add('deva');
  if (counts.beng > 0) s.add('beng');
  if (counts.telu > 0) s.add('telu');
  if (counts.taml > 0) s.add('taml');
  if (counts.knda > 0) s.add('knda');
  if (counts.mlym > 0) s.add('mlym');
  if (counts.gujr > 0) s.add('gujr');
  return s;
}

/** Romanised Hindi markers (Hinglish). ≥ 3 hits on Latin text → 'hi'. */
export const HINGLISH_MARKERS = [
  'aapka',
  'aapke',
  'aapki',
  'aap',
  'apka',
  'apke',
  'apki',
  'apna',
  'apne',
  'apni',
  'khata',
  'khate',
  'band',
  'turant',
  'jaldi',
  'abhi',
  'kijiye',
  'kijie',
  'karein',
  'karen',
  'kare',
  'karo',
  'karna',
  'kar',
  'paise',
  'paisa',
  'rupaye',
  'nahi',
  'nahin',
  'hoga',
  'hogi',
  'jayega',
  'jayegi',
  'jaega',
  'jaegi',
  'bhejo',
  'bhejiye',
  'bhej',
  'batao',
  'bataiye',
  'bata',
  'hai',
  'hain',
  'ho',
  'hoon',
  'hu',
  'mein',
  'mai',
  'main',
  'ka',
  'ki',
  'ke',
  'ko',
  'se',
  'aur',
  'yeh',
  'ye',
  'kya',
  'kyun',
  'kripya',
  'dijiye',
  'milega',
  'milegi',
  'mil',
  'liye',
  'wala',
  'wale',
  'raha',
  'rahe',
  'rahi',
  'sakte',
  'saktey',
  'kisi',
  'mat',
  'ji',
] as const;
const MARKER_SET = new Set<string>(HINGLISH_MARKERS);
const LATIN_WORD = /[a-z]+/gi;

export function hinglishHits(text: string): number {
  let hits = 0;
  for (const m of text.matchAll(LATIN_WORD)) if (MARKER_SET.has(m[0].toLowerCase())) hits++;
  return hits;
}

export function detectLang(text: string, counts = countScripts(text)): DetectedLang {
  const indic = { hi: counts.deva, bn: counts.beng, te: counts.telu } as const;
  const total = counts.latn + counts.deva + counts.beng + counts.telu + counts.other;
  if (total === 0) return 'other';
  const share = (n: number) => n / total;

  for (const [lang, n] of Object.entries(indic) as [keyof typeof indic, number][]) {
    if (share(n) >= 0.7) return lang;
  }
  const big = [counts.latn, counts.deva, counts.beng, counts.telu, counts.other].filter(
    (n) => share(n) >= 0.25,
  );
  if (big.length >= 2) return 'mixed';

  const largest = Math.max(counts.latn, counts.deva, counts.beng, counts.telu, counts.other);
  if (largest === counts.latn) return hinglishHits(text) >= 3 ? 'hi' : 'en';
  if (largest === counts.deva) return 'hi';
  if (largest === counts.beng) return 'bn';
  if (largest === counts.telu) return 'te';
  return 'other';
}

/**
 * Languages with rules but outside the model's training data (en, hi, te, bn in their own scripts,
 * plus Hinglish). analyze() skips the model layer for them: its score there would be noise.
 */
export type RegionalLang = 'mr' | 'ta' | 'kn' | 'ml' | 'gu' | 'te-latn' | 'bn-latn';

/** Marathi words that Hindi does not use. ≥ 2 on Devanagari text → Marathi. */
export const MARATHI_MARKERS = [
  'आहे',
  'आहेत',
  'तुमचे',
  'तुमचा',
  'तुमची',
  'तुम्ही',
  'तुम्हाला',
  'आणि',
  'नाही',
  'करा',
  'केले',
  'जाईल',
  'होईल',
  'मध्ये',
  'लगेच',
  'सांगा',
  'पाठवा',
  'नका',
  'आलेला',
  'आपले',
] as const;
/** Romanised Telugu markers. ≥ 3, and more than the Hinglish markers → Telugu. */
export const TELUGU_LATN_MARKERS = [
  'mee',
  'meeru',
  'meeku',
  'miru',
  'cheyandi',
  'cheppandi',
  'pampandi',
  'ivvandi',
  'avtundi',
  'avuthundi',
  'undi',
  'ledu',
  'nundi',
  'chesi',
  'cheste',
  'dabbulu',
  'vachina',
  'andi',
  'garu',
  'kada',
  'ee',
  'evaritho',
  'evariki',
  'cheyakandi',
  'cheppakandi',
  'eppudu',
] as const;
/** Romanised Bengali markers. ≥ 3, and more than the Hinglish markers → Bengali. */
export const BENGALI_LATN_MARKERS = [
  'apnar',
  'apni',
  'apnake',
  'korun',
  'hobe',
  'jabe',
  'theke',
  'ache',
  'nei',
  'bolun',
  'kore',
  'taka',
  'ekhuni',
  'ekhoni',
  'kauke',
  'korben',
  'pathan',
  'amar',
  'ei',
  'karo',
  'sathe',
  'kokhono',
  'chay',
] as const;

const MR_SET = new Set<string>(MARATHI_MARKERS);
const TE_SET = new Set<string>(TELUGU_LATN_MARKERS);
const BN_SET = new Set<string>(BENGALI_LATN_MARKERS);
const DEVA_WORD = /[\u0900-\u097f]+/g;

function hits(text: string, re: RegExp, set: ReadonlySet<string>): number {
  let n = 0;
  for (const m of text.matchAll(re)) if (set.has(m[0].toLowerCase())) n++;
  return n;
}

export function regionalLang(text: string, counts = countScripts(text)): RegionalLang | null {
  const regional = { ta: counts.taml, kn: counts.knda, ml: counts.mlym, gu: counts.gujr } as const;
  const own = Math.max(...Object.values(regional));
  if (own > 0 && own >= counts.latn + counts.deva + counts.beng + counts.telu) {
    return (Object.keys(regional) as (keyof typeof regional)[]).find((k) => regional[k] === own)!;
  }
  const largest = Math.max(counts.latn, counts.deva, counts.beng, counts.telu);
  if (largest === 0) return null;
  if (largest === counts.deva) return hits(text, DEVA_WORD, MR_SET) >= 2 ? 'mr' : null;
  if (largest !== counts.latn) return null;
  const te = hits(text, LATIN_WORD, TE_SET);
  const bn = hits(text, LATIN_WORD, BN_SET);
  const hi = hinglishHits(text);
  if (te >= 3 && te > hi && te >= bn) return 'te-latn';
  if (bn >= 3 && bn > hi && bn > te) return 'bn-latn';
  return null;
}

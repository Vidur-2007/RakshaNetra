/**
 * SEBI registration numbers in investment messages. Registered investment advisers, research
 * analysts, stock brokers and portfolio managers each have a number with a fixed prefix (INA, INH,
 * INZ, INP, then nine digits), as listed on SEBI's registered-intermediary pages. A number in the
 * right format is not proof: scammers quote real advisers' numbers, so the person still has to be
 * matched against SEBI's list.
 */
import type { AnalysisResult, Finding } from '@akshi/contracts';
import { isInvestmentPitch } from './valid';

export type SebiKind = 'adviser' | 'analyst' | 'broker' | 'portfolio';

/** What each prefix's registration is for, in the words SEBI's lists use. */
export const SEBI_KINDS: Readonly<Record<SebiKind, { prefix: string; name: string }>> = {
  adviser: { prefix: 'INA', name: 'Investment Adviser' },
  analyst: { prefix: 'INH', name: 'Research Analyst' },
  broker: { prefix: 'INZ', name: 'stock broker' },
  portfolio: { prefix: 'INP', name: 'Portfolio Manager' },
};

const BY_LETTER: Readonly<Record<string, SebiKind>> = {
  A: 'adviser',
  H: 'analyst',
  Z: 'broker',
  P: 'portfolio',
};

export interface SebiNumber {
  /** as SEBI writes it: prefix and nine digits, no spaces */
  number: string;
  kind: SebiKind;
}

const NUMBER_RE = /(?<![A-Za-z0-9])IN([AHZP])[\s-]?(\d{9})(?![0-9])/giu;

/** The SEBI-format registration numbers in a text, at most five, without repeats. */
export function sebiNumbers(text: string): SebiNumber[] {
  const out = new Map<string, SebiNumber>();
  for (const m of text.matchAll(NUMBER_RE)) {
    const letter = m[1]!.toUpperCase();
    const number = `IN${letter}${m[2]!}`;
    if (!out.has(number)) out.set(number, { number, kind: BY_LETTER[letter]! });
    if (out.size === 5) break;
  }
  return [...out.values()];
}

const CLAIM_RE =
  /\bsebi[\s-]*(?:regd\.?|registered|approved|certified|authori[sz]ed|licen[sc]ed|verified)\b|\bregistered\s+(?:with|under|by)\s+sebi\b|\bsebi\s+(?:ria|ra)\b|सेबी[\s-]*(?:से\s+)?(?:पंजीकृत|रजिस्टर्ड|अधिकृत|मान्यता प्राप्त)|సెబీ[\s-]*(?:నమోదిత|రిజిస్టర్డ్|ఆమోదిత)|সেবি[\s-]*(?:নিবন্ধিত|রেজিস্টার্ড|অনুমোদিত)/giu;
const NOT_BEFORE = /\b(?:not|never|no|un)\s*$|नहीं\s*$|కాదు\s*$|নয়\s*$/iu;

/** True when the text says it is SEBI-registered (and does not say "not"). */
export function claimsSebi(text: string): boolean {
  for (const m of text.matchAll(CLAIM_RE)) {
    const before = text.slice(Math.max(0, m.index - 12), m.index);
    if (!NOT_BEFORE.test(before)) return true;
  }
  return false;
}

/**
 * `india.sebi_number` (notice) when a number is quoted, or `india.sebi_claim_no_number` (warning)
 * when an investment message claims SEBI registration without one.
 */
export function sebiFindings(
  r: Pick<AnalysisResult, 'text' | 'category' | 'signals'>,
  evidenceIds: string[] = [],
): Finding[] {
  const numbers = sebiNumbers(r.text);
  const claim = claimsSebi(r.text);
  if (!numbers.length && !(claim && isInvestmentPitch(r))) return [];
  if (!numbers.length)
    return [
      {
        id: 'india.sebi_claim_no_number',
        level: 'warning',
        title: 'Says it is SEBI-registered but gives no registration number',
        detail:
          "Registered investment advisers (INA…) and research analysts (INH…) have a SEBI registration number. Ask for it, then look it up on SEBI's list before you pay or share anything.",
        evidenceIds,
      },
    ];
  const listed = numbers
    .map((n) => `${n.number} (the format for a ${SEBI_KINDS[n.kind].name})`)
    .join(', ');
  return [
    {
      id: 'india.sebi_number',
      level: 'notice',
      title: 'Quotes a SEBI registration number',
      detail: `${listed}. The format alone is not proof: look the number up on SEBI's list of registered intermediaries and check that the name, phone number and email there match whoever is contacting you. Scammers copy real advisers' numbers.`,
      evidenceIds,
    },
  ];
}

/**
 * The documents the similar-scam search runs over (docs/SPEC_A_AGENTS.md §8.2): a few messages of
 * every kind of scam in every language from the synthetic dataset, and the scam pattern cards. All
 * of it is sample data, and the case page labels it so.
 */
import { normalizeText, type Lang, type PatternCard, type ScamCategory } from '@akshi/contracts';
import { categoryText } from '@akshi/engine';

/** [category, lang, text, channel], as in @akshi/content's campaign-samples.json */
export type CampaignSample = readonly [ScamCategory, string, string, string];

export interface SimilarDoc {
  id: string;
  /** what the case page shows */
  title: string;
  /** what is searched and embedded */
  text: string;
}

/** Messages per kind of scam and language; about 300 documents in all. */
export const PER_GROUP = 4;
const EXCERPT = 70;
const LANGS: readonly Lang[] = ['en', 'hi', 'te', 'bn'];

/** FNV-1a, so an id stays the same while its text does. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return h.toString(36);
}

export const wordsOf = (text: string): string[] =>
  normalizeText(text)
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((w) => w.length > 1 && !/^\d+$/.test(w));

function excerpt(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= EXCERPT) return flat;
  const cut = flat.slice(0, EXCERPT);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), EXCERPT / 2)).trimEnd()}…`;
}

/** Different wordings of one kind of scam, not four copies of one template. */
function varied<T extends { text: string }>(group: readonly T[], n: number): T[] {
  const sets = group.map((g) => new Set(wordsOf(g.text)));
  const overlap = (a: Set<string>, b: Set<string>) => {
    let shared = 0;
    for (const w of a) if (b.has(w)) shared++;
    return shared / Math.max(1, a.size + b.size - shared);
  };
  const picked: number[] = group.length ? [0] : [];
  while (picked.length < Math.min(n, group.length)) {
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < group.length; i++) {
      if (picked.includes(i)) continue;
      const score = Math.max(...picked.map((p) => overlap(sets[i]!, sets[p]!)));
      if (score < bestScore) [best, bestScore] = [i, score];
    }
    picked.push(best);
  }
  return picked.sort((a, b) => a - b).map((i) => group[i]!);
}

export function buildCorpus(
  samples: readonly CampaignSample[],
  patterns: readonly PatternCard[],
): SimilarDoc[] {
  const groups = new Map<string, { category: ScamCategory; text: string }[]>();
  for (const [category, lang, text] of samples) {
    const key = `${category}:${lang}`;
    groups.set(key, [...(groups.get(key) ?? []), { category, text }]);
  }
  const messages = [...groups.keys()].sort().flatMap((key) =>
    varied(groups.get(key) ?? [], PER_GROUP).map(({ category, text }) => ({
      id: `msg-${category}-${hash(text)}`,
      title: `${categoryText(category, 'en').name}: "${excerpt(text)}"`,
      text,
    })),
  );
  const cards = patterns.flatMap((p) =>
    LANGS.map((lang) => ({
      id: `${p.id}-${lang}`,
      title: `Scam pattern: ${p.title.en}`,
      text: `${p.title[lang]}. ${p.body[lang]}`,
    })),
  );
  return [...messages, ...cards];
}

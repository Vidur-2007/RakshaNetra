/**
 * The offline answer for "Ask the case": the kit's FAQ searched with MiniSearch (BM25) in the
 * person's language, with English as a second field. Used when there is no internet, the AI second
 * opinion is off, or the AI answer was refused.
 */
import type { FaqItem, Lang } from '@akshi/contracts';
import MiniSearch from 'minisearch';

export interface FaqHit {
  id: string;
  question: string;
  answer: string;
  score: number;
}

interface Doc {
  id: string;
  q: string;
  a: string;
  en: string;
  tags: string;
}

/** lower means the FAQ does not really cover the question */
export const MIN_FAQ_SCORE = 2;

export function createFaqSearch(
  items: readonly FaqItem[],
  lang: Lang,
): (question: string) => FaqHit | null {
  const search = new MiniSearch<Doc>({
    fields: ['q', 'a', 'en', 'tags'],
    storeFields: ['q', 'a'],
    searchOptions: { boost: { q: 3, tags: 2, en: 1.5 }, fuzzy: 0.2, prefix: true },
  });
  search.addAll(
    items.map((f) => ({
      id: f.id,
      q: f.q[lang] || f.q.en,
      a: f.a[lang] || f.a.en,
      en: lang === 'en' ? '' : `${f.q.en} ${f.a.en}`,
      tags: f.tags.join(' '),
    })),
  );
  return (question) => {
    const [top] = search.search(question.slice(0, 300));
    if (!top || top.score < MIN_FAQ_SCORE) return null;
    return {
      id: String(top.id),
      question: String(top['q']),
      answer: String(top['a']),
      score: top.score,
    };
  };
}

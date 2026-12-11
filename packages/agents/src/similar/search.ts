/**
 * Similar sample scams (docs/SPEC_A_AGENTS.md §8.2): BM25 with MiniSearch, plus cosine similarity
 * of precomputed embeddings when the text was embedded too. Pure: the caller loads the documents,
 * the vectors and the query vector.
 */
import type { CaseFile } from '@akshi/contracts';
import MiniSearch from 'minisearch';
import { wordsOf, type SimilarDoc } from './corpus';

/** packages/agents/data/embeddings.json: int8 vectors, base64, scaled to their largest value */
export interface Embeddings {
  model: string;
  dims: number;
  vectors: Record<string, string>;
}

/**
 * Chosen by looking at ten sample queries (docs/progress/a.md, Phase 5): the sample scams they
 * should find score above these, ordinary messages below.
 */
export const MIN_HYBRID = 0.45;
export const MIN_BM25 = 0.15;
export const TOP = 3;
/** a case can hold several long texts; the start says what it is about */
export const MAX_QUERY = 2_000;

const QUERY_ID = '\u0000query';

export function decodeVector(base64: string): Int8Array {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Int8Array(bytes.buffer);
}

export function encodeVector(vector: readonly number[]): string {
  const top = Math.max(...vector.map(Math.abs)) || 1;
  const bytes = Uint8Array.from(vector, (v) => Math.round((v / top) * 127) & 0xff);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i]!;
    const y = b[i]!;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export interface SimilarSearch {
  /** `vector`: the embedding of `text`, or null offline; then only words count */
  search(text: string, vector: readonly number[] | null): CaseFile['similar'];
  /** every score, for choosing the thresholds */
  scores(
    text: string,
    vector: readonly number[] | null,
  ): (CaseFile['similar'][number] & { bm25: number; cosine: number | null })[];
}

export function createSearch(
  docs: readonly SimilarDoc[],
  embeddings: Embeddings | null,
): SimilarSearch {
  const index = new MiniSearch<SimilarDoc>({
    fields: ['text'],
    storeFields: [],
    tokenize: wordsOf,
    processTerm: (term) => term,
  });
  index.addAll(docs);
  const byId = new Map(docs.map((d) => [d.id, d]));
  const vectors = new Map<string, Int8Array>();
  for (const [id, v] of Object.entries(embeddings?.vectors ?? {})) vectors.set(id, decodeVector(v));

  const scores: SimilarSearch['scores'] = (raw, vector) => {
    const text = raw.slice(0, MAX_QUERY);
    if (!wordsOf(text).length) return [];
    // BM25 has no upper end: the query scored against itself is the most it could reach
    index.add({ id: QUERY_ID, title: '', text });
    const found = index.search(text, { combineWith: 'OR' });
    index.remove({ id: QUERY_ID, title: '', text });
    const self = found.find((r) => r.id === QUERY_ID)?.score ?? 0;
    const words = new Map(found.map((r) => [String(r.id), self ? r.score / self : 0]));
    const usable = vector && vectors.size ? vector : null;
    return docs
      .map((d) => {
        const bm25 = Math.min(1, words.get(d.id) ?? 0);
        const stored = usable ? vectors.get(d.id) : undefined;
        const cos = usable && stored ? cosine(usable, stored) : null;
        return {
          id: d.id,
          title: d.title,
          bm25,
          cosine: cos,
          score: cos === null ? bm25 : 0.5 * bm25 + 0.5 * cos,
        };
      })
      .sort((a, b) => b.score - a.score);
  };

  return {
    scores,
    search(text, vector) {
      const all = scores(text, vector);
      return all
        .filter((r) => r.score >= (r.cosine === null ? MIN_BM25 : MIN_HYBRID))
        .slice(0, TOP)
        .map(({ id, score }) => ({
          id,
          title: byId.get(id)?.title ?? id,
          score: Math.round(score * 100) / 100,
        }));
    },
  };
}

import type { Embeddings } from './search';

export { buildCorpus, PER_GROUP, type CampaignSample, type SimilarDoc } from './corpus';
export {
  cosine,
  createSearch,
  encodeVector,
  MAX_QUERY,
  MIN_BM25,
  MIN_HYBRID,
  type Embeddings,
  type SimilarSearch,
} from './search';

/** The stored vectors of the corpus; null when they were not built. */
export async function loadEmbeddings(): Promise<Embeddings | null> {
  try {
    return (await import('../../data/embeddings.json')).default as Embeddings;
  } catch {
    return null;
  }
}

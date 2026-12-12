/**
 * One text to one vector with the Gemini embedding model (docs/SPEC_A_AGENTS.md §8.2). Used by
 * POST /api/embed and by scripts/build-embeddings.ts, which must embed the same way: the app
 * compares the two only when the model and the size match.
 */
export const EMBED_DIMENSIONS = 768;
/** messages are compared with messages, so both sides use the same task */
export const EMBED_TASK = 'SEMANTIC_SIMILARITY';
export const EMBED_TIMEOUT_MS = 3_000;
export const MAX_EMBED_CHARS = 2_000;

export type Embedder = (text: string, signal: AbortSignal) => Promise<number[]>;

export function embedderFromEnv(env: NodeJS.ProcessEnv = process.env): {
  model: string;
  embed: Embedder;
} | null {
  const apiKey = env.GEMINI_API_KEY;
  const model = env.GEMINI_EMBED_MODEL?.trim();
  if (!apiKey || !model) return null;
  return {
    model,
    async embed(text, signal) {
      const [{ embed }, { createGoogleGenerativeAI }] = await Promise.all([
        import('ai'),
        import('@ai-sdk/google'),
      ]);
      const { embedding } = await embed({
        model: createGoogleGenerativeAI({ apiKey }).embedding(model),
        value: text.slice(0, MAX_EMBED_CHARS),
        maxRetries: 0,
        abortSignal: signal,
        providerOptions: {
          google: { outputDimensionality: EMBED_DIMENSIONS, taskType: EMBED_TASK },
        },
      });
      return embedding;
    },
  };
}

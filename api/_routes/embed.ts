// POST /api/embed — docs/SPEC_A_AGENTS.md §8.2.
// Masked text to a vector, for the similar-scam search. Any failure is a 503 and the app then
// searches by words only. Logs status and timing, never the text.
import { EmbedRequestSchema, EmbedResponseSchema } from '@akshi/contracts';
import { maskPII } from '@akshi/engine';
import { EMBED_TIMEOUT_MS, embedderFromEnv, type Embedder } from '../_lib/a/embed.js';
import { apiError, json, logEvent, readJson } from '../_lib/http.js';
import { limited } from '../_lib/ratelimit.js';

/** Tests only: replace the model. */
let override: { model: string; embed: Embedder } | null = null;
export function __setEmbedder(e: { model: string; embed: Embedder } | null): void {
  override = e;
}

export async function POST(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('embed', request);
  if (limit) return limit;
  let body: unknown;
  try {
    body = await readJson(request, 16_000);
  } catch {
    return apiError(400, 'bad_request', 'Body must be JSON (max 16 KB)');
  }
  const parsed = EmbedRequestSchema.safeParse(body);
  if (!parsed.success || !parsed.data.text.trim())
    return apiError(400, 'bad_request', 'text must be 1 to 2,000 characters');

  const embedder = override ?? embedderFromEnv();
  if (!embedder) return apiError(503, 'upstream_unavailable', 'No embedding model is configured');
  try {
    // the client masks already; this is the last stop before the provider
    const vector = await embedder.embed(
      maskPII(parsed.data.text).masked,
      AbortSignal.timeout(EMBED_TIMEOUT_MS),
    );
    const out = EmbedResponseSchema.parse({ vector, model: embedder.model });
    logEvent('embed', { status: 200, ms: Date.now() - t0 });
    return json(out);
  } catch {
    logEvent('embed', { status: 503, ms: Date.now() - t0 });
    return apiError(503, 'upstream_unavailable', 'No embedding is available right now');
  }
}

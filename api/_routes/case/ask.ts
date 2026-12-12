// POST /api/case/ask: one question about a case, answered only from its masked findings, with the
// findings it used. Same rate bucket and evidence guard as /api/case/summary. Any failure is a 503,
// and the app then answers from its own FAQ. Logs the provider, status and timings only.
import { CaseAskRequestSchema, runCaseAsk } from '../../_lib/a/case-ask.js';
import { providersFromEnv, type AiProvider } from '../../_lib/ai.js';
import { apiError, json, logEvent, readJson } from '../../_lib/http.js';
import { limited } from '../../_lib/ratelimit.js';

/** Tests only: replace the env-based providers. */
let providerOverride: AiProvider[] | null = null;
export function __setProviders(p: AiProvider[] | null): void {
  providerOverride = p;
}

export async function POST(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('case', request);
  if (limit) return limit;
  let body: unknown;
  try {
    body = await readJson(request, 32_000);
  } catch {
    return apiError(400, 'bad_request', 'Body must be JSON (max 32 KB)');
  }
  const parsed = CaseAskRequestSchema.safeParse(body);
  if (!parsed.success)
    return apiError(400, 'bad_request', 'Invalid question (1 to 40 findings with unique ids)');

  const providers = providerOverride ?? providersFromEnv();
  if (!providers.length)
    return apiError(503, 'upstream_unavailable', 'No AI provider is configured');
  const result = await runCaseAsk(parsed.data, providers, {
    log: (f) =>
      logEvent('case/ask', { provider: f.provider, ms: f.ms, status: f.status, reason: f.reason }),
  });
  logEvent('case/ask', { status: result.ok ? 200 : 503, ms: Date.now() - t0 });
  if (!result.ok) return apiError(503, 'upstream_unavailable', 'No answer is available right now');
  return json(result.body);
}

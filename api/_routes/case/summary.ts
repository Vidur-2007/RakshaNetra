// POST /api/case/summary — docs/SPEC_A_AGENTS.md §4.3.
// Rewrites masked finding titles as a short summary. Any failure is a 503, and the app then uses
// its own template. Logs the provider, status and timings only.
import { CaseSummaryRequestSchema } from '@akshi/contracts';
import { runCaseSummary } from '../../_lib/a/case-summary.js';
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
  const parsed = CaseSummaryRequestSchema.safeParse(body);
  if (!parsed.success)
    return apiError(400, 'bad_request', 'Invalid case summary request (at most 40 findings)');

  const providers = providerOverride ?? providersFromEnv();
  if (!providers.length)
    return apiError(503, 'upstream_unavailable', 'No AI provider is configured');
  const result = await runCaseSummary(parsed.data, providers, {
    log: (f) =>
      logEvent('case/summary', {
        provider: f.provider,
        ms: f.ms,
        status: f.status,
        reason: f.reason,
      }),
  });
  logEvent('case/summary', { status: result.ok ? 200 : 503, ms: Date.now() - t0 });
  if (!result.ok)
    return apiError(503, 'upstream_unavailable', 'No AI summary is available right now');
  return json(result.body);
}

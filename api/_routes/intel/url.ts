// GET /api/intel/url?url= — docs/SPEC_A_AGENTS.md §4.1.
// What is known about a link: redirects, age, Google Safe Browsing, certificates, DNS, page facts.
// Logs the status and timings only, never the link.
import { lookupLink, type IntelDeps, type IntelResult } from '../../_lib/a/intel.js';
import { apiError, json, logEvent } from '../../_lib/http.js';
import { limited } from '../../_lib/ratelimit.js';
import { SsrfError } from '../../_lib/ssrf.js';

/** Tests only: replace the network. */
let depsOverride: IntelDeps | null = null;
export function __setDeps(deps: IntelDeps | null): void {
  depsOverride = deps;
}

export async function GET(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('intel', request);
  if (limit) return limit;
  const target = new URL(request.url).searchParams.get('url') ?? '';
  let result: IntelResult;
  try {
    result = await lookupLink(
      target,
      depsOverride ?? { safeBrowsingKey: process.env.SAFE_BROWSING_API_KEY },
    );
  } catch (err) {
    if (err instanceof SsrfError)
      return apiError(400, 'bad_request', `url not allowed: ${err.code}`);
    logEvent('intel/url', { status: 500, ms: Date.now() - t0 });
    return apiError(500, 'internal', 'The link could not be checked');
  }
  logEvent('intel/url', { status: 200, ms: Date.now() - t0, ...result.timings });
  return json(result.intel, {
    headers: { 'cache-control': `private, max-age=${result.maxAgeSec}` },
  });
}

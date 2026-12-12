// GET /api/intel/lookalikes?domain= — look-alike domain hunter.
// Up to 60 look-alikes of a registrable domain, which of them exist in DNS (dns.google, 8 at a
// time, 7-second budget) and the RDAP age of the first 10 live ones. No site is visited.
import type { ApiFetch } from '../../_lib/a/http.js';
import { BadTargetError, huntLookalikes, targetDomain } from '../../_lib/a/lookalikes.js';
import { apiError, json, logEvent } from '../../_lib/http.js';
import { limited } from '../../_lib/ratelimit.js';
import type { RdapFetch } from '../../_lib/rdap.js';

/** Tests only: replace the network and the time budget. */
let depsOverride: {
  dns?: ApiFetch;
  rdap?: RdapFetch;
  budgetMs?: number;
  now?: () => number;
} | null = null;
export function __setDeps(d: typeof depsOverride): void {
  depsOverride = d;
}

export async function GET(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('intel', request);
  if (limit) return limit;
  let domain: string;
  try {
    domain = targetDomain(new URL(request.url).searchParams.get('domain') ?? '');
  } catch (err) {
    if (!(err instanceof BadTargetError)) throw err;
    return apiError(400, 'bad_request', 'domain must be a public website, like example.com');
  }
  const body = await huntLookalikes(domain, depsOverride ?? {});
  logEvent('intel/lookalikes', { status: 200, ms: Date.now() - t0 });
  return json(body, { headers: { 'cache-control': 'private, max-age=900' } });
}

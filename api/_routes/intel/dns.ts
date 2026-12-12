// GET /api/intel/dns?domain= — docs/SPEC_A_AGENTS.md §4.2.
// SPF, DMARC and MX of a registrable domain, for the email header check. A field that could not be
// looked up is null, the same as a record that does not exist.
import { IntelDnsResponseSchema } from '@akshi/contracts';
import { lookupMailDns } from '../../_lib/a/dns.js';
import type { ApiFetch } from '../../_lib/a/http.js';
import { apiError, json, logEvent } from '../../_lib/http.js';
import { limited } from '../../_lib/ratelimit.js';
import { registrableDomain } from '../../_lib/rdap.js';

/** Tests only: replace the network. */
let fetchOverride: ApiFetch | null = null;
export function __setFetch(f: ApiFetch | null): void {
  fetchOverride = f;
}

export async function GET(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('intel', request);
  if (limit) return limit;
  let domain: string;
  try {
    domain = registrableDomain(new URL(request.url).searchParams.get('domain') ?? '');
  } catch {
    return apiError(400, 'bad_request', 'domain must be a registrable domain, like example.com');
  }
  const body = IntelDnsResponseSchema.parse(
    await lookupMailDns(domain, fetchOverride ? { fetch: fetchOverride } : {}),
  );
  logEvent('intel/dns', { status: 200, ms: Date.now() - t0 });
  return json(body, { headers: { 'cache-control': 'private, max-age=900' } });
}

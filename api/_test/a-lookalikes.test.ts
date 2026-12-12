/** Look-alike domain hunter with a fake DNS over HTTPS and a fake RDAP: no network. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ApiFetch } from '../_lib/a/http.js';
import {
  huntLookalikes,
  LOOKALIKE_CONCURRENCY,
  LookalikesResponseSchema,
  MAX_AGE_LOOKUPS,
  targetDomain,
} from '../_lib/a/lookalikes.js';
import { resetRateLimits } from '../_lib/ratelimit.js';
import { GET, __setDeps } from '../_routes/intel/lookalikes.js';

const NOW = Date.parse('2026-12-12T12:00:00Z');
const ok = (body: unknown) => Promise.resolve(Response.json(body));

/** A fake dns.google: the names in `live` have an A record, every other name does not exist. */
const doh =
  (live: readonly string[], seen: string[] = []): ApiFetch =>
  (url) => {
    const name = new URL(url).searchParams.get('name') ?? '';
    const type = new URL(url).searchParams.get('type');
    seen.push(`${type} ${name}`);
    if (!live.includes(name)) return ok({ Status: 3 });
    return ok({ Status: 0, Answer: type === 'A' ? [{ type: 1, data: '203.0.113.7' }] : [] });
  };
const rdap = (days: number) => () =>
  ok({
    events: [
      { eventAction: 'registration', eventDate: new Date(NOW - days * 86_400_000).toISOString() },
    ],
  });

beforeEach(() => resetRateLimits());
afterEach(() => __setDeps(null));

describe('huntLookalikes', () => {
  it('marks live look-alikes and gives their age', async () => {
    const r = await huntLookalikes('paytm.com', {
      dns: doh(['paytm.in', 'payytm.com']),
      rdap: rdap(12),
      now: () => NOW,
    });
    expect(LookalikesResponseSchema.parse(r)).toEqual(r);
    expect(r.total).toBeLessThanOrEqual(60);
    expect(r.checked).toBe(r.total);
    expect(r.partial).toBe(false);
    const live = r.lookalikes.filter((l) => l.resolves);
    expect(live.map((l) => l.domain).sort()).toEqual(['paytm.in', 'payytm.com']);
    expect(live.every((l) => l.ageDays === 12)).toBe(true);
    expect(r.lookalikes.find((l) => l.domain === 'patm.com')?.resolves).toBe(false);
  });

  it('asks RDAP about at most 10 live look-alikes', async () => {
    let rdapCalls = 0;
    const all = (await huntLookalikes('hdfcbank.com', { dns: doh([]) })).lookalikes.map(
      (l) => l.domain,
    );
    const r = await huntLookalikes('hdfcbank.com', {
      dns: doh(all),
      rdap: () => {
        rdapCalls++;
        return rdap(3)();
      },
      now: () => NOW,
    });
    expect(r.lookalikes.filter((l) => l.resolves)).toHaveLength(all.length);
    expect(rdapCalls).toBe(MAX_AGE_LOOKUPS);
    expect(r.lookalikes.filter((l) => l.ageDays !== undefined)).toHaveLength(MAX_AGE_LOOKUPS);
  });

  it('keeps at most 8 DNS lookups in flight', async () => {
    let inFlight = 0;
    let most = 0;
    const slow: ApiFetch = async (url) => {
      inFlight++;
      most = Math.max(most, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return doh([])(url, {});
    };
    await huntLookalikes('sbi.co.in', { dns: slow });
    // A and AAAA are asked together for each name
    expect(most).toBeLessThanOrEqual(LOOKALIKE_CONCURRENCY * 2);
    expect(most).toBeGreaterThan(2);
  });

  it('stops at the time budget and says the list is partial', async () => {
    const hang: ApiFetch = () => new Promise(() => undefined);
    const t0 = Date.now();
    const r = await huntLookalikes('hdfcbank.com', { dns: hang, budgetMs: 150 });
    expect(Date.now() - t0).toBeLessThan(2_000);
    expect(r.partial).toBe(true);
    expect(r.checked).toBe(0);
    expect(r.lookalikes.every((l) => l.resolves === null)).toBe(true);
  });

  it('treats a failing DNS as unknown, not as "does not exist"', async () => {
    const r = await huntLookalikes('paytm.com', { dns: () => Promise.reject(new Error('down')) });
    expect(r.lookalikes.every((l) => l.resolves === null)).toBe(true);
  });
});

describe('targetDomain', () => {
  it('reads a domain or a link as its registrable domain', () => {
    expect(targetDomain('SBI.co.in')).toBe('sbi.co.in');
    expect(targetDomain('https://www.onlinesbi.sbi/login?x=1')).toBe('onlinesbi.sbi');
  });

  it.each([
    '',
    'localhost',
    '10.0.0.1',
    'file:///etc/passwd',
    'http://user:pw@example.com',
    'not a domain',
  ])('refuses %s', (raw) => {
    expect(() => targetDomain(raw)).toThrow();
  });
});

describe('GET /api/intel/lookalikes', () => {
  const get = (domain: string) =>
    GET(new Request(`http://localhost/api/intel/lookalikes?domain=${encodeURIComponent(domain)}`));

  it('answers with the hunt, cached privately', async () => {
    __setDeps({ dns: doh(['paytm.in']), rdap: rdap(400), now: () => NOW });
    const res = await get('paytm.com');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, max-age=900');
    const body = LookalikesResponseSchema.parse(await res.json());
    expect(body.domain).toBe('paytm.com');
    expect(body.lookalikes.find((l) => l.domain === 'paytm.in')).toMatchObject({
      resolves: true,
      ageDays: 400,
    });
  });

  it('refuses a private address with 400', async () => {
    expect((await get('192.168.0.1')).status).toBe(400);
    expect((await get('')).status).toBe(400);
  });
});

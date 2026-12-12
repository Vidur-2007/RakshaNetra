/**
 * Look-alike domain hunter: which of up to 60 look-alikes of a domain exist in DNS, and how old
 * the first ten live ones are. DNS over HTTPS only (dns.google) and RDAP: no site is visited.
 */
import { LOOKALIKE_KINDS, lookalikeDomains, type Lookalike } from '@akshi/engine';
import { parse } from 'tldts';
import { z } from 'zod';
import { lookupDomainAge, registrableDomain, type RdapFetch } from '../rdap.js';
import { checkTarget } from '../ssrf.js';
import { DNS_TIMEOUT_MS, hostResolves } from './dns.js';
import type { ApiFetch } from './http.js';

export const LOOKALIKE_BUDGET_MS = 7_000;
export const LOOKALIKE_CONCURRENCY = 8;
/** RDAP is asked about this many live look-alikes, in list order */
export const MAX_AGE_LOOKUPS = 10;

export const LookalikeResultSchema = z.object({
  domain: z.string(),
  display: z.string(),
  kind: z.enum(LOOKALIKE_KINDS),
  /** null: not checked in time, or DNS gave no answer */
  resolves: z.boolean().nullable(),
  ageDays: z.number().int().nonnegative().optional(),
  registered: z.string().optional(),
});
export const LookalikesResponseSchema = z.object({
  domain: z.string(),
  checkedAt: z.string(),
  total: z.number().int().nonnegative(),
  /** look-alikes DNS answered for */
  checked: z.number().int().nonnegative(),
  /** the time budget ran out before every name was asked about */
  partial: z.boolean(),
  lookalikes: z.array(LookalikeResultSchema),
});
export type LookalikesResponse = z.infer<typeof LookalikesResponseSchema>;
type LookalikeResult = z.infer<typeof LookalikeResultSchema>;

export class BadTargetError extends Error {}

/** "https://www.sbi.co.in/login", "SBI.co.in" → "sbi.co.in". Throws BadTargetError. */
export function targetDomain(raw: string): string {
  const input = raw.trim();
  if (!input || input.length > 300) throw new BadTargetError('empty');
  try {
    const url = checkTarget(/^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`);
    const d = parse(url.hostname).domain;
    if (!d) throw new BadTargetError('no domain');
    return registrableDomain(d);
  } catch {
    throw new BadTargetError('bad target');
  }
}

export interface LookalikeDeps {
  dns?: ApiFetch;
  rdap?: RdapFetch;
  now?: () => number;
  budgetMs?: number;
}

/** Runs `fn` over `items`, at most `limit` at a time, starting none after `deadline`. */
async function pool<T>(
  items: readonly T[],
  limit: number,
  deadline: number,
  fn: (item: T, i: number) => Promise<void>,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length && Date.now() < deadline) {
      const i = next++;
      await fn(items[i]!, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/** Resolves with `fallback` when `p` takes longer than `ms`. */
function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), Math.max(0, ms));
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

export async function huntLookalikes(
  domain: string,
  deps: LookalikeDeps = {},
): Promise<LookalikesResponse> {
  const now = deps.now ?? Date.now;
  const deadline = Date.now() + (deps.budgetMs ?? LOOKALIKE_BUDGET_MS);
  const left = () => deadline - Date.now();
  const variants: Lookalike[] = lookalikeDomains(domain);
  const results: LookalikeResult[] = variants.map((v) => ({ ...v, resolves: null }));
  let answered = 0;
  let asked = 0;

  await pool(variants, LOOKALIKE_CONCURRENCY, deadline, async (v, i) => {
    const timeoutMs = Math.min(DNS_TIMEOUT_MS, left());
    if (timeoutMs <= 0) return;
    asked++;
    const resolves = await within(
      hostResolves(v.domain, { ...(deps.dns ? { fetch: deps.dns } : {}), timeoutMs }),
      timeoutMs,
      null,
    );
    results[i]!.resolves = resolves;
    if (resolves !== null) answered++;
  });

  const live = results.filter((r) => r.resolves).slice(0, MAX_AGE_LOOKUPS);
  if (live.length && left() > 0) {
    await Promise.all(
      live.map(async (r) => {
        const age = await within(
          lookupDomainAge(r.domain, { now, ...(deps.rdap ? { fetch: deps.rdap } : {}) }),
          left(),
          null,
        );
        if (age?.ageDays !== undefined) r.ageDays = age.ageDays;
        if (age?.registered) r.registered = age.registered;
      }),
    );
  }

  return LookalikesResponseSchema.parse({
    domain,
    checkedAt: new Date(now()).toISOString(),
    total: results.length,
    checked: answered,
    partial: asked < results.length,
    lookalikes: results,
  });
}

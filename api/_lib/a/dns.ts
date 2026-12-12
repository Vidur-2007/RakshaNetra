/** DNS facts over HTTPS from dns.google (docs/SPEC_A_AGENTS.md §4.1 and §4.2). */
import type { IntelDnsResponse, LinkIntel } from '@akshi/contracts';
import { z } from 'zod';
import { fetchJson, type ApiFetch } from './http.js';

export const DNS_TIMEOUT_MS = 3_000;
const MAX_BYTES = 64_000;
const TYPE = { A: 1, MX: 15, TXT: 16, AAAA: 28 } as const;
type RecordType = keyof typeof TYPE;

const AnswerSchema = z.object({
  Status: z.number(),
  Answer: z.array(z.object({ type: z.number(), data: z.string() })).optional(),
});

export interface DnsDeps {
  fetch?: ApiFetch;
  timeoutMs?: number;
}

/** The records of one type; [] when there are none; null when the question got no answer. */
async function records(name: string, type: RecordType, deps: DnsDeps): Promise<string[] | null> {
  try {
    const q = new URLSearchParams({ name, type });
    const raw = await fetchJson(`https://dns.google/resolve?${q.toString()}`, {
      ...(deps.fetch ? { fetch: deps.fetch } : {}),
      timeoutMs: deps.timeoutMs ?? DNS_TIMEOUT_MS,
      maxBytes: MAX_BYTES,
    });
    const { Status, Answer } = AnswerSchema.parse(raw);
    if (Status === 3) return []; // the name does not exist
    if (Status !== 0) return null;
    return (Answer ?? []).filter((a) => a.type === TYPE[type]).map((a) => a.data);
  } catch {
    return null;
  }
}

/** Long TXT records arrive as several quoted strings that belong together. */
const unquote = (data: string) =>
  data.replace(/^"|"$/g, '').replace(/"\s+"/g, '').replace(/\\(.)/g, '$1').trim();

async function txt(name: string, prefix: RegExp, deps: DnsDeps): Promise<string | null> {
  const found = (await records(name, 'TXT', deps))?.map(unquote).find((t) => prefix.test(t));
  return found ?? null;
}

async function hasMx(domain: string, deps: DnsDeps): Promise<boolean | null> {
  const mx = await records(domain, 'MX', deps);
  // "0 ." is the standard way to say "this domain takes no mail" (RFC 7505)
  return mx === null ? null : mx.some((d) => !/^\d+\s+\.$/.test(d.trim()));
}

const dmarc = (domain: string, deps: DnsDeps) => txt(`_dmarc.${domain}`, /^v=DMARC1\b/i, deps);

/** `host` is the exact host of the link; mail records belong to its registrable domain. */
export async function lookupLinkDns(
  host: string,
  domain: string,
  deps: DnsDeps = {},
): Promise<LinkIntel['dns']> {
  const [a, aaaa, mx, policy] = await Promise.all([
    records(host, 'A', deps),
    records(host, 'AAAA', deps),
    hasMx(domain, deps),
    dmarc(domain, deps),
  ]);
  const resolves = a?.length || aaaa?.length ? true : a && aaaa ? false : null;
  return { resolves, mx, dmarc: policy };
}

/** Whether a host has an A or AAAA record; null when neither question got an answer. */
export async function hostResolves(host: string, deps: DnsDeps = {}): Promise<boolean | null> {
  const [a, aaaa] = await Promise.all([records(host, 'A', deps), records(host, 'AAAA', deps)]);
  return a?.length || aaaa?.length ? true : a && aaaa ? false : null;
}

export async function lookupMailDns(domain: string, deps: DnsDeps = {}): Promise<IntelDnsResponse> {
  const [spf, policy, mx] = await Promise.all([
    txt(domain, /^v=spf1(?:\s|$)/i, deps),
    dmarc(domain, deps),
    hasMx(domain, deps),
  ]);
  return { domain, spf, dmarc: policy, mx };
}

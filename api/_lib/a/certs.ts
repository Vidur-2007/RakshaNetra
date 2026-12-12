/**
 * When the domain first got a certificate, from the public certificate logs at crt.sh
 * (docs/SPEC_A_AGENTS.md §4.1). crt.sh is a free service and is often slow or down: the caller
 * treats every failure as "not known".
 */
import { z } from 'zod';
import { fetchJson, type ApiFetch } from './http.js';

export const CERT_TIMEOUT_MS = 4_000;
/** well-known domains have thousands of entries */
const MAX_BYTES = 8 * 1024 * 1024;

const EntriesSchema = z.array(z.object({ not_before: z.string() }));

/** An ISO date (YYYY-MM-DD), or null when no certificate is logged. Throws when crt.sh fails. */
export async function lookupFirstCertificate(
  domain: string,
  deps: { fetch?: ApiFetch; timeoutMs?: number } = {},
): Promise<string | null> {
  const q = new URLSearchParams({ q: domain, output: 'json' });
  const raw = await fetchJson(`https://crt.sh/?${q.toString()}`, {
    ...(deps.fetch ? { fetch: deps.fetch } : {}),
    timeoutMs: deps.timeoutMs ?? CERT_TIMEOUT_MS,
    maxBytes: MAX_BYTES,
  });
  let first = Infinity;
  for (const { not_before } of EntriesSchema.parse(raw)) {
    // crt.sh writes UTC times without saying so
    const t = Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/.test(not_before) ? not_before : `${not_before}Z`);
    if (Number.isFinite(t) && t < first) first = t;
  }
  return Number.isFinite(first) ? new Date(first).toISOString().slice(0, 10) : null;
}

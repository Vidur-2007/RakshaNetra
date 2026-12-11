/**
 * Google Safe Browsing Lookup API, v4 `threatMatches:find` (docs/SPEC_A_AGENTS.md §4.1).
 * https://developers.google.com/safe-browsing/v4/lookup-api (read 11 Dec 2026)
 *
 * Google's terms: non-commercial use; show a warning only while the answer is still valid
 * (`cacheDuration`); word it as a possibility, not a fact; credit Google and say that protection
 * is not perfect. The API key travels in the query string, so never log the request URL.
 */
import { BRAND } from '@akshi/contracts';
import { z } from 'zod';
import { fetchJson, type ApiFetch } from './http.js';

export const SAFE_BROWSING_TIMEOUT_MS = 3_000;
export const SAFE_BROWSING_ADVISORY_URL = 'https://developers.google.com/safe-browsing/v4/advisory';
const ENDPOINT = 'https://safebrowsing.googleapis.com/v4/threatMatches:find';

export const THREAT_TYPES = [
  'MALWARE',
  'SOCIAL_ENGINEERING',
  'UNWANTED_SOFTWARE',
  'POTENTIALLY_HARMFUL_APPLICATION',
] as const;

const ResponseSchema = z.object({
  matches: z
    .array(z.object({ threatType: z.string(), cacheDuration: z.string().optional() }))
    .optional(),
});

export interface SafeBrowsingResult {
  checked: boolean;
  threats: string[];
  /** how long Google lets us show this warning; null without a warning */
  validForSec: number | null;
}

const NOT_CHECKED: SafeBrowsingResult = { checked: false, threats: [], validForSec: null };
/** when a match comes without a usable `cacheDuration` */
const DEFAULT_VALID_SEC = 300;

export async function lookupSafeBrowsing(
  urls: readonly string[],
  deps: { apiKey?: string | undefined; fetch?: ApiFetch; timeoutMs?: number },
): Promise<SafeBrowsingResult> {
  if (!deps.apiKey || !urls.length) return { ...NOT_CHECKED };
  try {
    const raw = await fetchJson(`${ENDPOINT}?key=${encodeURIComponent(deps.apiKey)}`, {
      ...(deps.fetch ? { fetch: deps.fetch } : {}),
      timeoutMs: deps.timeoutMs ?? SAFE_BROWSING_TIMEOUT_MS,
      maxBytes: 64_000,
      init: {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client: { clientId: BRAND.name.toLowerCase(), clientVersion: '1.0' },
          threatInfo: {
            threatTypes: THREAT_TYPES,
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: [...new Set(urls)].map((url) => ({ url })),
          },
        }),
      },
    });
    const matches = ResponseSchema.parse(raw).matches ?? [];
    if (!matches.length) return { checked: true, threats: [], validForSec: null };
    const seconds = matches.map((m) => {
      const s = /^(\d+)(?:\.\d+)?s$/.exec(m.cacheDuration ?? '')?.[1];
      return s === undefined ? DEFAULT_VALID_SEC : Number(s);
    });
    return {
      checked: true,
      threats: [...new Set(matches.map((m) => m.threatType))],
      validForSec: Math.min(...seconds),
    };
  } catch {
    return { ...NOT_CHECKED };
  }
}

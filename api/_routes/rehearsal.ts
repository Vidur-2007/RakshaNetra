// POST /api/rehearsal — docs/SPEC.md §7.3, §8.2; SPEC_B_EXPERIENCE.md §5.2.
// The model plays the scammer of one scenario; masked turns only; Groq → Gemini fallback;
// 30 requests a minute per IP. The web app runs its scripted "Offline practice" on any error.
import { RehearsalRequestSchema } from '@akshi/contracts';
import type { AiProvider } from '../_lib/ai.js';
import { rehearsalProviders } from '../_lib/b/providers.js';
import { MAX_TURN_CHARS, runRehearsal } from '../_lib/b/rehearsal.js';
import { apiError, json, logEvent, readJson } from '../_lib/http.js';
import { limited } from '../_lib/ratelimit.js';

/** Tests only: replace the env-based providers. */
let providerOverride: AiProvider[] | null = null;
export function __setProviders(p: AiProvider[] | null): void {
  providerOverride = p;
}

export async function POST(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('rehearsal', request);
  if (limit) return limit;
  let body: unknown;
  try {
    body = await readJson(request, 48_000);
  } catch (err) {
    return (err as Error).message === 'too_large'
      ? apiError(413, 'bad_request', 'Request too large')
      : apiError(400, 'bad_request', 'Body must be JSON');
  }
  const parsed = RehearsalRequestSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'bad_request', 'Invalid rehearsal request');
  const { turns } = parsed.data;
  if (turns.some((t) => t.text.length > MAX_TURN_CHARS)) {
    return apiError(400, 'bad_request', `Each message must be at most ${MAX_TURN_CHARS} characters`);
  }
  if (turns.length > 0 && turns[turns.length - 1]!.role !== 'user') {
    return apiError(400, 'bad_request', 'The last turn must be the user\'s');
  }

  const providers = providerOverride ?? rehearsalProviders();
  if (!providers.length) return apiError(503, 'upstream_unavailable', 'No AI provider is configured');
  const result = await runRehearsal(parsed.data, providers, {
    log: (f) => logEvent('rehearsal', { provider: f.provider, ms: f.ms, status: f.status }),
  });
  logEvent('rehearsal', { status: result.ok ? 200 : result.status, ms: Date.now() - t0 });
  if (!result.ok) {
    return result.code === 'timeout'
      ? apiError(504, 'timeout', 'The rehearsal took too long')
      : apiError(503, 'upstream_unavailable', 'AI providers are unavailable right now');
  }
  return json(result.body);
}

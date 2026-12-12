/**
 * POST /api/rehearsal. User text is masked before it is stored or sent (the server masks again).
 * Any failure (offline, timeout, bad answer) returns null and the page switches to the scripted
 * fallback, labelled "Offline practice".
 */
import { RehearsalResponseSchema, type RehearsalResponse, type RehearsalSession } from '@akshi/contracts';
import { loadEngine } from '@/lib/engineLoader';

/** The server gives the model 8 s; allow for the network on top. */
export const REHEARSAL_CLIENT_TIMEOUT_MS = 11_000;
export const MAX_MESSAGE_CHARS = 1000;

/** Mask phone numbers, UPI IDs, card and account numbers with the engine's maskPII. */
export async function maskUserText(text: string): Promise<string> {
  const clipped = text.trim().slice(0, MAX_MESSAGE_CHARS);
  try {
    const engine = await loadEngine();
    return engine.maskPII(clipped).masked;
  } catch {
    // without the engine nothing is sent online; mask the obvious by hand for local storage
    return clipped
      .replace(/\b[\w.-]{2,}@[a-z]{2,}\b/gi, '[UPI_ID]')
      .replace(/\d[\d\s-]{8,}\d/g, '[NUMBER]');
  }
}

export async function requestTurn(
  session: RehearsalSession,
  signal?: AbortSignal,
): Promise<RehearsalResponse | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REHEARSAL_CLIENT_TIMEOUT_MS);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await fetch('/api/rehearsal', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenario: session.scenario,
        lang: session.lang,
        // already masked when added; the last 30 turns fit the contract
        turns: session.turns.slice(-30).map(({ role, text }) => ({ role, text })),
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const parsed = RehearsalResponseSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

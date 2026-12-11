/**
 * Passes text and files from one route to another in memory (docs/SPEC.md §7.4). Frozen.
 * The target reads `?h=<id>`; after a page reload the handoff is gone and the target shows its
 * own input. React StrictMode runs effects and initialisers twice in development, so take the
 * handoff once (a ref or a module-level guard) and keep the result in state.
 */
export interface HandoffInput {
  text?: string;
  files?: File[];
  source: 'intake' | 'extension' | 'share' | 'demo';
}

export const HANDOFF_TTL_MS = 10 * 60_000;

const pending = new Map<string, { input: HandoffInput; expiresAt: number }>();

function dropExpired(now: number): void {
  for (const [id, h] of pending) if (h.expiresAt <= now) pending.delete(id);
}

/** Keeps the input for 10 minutes and returns its id. */
export function createHandoff(input: HandoffInput): string {
  const now = Date.now();
  dropExpired(now);
  // randomUUID needs a secure context, which a phone on the LAN dev server does not have
  const id =
    globalThis.crypto?.randomUUID?.() ??
    `h-${now.toString(36)}-${Math.random().toString(36).slice(2)}`;
  pending.set(id, { input, expiresAt: now + HANDOFF_TTL_MS });
  return id;
}

/** Returns the input and removes it; undefined when unknown, taken or expired. */
export function takeHandoff(id: string | null): HandoffInput | undefined {
  dropExpired(Date.now());
  if (!id) return undefined;
  const found = pending.get(id);
  pending.delete(id);
  return found?.input;
}

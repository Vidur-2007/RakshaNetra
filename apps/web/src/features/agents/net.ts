/** Requests to our own API. Each answer is null when offline, refused, too slow or not JSON. */
import { useAppStore } from '@/lib/store';

export async function request(
  path: string,
  init: RequestInit,
  timeoutMs: number,
  outer?: AbortSignal,
): Promise<unknown> {
  if (!useAppStore.getState().online || outer?.aborted) return null;
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  const timer = setTimeout(stop, timeoutMs);
  outer?.addEventListener('abort', stop, { once: true });
  try {
    const res = await fetch(path, { ...init, signal: ctrl.signal });
    return res.ok ? ((await res.json()) as unknown) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', stop);
  }
}

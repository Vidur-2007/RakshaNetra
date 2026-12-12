/** Shared by the link lookups: a JSON request with its own timeout and a size limit. */
import { USER_AGENT } from '../ssrf.js';

/** Requests to the few fixed services below. Tests pass a fake. */
export type ApiFetch = (url: string, init: RequestInit) => Promise<Response>;

export const systemFetch: ApiFetch = (url, init) => fetch(url, init);

export async function fetchJson(
  url: string,
  opts: { fetch?: ApiFetch; timeoutMs: number; maxBytes: number; init?: RequestInit },
): Promise<unknown> {
  const signal = AbortSignal.timeout(opts.timeoutMs);
  const res = await (opts.fetch ?? systemFetch)(url, {
    ...opts.init,
    signal,
    headers: {
      accept: 'application/json',
      'user-agent': USER_AGENT,
      ...(opts.init?.headers as Record<string, string> | undefined),
    },
  });
  // only the status: the URL can hold an API key
  if (!res.ok) throw new Error(`status ${res.status}`);
  if (!res.body) throw new Error('empty answer');
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > opts.maxBytes) {
      await reader.cancel();
      throw new Error('answer too large');
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode()) as unknown;
}

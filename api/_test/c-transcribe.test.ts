/**
 * POST /api/transcribe — SPEC_C_MEDIA.md §4.2. Injected/stubbed fetch throughout, no network.
 */
import { TranscribeResponseSchema } from '@akshi/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TranscribeTimeoutError,
  TranscribeUpstreamError,
  transcribeWithGroq,
} from '../_lib/c/transcribe.js';
import { resetRateLimits } from '../_lib/ratelimit.js';
import { POST as transcribe } from '../_routes/transcribe.js';

const WAV_BYTES = new Uint8Array([0x52, 0x49, 0x46, 0x46]); // "RIFF", enough for these tests

const req = (body: ArrayBuffer, contentType = 'audio/wav') =>
  new Request('http://localhost/api/transcribe', {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.9', 'content-type': contentType },
    body,
  });

function errorCode(body: unknown): string {
  return (body as { error: { code: string } }).error.code;
}

beforeEach(() => resetRateLimits());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('transcribeWithGroq (unit)', () => {
  it('posts multipart form data with the model, response_format and language', async () => {
    const fetchSpy = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ text: 'hello', language: 'en', duration: 1.2 }), { status: 200 }),
    );
    const result = await transcribeWithGroq(WAV_BYTES.buffer, 'audio/wav', {
      apiKey: 'k',
      language: 'en',
      fetchImpl: fetchSpy,
    });
    expect(result).toEqual({ text: 'hello', lang: 'en', durationSec: 1.2, provider: 'groq' });

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe('https://api.groq.com/openai/v1/audio/transcriptions');
    expect(init?.method).toBe('POST');
    const form = init?.body as FormData;
    expect(form.get('model')).toBe('whisper-large-v3-turbo');
    expect(form.get('response_format')).toBe('verbose_json');
    expect(form.get('language')).toBe('en');
    expect(form.get('file')).toBeInstanceOf(Blob);
  });

  it('throws TranscribeUpstreamError with no key', async () => {
    await expect(
      transcribeWithGroq(WAV_BYTES.buffer, 'audio/wav', { apiKey: undefined, fetchImpl: vi.fn() }),
    ).rejects.toThrow(TranscribeUpstreamError);
  });

  it('throws TranscribeUpstreamError on an upstream error status', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => new Response('rate limited', { status: 429 }));
    await expect(
      transcribeWithGroq(WAV_BYTES.buffer, 'audio/wav', { apiKey: 'k', fetchImpl: fetchSpy }),
    ).rejects.toThrow(TranscribeUpstreamError);
  });

  it('throws TranscribeTimeoutError when the request times out', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      throw new DOMException('The operation was aborted.', 'TimeoutError');
    });
    await expect(
      transcribeWithGroq(WAV_BYTES.buffer, 'audio/wav', { apiKey: 'k', fetchImpl: fetchSpy }),
    ).rejects.toThrow(TranscribeTimeoutError);
  });
});

describe('POST /api/transcribe (route)', () => {
  it('rejects an unsupported content type with 400', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchSpy);
    const res = await transcribe(req(WAV_BYTES.buffer, 'application/octet-stream'));
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects a body over the size limit with 413', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchSpy);
    const big = new Uint8Array(4_000_001);
    const res = await transcribe(req(big.buffer));
    expect(res.status).toBe(413);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('returns 503 when no Groq key is configured', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    vi.stubGlobal('fetch', vi.fn<typeof fetch>());
    const res = await transcribe(req(WAV_BYTES.buffer));
    expect(res.status).toBe(503);
    expect(errorCode(await res.json())).toBe('upstream_unavailable');
  });

  it('maps an upstream 429 to 503', async () => {
    vi.stubEnv('GROQ_API_KEY', 'k');
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async () => new Response('rate limited', { status: 429 })),
    );
    const res = await transcribe(req(WAV_BYTES.buffer));
    expect(res.status).toBe(503);
  });

  it('maps a timeout to 504', async () => {
    vi.stubEnv('GROQ_API_KEY', 'k');
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async () => {
        throw new DOMException('The operation was aborted.', 'TimeoutError');
      }),
    );
    const res = await transcribe(req(WAV_BYTES.buffer));
    expect(res.status).toBe(504);
    expect(errorCode(await res.json())).toBe('timeout');
  });

  it('returns a contract-valid TranscribeResponse on success', async () => {
    vi.stubEnv('GROQ_API_KEY', 'k');
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify({ text: 'send the OTP now', language: 'en', duration: 3.4 }), {
            status: 200,
          }),
      ),
    );
    const res = await transcribe(req(WAV_BYTES.buffer));
    expect(res.status).toBe(200);
    const body = TranscribeResponseSchema.parse(await res.json());
    expect(body).toEqual({ text: 'send the OTP now', lang: 'en', durationSec: 3.4, provider: 'groq' });
  });
});

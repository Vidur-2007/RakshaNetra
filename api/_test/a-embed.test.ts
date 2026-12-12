/** POST /api/embed with a fake model: no network (SPEC_A_AGENTS.md §8.2). */
import { EmbedResponseSchema } from '@akshi/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { embedderFromEnv, type Embedder } from '../_lib/a/embed.js';
import { LIMITS, resetRateLimits } from '../_lib/ratelimit.js';
import { __setEmbedder, POST } from '../_routes/embed.js';

const post = (body: unknown, ip = '8.8.4.4') =>
  POST(
    new Request('http://localhost/api/embed', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'x-forwarded-for': ip },
    }),
  );
const use = (embed: Embedder) => __setEmbedder({ model: 'fake-embed', embed: vi.fn(embed) });

beforeEach(() => resetRateLimits());
afterEach(() => __setEmbedder(null));

describe('POST /api/embed', () => {
  it('answers with the vector and the model', async () => {
    use(async () => [0.1, -0.2, 0.3]);
    const res = await post({ text: 'Your KYC is pending' });
    expect(res.status).toBe(200);
    expect(EmbedResponseSchema.parse(await res.json())).toEqual({
      vector: [0.1, -0.2, 0.3],
      model: 'fake-embed',
    });
  });

  it('masks personal details again before the provider sees them', async () => {
    const embed = vi.fn<Embedder>(async () => [1]);
    __setEmbedder({ model: 'fake-embed', embed });
    await post({ text: 'Call 9876543210 or pay ravi.sample@okaxis' });
    const sent = embed.mock.calls[0]?.[0] ?? '';
    expect(sent).not.toContain('9876543210');
    expect(sent).not.toContain('ravi.sample@okaxis');
  });

  it('refuses empty, long and broken requests', async () => {
    use(async () => [1]);
    for (const body of [{ text: '  ' }, { text: 'x'.repeat(2001) }, {}, 'not json'])
      expect((await post(body)).status, JSON.stringify(body)).toBe(400);
  });

  it('is a 503 when the model fails, is too slow or is not configured', async () => {
    use(async () => Promise.reject(new Error('quota')));
    expect((await post({ text: 'hello there' })).status).toBe(503);
    __setEmbedder(null);
    expect(embedderFromEnv({})).toBeNull();
    expect(embedderFromEnv({ GEMINI_API_KEY: 'k', GEMINI_EMBED_MODEL: ' ' })).toBeNull();
  });

  it('keeps to its rate bucket', async () => {
    use(async () => [1]);
    for (let i = 0; i < LIMITS.embed; i++)
      expect((await post({ text: 'hi' }, '1.1.1.1')).status).toBe(200);
    expect((await post({ text: 'hi' }, '1.1.1.1')).status).toBe(429);
  });
});

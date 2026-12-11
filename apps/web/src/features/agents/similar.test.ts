import { loadSimilar, type CampaignSample } from '@akshi/agents';
import { PATTERN_CARDS } from '@akshi/content';
import campaign from '@akshi/content/campaign-samples.json';
import { maskPII } from '@akshi/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '@/lib/store';
import { createToolbox } from './toolbox';

const fetchMock = vi.fn<typeof fetch>();
const KYC =
  'Dear Customer, your bank account will be BLOCKED today due to pending KYC. Call 9876543210 to update.';

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  useAppStore.setState({ online: true, aiOptIn: false, lang: 'en' });
});
afterEach(() => vi.unstubAllGlobals());

describe('similar sample scams', () => {
  it('has a stored vector for every document of the corpus', async () => {
    const { buildCorpus, loadEmbeddings } = await loadSimilar();
    const docs = buildCorpus(campaign.samples as unknown as CampaignSample[], PATTERN_CARDS);
    const embeddings = await loadEmbeddings();
    expect(docs.length).toBeGreaterThan(200);
    expect(docs.length).toBeLessThan(400);
    // run `npx tsx scripts/build-embeddings.ts` when this fails
    expect(docs.filter((d) => !embeddings?.vectors[d.id]).map((d) => d.id)).toEqual([]);
    expect(Object.keys(embeddings?.vectors ?? {})).toHaveLength(docs.length);
  });

  it('searches by words only, without sending anything, while the AI second opinion is off', async () => {
    const found = await createToolbox().similar(KYC);
    expect(found.length).toBeGreaterThan(0);
    expect(found[0]?.title).toMatch(/KYC/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await createToolbox().similar('See you at the temple on Sunday, Amma')).toEqual([]);
  });

  it('sends the masked text for its meaning when the AI second opinion is on', async () => {
    useAppStore.setState({ aiOptIn: true });
    const { loadEmbeddings } = await loadSimilar();
    const { model, dims } = (await loadEmbeddings())!;
    fetchMock.mockImplementation(async () =>
      Response.json({ vector: Array.from({ length: dims }, (_, i) => Math.sin(i)), model }),
    );
    await createToolbox().similar(KYC);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/embed');
    const sent = JSON.parse(String(init?.body)) as { text: string };
    expect(sent.text).toBe(maskPII(KYC).masked);
    expect(sent.text).not.toContain('9876543210');
  });

  it('falls back to words when the vector is of another model, or the request fails', async () => {
    useAppStore.setState({ aiOptIn: true });
    fetchMock.mockImplementation(async () => Response.json({ vector: [1, 2], model: 'other' }));
    expect((await createToolbox().similar(KYC)).length).toBeGreaterThan(0);
    fetchMock.mockImplementation(async () => new Response(null, { status: 503 }));
    expect((await createToolbox().similar(KYC)).length).toBeGreaterThan(0);
  });
});

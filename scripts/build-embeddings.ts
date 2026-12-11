/**
 * Writes packages/agents/data/embeddings.json: one vector per document of the similar-scam search
 * (docs/SPEC_A_AGENTS.md §8.2), as int8 in base64. Needs GEMINI_API_KEY and GEMINI_EMBED_MODEL in
 * .env. The documents are synthetic sample data, so nothing personal is sent.
 *
 *   npx tsx scripts/build-embeddings.ts
 *
 * Run it again when the campaign samples or the pattern cards change; the similar-scam test fails
 * when a document has no vector.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { loadSimilar, type CampaignSample, type Embeddings } from '@akshi/agents';
import { PATTERN_CARDS } from '@akshi/content';
import campaign from '@akshi/content/campaign-samples.json' with { type: 'json' };
import { EMBED_DIMENSIONS, embedderFromEnv } from '../api/_lib/a/embed';

const OUT = 'packages/agents/data/embeddings.json';
/** the free tier allows about 100 requests a minute */
const PAUSE_MS = 700;

if (existsSync('.env')) process.loadEnvFile('.env');
const embedder = embedderFromEnv();
if (!embedder) {
  console.error('GEMINI_API_KEY and GEMINI_EMBED_MODEL are needed. Nothing was written.');
  process.exit(1);
}

const { buildCorpus, encodeVector } = await loadSimilar();
const docs = buildCorpus(campaign.samples as unknown as CampaignSample[], PATTERN_CARDS);
const vectors: Record<string, string> = {};
for (const [i, doc] of docs.entries()) {
  for (let attempt = 1; ; attempt++) {
    try {
      const v = await embedder.embed(doc.text, AbortSignal.timeout(20_000));
      if (v.length !== EMBED_DIMENSIONS) throw new Error(`size ${v.length}`);
      vectors[doc.id] = encodeVector(v);
      break;
    } catch (err) {
      if (attempt >= 4) throw err;
      // only the status: the error can quote the request
      console.warn(`retry ${doc.id} (${(err as Error).name})`);
      await new Promise((r) => setTimeout(r, 15_000 * attempt));
    }
  }
  if (i % 25 === 0) console.log(`${i + 1} of ${docs.length}`);
  await new Promise((r) => setTimeout(r, PAUSE_MS));
}

const out: Embeddings = { model: embedder.model, dims: EMBED_DIMENSIONS, vectors };
writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(`${docs.length} vectors from ${embedder.model} written to ${OUT}`);

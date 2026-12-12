/**
 * Prints how ten sample queries score against the similar-scam corpus, to choose MIN_HYBRID and
 * MIN_BM25 in packages/agents/src/similar/search.ts (docs/SPEC_A_AGENTS.md §8.2). The queries are
 * written for this script and are not in the corpus. Needs GEMINI_API_KEY and GEMINI_EMBED_MODEL
 * for the hybrid column; without them only words are scored.
 *
 *   npx tsx scripts/tune-similar.ts
 */
import { existsSync } from 'node:fs';
import { loadSimilar, type CampaignSample } from '@akshi/agents';
import { PATTERN_CARDS } from '@akshi/content';
import campaign from '@akshi/content/campaign-samples.json' with { type: 'json' };
import { embedderFromEnv } from '../api/_lib/a/embed';

/** [expected kind of scam, or null for an ordinary message, text] */
const QUERIES: [string | null, string][] = [
  [
    'fake_kyc',
    'Dear user your HDFC netbanking will stop tonight, complete PAN KYC on hdfc-pan-verify.top now',
  ],
  [
    'digital_arrest',
    'This is Mumbai cyber crime branch. A parcel with drugs in your name was seized. Stay on video call and do not tell family.',
  ],
  [
    'job_task',
    'Part time work from home, earn 3000 daily by liking YouTube videos. Contact HR on WhatsApp.',
  ],
  [
    'bill_disconnection',
    'प्रिय उपभोक्ता, आपका बिजली कनेक्शन आज रात काट दिया जाएगा। तुरंत इस नंबर पर कॉल करें।',
  ],
  ['lottery_prize', 'మీ నంబర్ KBC లాటరీలో 25 లక్షలు గెలుచుకుంది. ప్రాసెసింగ్ ఫీజు చెల్లించండి.'],
  [
    'upi_collect',
    'I sent you a request of Rs 2000 to receive your refund, enter UPI PIN to accept',
  ],
  [null, 'Hi Amma, I reached the hostel safely. Will call you after dinner.'],
  [
    null,
    'Your order of 2 books has been shipped and will arrive on Monday. Thank you for shopping.',
  ],
  [null, 'মিটিং কাল সকাল দশটায়, অফিসে দেখা হবে।'],
  [null, 'Reminder: team lunch on Friday at 1 pm, please reply if you are coming.'],
];

if (existsSync('.env')) process.loadEnvFile('.env');
const { buildCorpus, createSearch, loadEmbeddings } = await loadSimilar();
const docs = buildCorpus(campaign.samples as unknown as CampaignSample[], PATTERN_CARDS);
const search = createSearch(docs, await loadEmbeddings());
const embedder = embedderFromEnv();

for (const [kind, text] of QUERIES) {
  const vector = embedder ? await embedder.embed(text, AbortSignal.timeout(10_000)) : null;
  const top = search.scores(text, vector).slice(0, 3);
  const words = search.scores(text, null).slice(0, 3);
  const f = (n: number | null) => (n === null ? '  -  ' : n.toFixed(3));
  console.log(`\n${kind ?? 'ordinary'}: ${text.slice(0, 60)}`);
  for (const r of top)
    console.log(
      `  hybrid ${f(r.score)} (bm25 ${f(r.bm25)}, cos ${f(r.cosine)}) ${r.title.slice(0, 70)}`,
    );
  for (const r of words) console.log(`  words  ${f(r.score)} ${r.title.slice(0, 70)}`);
}

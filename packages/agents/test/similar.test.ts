import type { PatternCard } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildCorpus,
  cosine,
  createSearch,
  encodeVector,
  MIN_BM25,
  PER_GROUP,
  type CampaignSample,
  type Embeddings,
} from '../src/similar';
import { decodeVector } from '../src/similar/search';

// Made-up messages in the shape of @akshi/content's campaign samples.
const SAMPLES: CampaignSample[] = [
  [
    'fake_kyc',
    'en',
    'Dear customer your bank account will be blocked today, update KYC at this link',
    'sms',
  ],
  [
    'fake_kyc',
    'en',
    'Dear customer your bank account will be blocked today, update KYC at the link',
    'sms',
  ],
  ['fake_kyc', 'en', 'PAN card not linked. Netbanking stops tonight. Verify now', 'sms'],
  ['fake_kyc', 'en', 'KYC pending: your wallet is suspended, call our helpline', 'sms'],
  ['fake_kyc', 'en', 'Your SIM will be deactivated, send Aadhaar photo for KYC', 'sms'],
  ['fake_kyc', 'en', 'Update KYC or lose your account', 'sms'],
  ['job_task', 'en', 'Part time job: like videos and earn daily income from home', 'whatsapp'],
  ['job_task', 'hi', 'घर बैठे काम करें, रोज़ कमाई, वीडियो लाइक करें', 'whatsapp'],
];
const PATTERNS: PatternCard[] = [
  {
    id: 'pattern-x',
    category: 'fake_kyc',
    title: { en: 'KYC SMS', hi: 'KYC SMS', te: 'KYC SMS', bn: 'KYC SMS' },
    body: { en: 'A text says your account is blocked.', hi: 'हि', te: 'తె', bn: 'বা' },
  },
];

const docs = buildCorpus(SAMPLES, PATTERNS);

describe('corpus', () => {
  it('takes a few different wordings of each kind and language, and every pattern in four languages', () => {
    const kyc = docs.filter((d) => d.id.startsWith('msg-fake_kyc'));
    expect(kyc).toHaveLength(PER_GROUP);
    // the near copy of the first message is left out for something different
    expect(kyc.map((d) => d.text)).not.toContain(SAMPLES[1]![2]);
    expect(docs.filter((d) => d.id.startsWith('pattern-x-'))).toHaveLength(4);
    expect(new Set(docs.map((d) => d.id)).size).toBe(docs.length);
  });

  it('gives the same ids every time, and names the kind of scam', () => {
    expect(buildCorpus(SAMPLES, PATTERNS)).toEqual(docs);
    expect(docs.find((d) => d.id.startsWith('msg-job_task'))?.title).toMatch(
      /^Task or job scam: "/,
    );
    expect(docs.at(-1)?.title).toBe('Scam pattern: KYC SMS');
  });
});

describe('search', () => {
  const words = createSearch(docs, null);

  it('finds the closest sample by its words, and nothing for an ordinary message', () => {
    const [top] = words.search('Your bank account is blocked, update your KYC today', null);
    expect(top?.id).toMatch(/^msg-fake_kyc/);
    expect(top!.score).toBeGreaterThanOrEqual(MIN_BM25);
    expect(words.search('See you at lunch on Friday, bring the cake', null)).toEqual([]);
    expect(words.search('', null)).toEqual([]);
    expect(words.search('1234 5678', null)).toEqual([]);
  });

  it('returns at most three, best first', () => {
    const found = words.search('KYC account blocked bank update link customer', null);
    expect(found.length).toBeLessThanOrEqual(3);
    expect(found.map((f) => f.score)).toEqual([...found.map((f) => f.score)].sort((a, b) => b - a));
  });

  it('adds the meaning when vectors are there: across languages too', () => {
    // a toy space: dimension 0 is "jobs", dimension 1 is "KYC"
    const vectors: Embeddings['vectors'] = {};
    for (const d of docs) vectors[d.id] = encodeVector(d.id.includes('job') ? [1, 0.1] : [0.1, 1]);
    const both = createSearch(docs, { model: 'toy', dims: 2, vectors });
    const hindiJob = both.scores('रोज़ कमाई वाला काम', [1, 0]);
    expect(hindiJob[0]?.id).toMatch(/job_task/);
    expect(hindiJob[0]?.cosine).toBeGreaterThan(0.99);
    // without a query vector the stored ones are not used
    expect(both.scores('KYC', null)[0]?.cosine).toBeNull();
  });

  it('stores vectors as int8 without changing their direction', () => {
    const v = [0.12, -0.5, 0.33, 0.01, -0.07];
    const back = decodeVector(encodeVector(v));
    expect(back).toHaveLength(5);
    expect(Math.max(...back)).toBeLessThanOrEqual(127);
    expect(cosine(v, back)).toBeGreaterThan(0.999);
    expect(cosine([0, 0], [1, 1])).toBe(0);
  });
});

import { CaseFileSchema, type CaseFile } from '@akshi/contracts';
import arrestJson from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { analyze } from '@akshi/engine';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { campaignCaseIds, campaignFinding, campaignMatches } from '../src/campaign';
import { loadAgents, runCase, type EarlierCase, type Toolbox } from '../src/index';

const arrest = CaseFileSchema.parse(arrestJson);
const earlier = (
  id: string,
  verdict: EarlierCase['verdict'],
  entities: Partial<CaseFile['entities']>,
  sample = false,
): EarlierCase => ({
  id,
  verdict,
  sample,
  entities: { phones: [], upiIds: [], domains: [], emails: [], ...entities },
});

describe('same campaign', () => {
  const list = [
    earlier('a', 'suspicious', { phones: ['+919876500021'] }),
    earlier('b', 'scam', { upiIds: ['court.fine.payment@paytm'], phones: ['+919876500021'] }),
    earlier('c', 'no_signs', { phones: ['+919876500021'] }),
    earlier('d', 'scam', { phones: ['+919876500021'] }, true),
    earlier('self', 'scam', { phones: ['+919876500021'] }),
    earlier('e', 'scam', { domains: ['other.example'] }),
  ];

  it('matches scam and suspicious cases that share an entity, strongest first', () => {
    const m = campaignMatches(
      ['+919876500021', 'court.fine.payment@paytm', 'cbi-clearance-portal.example'],
      list,
      'self',
    );
    expect(m).toEqual([
      { id: 'b', verdict: 'scam', shared: ['+919876500021', 'court.fine.payment@paytm'] },
      { id: 'a', verdict: 'suspicious', shared: ['+919876500021'] },
    ]);
  });

  it('writes the linked case ids into the finding and reads them back', () => {
    const f = campaignFinding(campaignMatches(['+919876500021'], list, 'self'), ['ev1']);
    expect(f).toMatchObject({ id: 'intel.same_campaign', level: 'warning', evidenceIds: ['ev1'] });
    expect(f.detail).toBe('Case b shares +919876500021\nCase a shares +919876500021');
    expect(campaignCaseIds({ steps: [{ ...arrest.steps[0]!, findings: [f] }] })).toEqual([
      'b',
      'a',
    ]);
    expect(campaignCaseIds(arrest)).toEqual([]);
    const weak = campaignFinding([{ id: 'a', verdict: 'suspicious', shared: ['x'] }], []);
    expect(weak.level).toBe('notice');
  });
});

describe('the Intel agent links a new case to its campaign', () => {
  let tick = 0;
  const tools = (stored: EarlierCase[]): Toolbox => ({
    analyzeText: ({ text, kind, lang }) =>
      analyze({
        kind,
        text,
        lang,
        options: { cloudAI: false, expandLinks: false, domainAge: false },
      }),
    ocrImage: () => Promise.reject(new Error('none')),
    decodeQr: () => Promise.resolve(null),
    analyzeImage: () => Promise.reject(new Error('none')),
    analyzeVoice: () => Promise.reject(new Error('none')),
    quickImageSignals: () => Promise.resolve([]),
    elaHotspots: () => Promise.resolve([]),
    linkIntel: () => Promise.resolve(null),
    checkPayment: () => Promise.reject(new Error('none')),
    similar: () => Promise.resolve([]),
    summarize: () => Promise.resolve(null),
    earlierCases: vi.fn(() => Promise.resolve(stored)),
    now: () => new Date(Date.UTC(2026, 11, 12) + tick++),
  });
  const TEXT =
    'Your parcel is held by customs. Pay the fine to court.fine.payment@paytm or call 98765 00021 today.';

  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());
  beforeAll(() => loadAgents(), 30_000);

  it('adds intel.same_campaign with the earlier case ids from the toolbox', async () => {
    const t = tools([
      earlier('11111111-aaaa-4bbb-8ccc-000000000001', 'scam', {
        upiIds: ['court.fine.payment@paytm'],
      }),
      earlier('11111111-aaaa-4bbb-8ccc-000000000002', 'suspicious', { phones: ['+919876500021'] }),
      earlier('11111111-aaaa-4bbb-8ccc-000000000003', 'scam', { phones: ['+919999999999'] }),
    ]);
    const c = await runCase({ text: TEXT, files: [], lang: 'en' }, t, () => undefined);
    expect(t.earlierCases).toHaveBeenCalledOnce();
    const intel = c.steps.find((s) => s.agent === 'intel')!;
    expect(intel.findings.map((f) => f.id)).toContain('intel.same_campaign');
    expect(campaignCaseIds(c)).toEqual([
      '11111111-aaaa-4bbb-8ccc-000000000001',
      '11111111-aaaa-4bbb-8ccc-000000000002',
    ]);
    // the scam case also counts as seen before, which is what scores
    expect(intel.findings.map((f) => f.id)).toContain('intel.seen_before');
    expect(intel.riskScore).toBe(20);
  });

  it('finds nothing when no earlier case shares an entity, or the tool fails', async () => {
    const none = await runCase({ text: TEXT, files: [], lang: 'en' }, tools([]), () => undefined);
    expect(campaignCaseIds(none)).toEqual([]);
    const broken = tools([]);
    broken.earlierCases = () => Promise.reject(new Error('no database'));
    const c = await runCase({ text: TEXT, files: [], lang: 'en' }, broken, () => undefined);
    expect(c.steps.find((s) => s.agent === 'intel')?.status).toBe('done');
  });
});

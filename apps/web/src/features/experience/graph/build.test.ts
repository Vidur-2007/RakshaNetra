import digitalArrest from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import kycLink from '@akshi/contracts/fixtures/snow/case-kyc-link.json';
import campaignSamples from '@akshi/content/campaign-samples.json';
import { INDICATORS } from '@akshi/content';
import type { CaseFile } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import {
  applyFilters,
  buildNetwork,
  chooseRenderer,
  extractEntities,
  focusFor,
  NODE_TYPES,
  normalise,
  type CampaignInput,
  type NetworkInput,
} from './build';

const cases = [digitalArrest, kycLink] as unknown as CaseFile[];
const campaign = campaignSamples as unknown as CampaignInput;
const scan = {
  id: 'scan-1',
  label: 'Your KYC is pending',
  entities: {
    upiIds: [{ raw: 'KYC.update.helpdesk@ybl' }],
    phones: [{ raw: '98765 43210', e164: '+919876543210' }],
    urls: [
      { registrableDomain: 'sbi-kyc-update.xyz', host: 'sbi-kyc-update.xyz', isOfficial: false },
      { registrableDomain: 'sbi.co.in', host: 'sbi.co.in', isOfficial: true },
    ],
  },
} as unknown as NetworkInput['scans'][number];

const full = (): NetworkInput => ({ scans: [scan], cases, indicators: INDICATORS, campaign });

describe('entities', () => {
  it('normalises phones, domains and UPI IDs', () => {
    expect(normalise('phone', '+91 98765-43210')).toBe('+919876543210');
    expect(normalise('phone', '12345')).toBe('');
    expect(normalise('domain', 'https://www.Fake-KYC.xyz/verify?x=1')).toBe('fake-kyc.xyz');
    expect(normalise('upi', ' Pay.Me@YBL ')).toBe('pay.me@ybl');
  });

  it('finds them in a message, but not official sites, emails or UPI handles as domains', () => {
    const found = extractEntities(
      'Pay ₹49,000 to court.fine@paytm or call 98765 00021. Verify at https://cbi-clearance.example/verify. Report at cybercrime.gov.in, mail help@gmail.com',
    );
    expect(found).toEqual(
      expect.arrayContaining([
        { type: 'upi', value: 'court.fine@paytm' },
        { type: 'phone', value: '+919876500021' },
        { type: 'domain', value: 'cbi-clearance.example' },
      ]),
    );
    const values = found.map((f) => f.value);
    expect(values).not.toContain('cybercrime.gov.in');
    expect(values).not.toContain('paytm');
    expect(values.some((v) => v.includes('gmail'))).toBe(false);
  });
});

describe('buildNetwork', () => {
  it('builds the sample network from fixtures, indicators and campaign samples', () => {
    const net = buildNetwork(full());
    expect(net.nodes.length).toBeGreaterThan(150);
    expect(net.links.length).toBeGreaterThan(net.nodes.length / 2);
    expect(net.total).toBe(net.nodes.length);
    for (const t of NODE_TYPES) expect(net.nodes.some((n) => n.type === t), t).toBe(true);
    expect(net.nodes.filter((n) => n.type === 'case').map((n) => n.id).sort()).toEqual(
      [`case:${digitalArrest.id}`, `case:${kycLink.id}`].sort(),
    );
    // communities computed, more than one, every node has one
    expect(net.communities).toBeGreaterThan(3);
    expect(net.nodes.every((n) => Number.isInteger(n.community))).toBe(true);
    // PageRank sums to about 1
    const sum = net.nodes.reduce((a, n) => a + n.pagerank, 0);
    expect(sum).toBeGreaterThan(0.98);
    expect(sum).toBeLessThan(1.02);
    expect(Math.max(...net.nodes.map((n) => n.rank))).toBeCloseTo(1);
    // every link joins two nodes that exist
    const ids = new Set(net.nodes.map((n) => n.id));
    expect(net.links.every((l) => ids.has(l.source) && ids.has(l.target))).toBe(true);
  });

  it('marks the user\'s own nodes and joins a scan to the sample indicator it shares', () => {
    const net = buildNetwork(full());
    const upi = net.nodes.find((n) => n.id === 'upi:kyc.update.helpdesk@ybl')!;
    expect(upi).toMatchObject({ mine: true, sample: false, scans: ['scan-1'] });
    expect(upi.campaigns).toContain('kyc-block-wave');
    expect(net.nodes.some((n) => n.label === 'sbi.co.in')).toBe(false);
    expect(net.nodes.find((n) => n.id === `case:${digitalArrest.id}`)).toMatchObject({ sample: true, mine: false });
  });

  it('is the same on every run', () => {
    const a = buildNetwork(full());
    const b = buildNetwork(full());
    expect(a.nodes.map((n) => [n.id, n.community])).toEqual(b.nodes.map((n) => [n.id, n.community]));
  });

  it('keeps the highest-PageRank nodes over the cap, and always the user\'s own', () => {
    const net = buildNetwork(full(), 60);
    expect(net.nodes).toHaveLength(60);
    expect(net.total).toBeGreaterThan(60);
    expect(net.nodes.some((n) => n.id === 'scan:scan-1')).toBe(true);
    expect(net.nodes.filter((n) => n.type === 'case')).toHaveLength(2);
    const ids = new Set(net.nodes.map((n) => n.id));
    expect(net.links.every((l) => ids.has(l.source) && ids.has(l.target))).toBe(true);
  });

  it('works with nothing at all', () => {
    expect(buildNetwork({ scans: [], cases: [], indicators: [] })).toEqual({ nodes: [], links: [], total: 0, communities: 0 });
  });
});

describe('filters, focus and renderer', () => {
  it('filters by type and to my checks only', () => {
    const net = buildNetwork(full());
    const upiAndCampaigns = applyFilters(net, { types: new Set(['upi', 'campaign']), mineOnly: false });
    expect(upiAndCampaigns.nodes.every((n) => n.type === 'upi' || n.type === 'campaign')).toBe(true);
    expect(upiAndCampaigns.links.length).toBeGreaterThan(0);
    const ends = new Set(upiAndCampaigns.nodes.map((n) => n.id));
    expect(upiAndCampaigns.links.every((l) => ends.has(l.source) && ends.has(l.target))).toBe(true);
    const mine = applyFilters(net, { types: new Set(NODE_TYPES), mineOnly: true });
    expect(mine.nodes.map((n) => n.id).sort()).toEqual(
      ['domain:sbi-kyc-update.xyz', 'phone:+919876543210', 'scan:scan-1', 'upi:kyc.update.helpdesk@ybl'].sort(),
    );
  });

  it('?case= focuses the case, its entities and its community', () => {
    const net = buildNetwork(full());
    const f = focusFor(net, digitalArrest.id)!;
    expect(f.center).toBe(`case:${digitalArrest.id}`);
    for (const u of digitalArrest.entities.upiIds) expect(f.ids.has(`upi:${normalise('upi', u)}`)).toBe(true);
    expect(f.ids.size).toBeLessThan(net.nodes.length);
    expect(focusFor(net, 'nope')).toBeNull();
    expect(focusFor(net, null)).toBeNull();
  });

  it('chooses 2D without WebGL or when 3D is not allowed', () => {
    expect(chooseRenderer({ three: true, webgl: true })).toBe('3d');
    expect(chooseRenderer({ three: true, webgl: false })).toBe('2d');
    expect(chooseRenderer({ three: false, webgl: true })).toBe('2d');
  });
});

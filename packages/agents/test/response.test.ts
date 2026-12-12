import { LANGS, type Lang } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import {
  actionOrder,
  buildDrafts,
  fill,
  goldenHour,
  needsResponse,
  type ResponseFacts,
} from '../src/response';

const facts = (over: Partial<ResponseFacts> = {}): ResponseFacts => ({
  lang: 'en',
  verdict: 'scam',
  riskScore: 92.4,
  caseId: 'c0ffee00-1111-4222-8333-444455556666',
  checkedAt: '2026-12-12T08:30:00.000Z',
  findings: [
    'Claims to be from the police',
    'Asks you to send money',
    'Tells you not to talk to anyone',
  ],
  phones: ['+919000012345'],
  upiIds: ['cbi.clearance@okfakebank'],
  domains: ['cbi-clearance-portal.example'],
  emails: [],
  evidence: [{ label: 'message.txt', sha256: 'a'.repeat(64) }],
  moneyLost: null,
  sample: false,
  ...over,
});

const byId = (f: ResponseFacts) => Object.fromEntries(buildDrafts(f).map((d) => [d.id, d]));

describe('response plan', () => {
  it('puts "Call 1930 now" first, then the bank, when money left the account', () => {
    expect(actionOrder(true)).toEqual([
      'call_1930',
      'bank_dispute',
      'complaint_1930',
      'family_warning',
      'chakshu',
    ]);
    const calm = actionOrder(false);
    expect(calm).not.toContain('call_1930');
    expect(calm[0]).toBe('chakshu');
  });

  it('is offered only for scam and suspicious cases', () => {
    expect(needsResponse('scam')).toBe(true);
    expect(needsResponse('suspicious')).toBe(true);
    expect(needsResponse('no_signs')).toBe(false);
  });

  it('counts the golden hour from the time the money left', () => {
    const now = new Date('2026-12-12T10:00:00Z');
    expect(goldenHour('2026-12-12T09:35:30Z', now)).toEqual({
      elapsedMin: 24,
      remainingMin: 36,
      within: true,
    });
    expect(goldenHour('2026-12-12T08:00:00Z', now)).toEqual({
      elapsedMin: 120,
      remainingMin: 0,
      within: false,
    });
    expect(goldenHour('2026-12-12T11:00:00Z', now)).toBeNull();
    expect(goldenHour(null, now)).toBeNull();
    expect(goldenHour('yesterday', now)).toBeNull();
  });
});

describe('drafts', () => {
  it('fills the complaint with the case facts and leaves the rest to the person', () => {
    const d = byId(facts({ moneyLost: { amount: 25000, at: '2026-12-12T09:00:00.000Z' } }));
    const c = d.complaint_1930!;
    expect(c.url).toBe('https://cybercrime.gov.in/');
    expect(c.body).toContain('I lost money');
    expect(c.body).toContain('₹25,000');
    expect(c.body).toContain('12 Dec 2026, 2:30 pm');
    expect(c.body).toContain('cbi.clearance@okfakebank');
    expect(c.body).toContain('+919000012345');
    expect(c.body).toContain('cbi-clearance-portal.example');
    expect(c.body).toContain('- Asks you to send money');
    expect(c.body).toContain(`SHA-256 ${'a'.repeat(16)}`);
    expect(c.body).toContain('risk 92 of 100');
    expect(c.body).toContain('[12-digit UTR from your bank app]');
    expect(c.body).not.toMatch(/\{\w+\}/);
    expect(c.checklist.map((i) => [i.id, i.done])).toEqual([
      ['when', true],
      ['amount', true],
      ['utr', false],
      ['contacts', true],
      ['links', true],
      ['evidence', true],
      ['account', false],
      ['id', false],
    ]);
  });

  it('reports an attempt without money questions', () => {
    const c = byId(facts()).complaint_1930!;
    expect(c.body).toContain('I have not lost money');
    expect(c.body).not.toContain('UTR');
    expect(c.checklist.map((i) => i.id)).toEqual(['when', 'contacts', 'links', 'evidence', 'id']);
  });

  it('leaves a slot where a fact is missing', () => {
    const d = byId(
      facts({
        phones: [],
        upiIds: [],
        domains: [],
        findings: [],
        moneyLost: { amount: null, at: null },
      }),
    );
    expect(d.bank_dispute!.body).toContain('On [date and time], [amount] left my account');
    expect(d.bank_dispute!.body).toContain('Sent to: [UPI ID or account it went to]');
    expect(d.family_warning!.body).toContain('from [their number or UPI ID]');
    expect(d.chakshu!.body).toContain('[what they said or asked for]');
  });

  it('labels sample cases', () => {
    for (const d of buildDrafts(facts({ sample: true })))
      expect(d.body, d.id).toContain('Sample data');
  });

  it('shortens long lists', () => {
    const phones = Array.from({ length: 8 }, (_, i) => `+91900001234${i}`);
    expect(byId(facts({ phones })).complaint_1930!.body).toContain('+ 3 more');
  });

  it.each(LANGS as readonly Lang[])('fills every slot in %s', (lang) => {
    const drafts = buildDrafts(
      facts({ lang, moneyLost: { amount: 1250.5, at: '2026-12-12T09:00:00Z' } }),
    );
    expect(drafts.map((d) => d.id)).toEqual([
      'complaint_1930',
      'chakshu',
      'bank_dispute',
      'family_warning',
    ]);
    for (const d of drafts) {
      expect(d.body, `${lang} ${d.id}`).not.toMatch(/\{\w+\}/);
      expect(d.title.length).toBeGreaterThan(5);
      if (d.id === 'complaint_1930' || d.id === 'bank_dispute')
        expect(d.body).toContain('₹1,250.5');
    }
  });

  it('never calls anything safe, fake or real', () => {
    for (const lang of LANGS as readonly Lang[])
      for (const d of buildDrafts(facts({ lang, moneyLost: { amount: 1, at: null } })))
        expect(d.body).not.toMatch(/\b(?:safe|fake|real|genuine)\b/i);
  });

  it('fill keeps unknown slots', () => {
    expect(fill('{a} and {b}', { a: 'x' })).toBe('x and {b}');
  });
});

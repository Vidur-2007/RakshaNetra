/** Scam patterns without an engine signal. Every message below is made up. */
import { analyze } from '@akshi/engine';
import { describe, expect, it } from 'vitest';
import { findPatterns, patternFindings, patternFloor, type PatternId } from '../src/patterns';
import { triageRow } from '../src/sms';

const OFF = { expandLinks: false, domainAge: false, layers: { indicators: false } } as const;
const idsOf = (text: string) => findPatterns(text).map((h) => h.id);

const FOUND: [PatternId, string][] = [
  ['scam.money_mule', 'Earn ₹20,000 a month! Rent your bank account to us and we pay commission.'],
  [
    'scam.money_mule',
    'Part-time work: receive payments in your account and forward the money to our partners. Keep 10% for yourself.',
  ],
  ['scam.money_mule', 'अपना बैंक खाता किराए पर दें, हर महीने 15000 कमाएं'],
  ['scam.money_mule', 'Apna account kiraye par do, har mahine 10000 milenge'],
  ['scam.money_mule', 'మీ బ్యాంక్ ఖాతా అద్దెకు ఇవ్వండి, నెలకు ₹15,000'],
  ['scam.money_mule', 'আপনার অ্যাকাউন্ট ভাড়া দিন, মাসে ১৫০০০ টাকা'],
  [
    'scam.family_new_number',
    'Hi Mum, this is my new number, my phone broke. Can you send ₹8,000 for rent today? Urgent',
  ],
  ['scam.family_new_number', 'मम्मी, यह मेरा नया नंबर है, फोन खराब हो गया। जल्दी 5000 पैसे भेज दो'],
  ['scam.family_new_number', 'అమ్మా, ఇది నా కొత్త నంబర్. అర్జెంట్‌గా డబ్బు పంపు'],
  ['scam.family_new_number', 'মা, এটা আমার নতুন নম্বর। জরুরি টাকা পাঠাও'],
  [
    'scam.sextortion',
    'I have recorded your video call. Pay ₹50,000 or I will send it to all your contacts.',
  ],
  ['scam.sextortion', 'आपका अश्लील वीडियो हमारे पास है, 20000 दो वरना सबको भेज देंगे'],
  [
    'scam.loan_harassment',
    'Your loan is overdue. Pay today or we will message all your contacts with your morphed photos.',
  ],
  ['scam.loan_harassment', 'Loan ka paisa aaj jama karo warna sabko call karke badnaam kar denge'],
  ['scam.loan_harassment', 'మీ లోన్ బాకీ కట్టకపోతే మీ కాంటాక్ట్స్ కి పంపుతాం'],
];

const QUIET = [
  'Beware: scammers rent bank accounts and threaten to send morphed photos to your contacts. Report at 1930.',
  'Never rent your bank account to anyone.',
  'अपना खाता किराए पर मत दें',
  'Your loan EMI of ₹4,500 is due on 5 Jan. Pay via the app to avoid late fees.',
  'Upload it to get your loan approved today.',
  'Mum, I reached the hostel. Will call at night.',
  'Our new number for bookings is in the brochure.',
  "Your son's school fees are due. Please transfer by Friday.",
  'Agent commission for March has been credited to your account.',
  'మా కొత్త నంబర్ ఇది, సేవ్ చేసుకోండి',
  '',
];

describe('findPatterns', () => {
  it.each(FOUND)('%s: %s', (id, text) => {
    expect(idsOf(text)).toContain(id);
  });

  it.each(QUIET)('stays quiet: %s', (text) => {
    expect(idsOf(text)).toEqual([]);
  });

  it('a new number from family without a money request is only a notice', () => {
    expect(findPatterns('Hi Mum, this is my new number. Save it.')).toEqual([
      { id: 'scam.family_new_number', withMoney: false },
    ]);
    // a UPI ID or an amount found by the engine counts as a money request
    expect(
      findPatterns('Hi Mum, this is my new number.', { moneyEntity: true })[0]?.withMoney,
    ).toBe(true);
  });

  it('skips messages the engine reads as genuine safety advice', () => {
    expect(findPatterns(FOUND[0]![1], { safetyAdvice: true })).toEqual([]);
  });

  it('calls a loan threat a loan threat, not sextortion', () => {
    expect(idsOf(FOUND[12]![1])).toEqual(['scam.loan_harassment']);
  });
});

describe('findings and floors', () => {
  it('turn hits into findings with levels and advice', async () => {
    const r = await analyze({ kind: 'message', text: FOUND[10]![1], lang: 'en', options: OFF });
    const [f] = patternFindings(r, ['ev1']);
    expect(f).toMatchObject({ id: 'scam.sextortion', level: 'critical', evidenceIds: ['ev1'] });
    expect(f!.detail).toMatch(/1930/);
    for (const g of [f!, ...patternFindings({ ...r, text: FOUND[0]![1] })])
      expect(`${g.title} ${g.detail ?? ''}`).not.toMatch(/\bsafe\b/i);
  });

  it('give the message step a floor; notices give none', () => {
    expect(patternFloor([{ id: 'scam.sextortion', level: 'critical' }])).toBe(70);
    expect(patternFloor([{ id: 'scam.money_mule', level: 'warning' }])).toBe(55);
    expect(patternFloor([{ id: 'scam.family_new_number', level: 'notice' }])).toBeNull();
    expect(patternFloor([{ id: 'india.foreign_number', level: 'warning' }])).toBeNull();
    expect(patternFloor([])).toBeNull();
  });

  it('lift an SMS in the inbox triage the same way', async () => {
    const text = FOUND[13]![1];
    const r = await analyze({ kind: 'message', text, lang: 'en', options: OFF });
    const row = triageRow(0, { address: '+91 98765 00071', body: text, date: 1, type: 1 }, r);
    expect(row.risk).toBeGreaterThanOrEqual(70);
    expect(row.verdict).toBe('scam');
    expect(row.findings.map((f) => f.id)).toContain('scam.loan_harassment');
  });
});

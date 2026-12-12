/** Scam patterns without an engine signal. Every message below is made up. */
import { analyze } from '@akshi/engine';
import { describe, expect, it } from 'vitest';
import { findPatterns, patternFindings, patternFloor, type PatternId } from '../src/patterns';
import { triageRow } from '../src/sms';

const OFF = { expandLinks: false, domainAge: false, layers: { indicators: false } } as const;
const idsOf = (text: string) => findPatterns(text).map((h) => h.id);
const emptyEntities = {
  urls: [],
  upiIds: [],
  phones: [],
  amounts: [],
  emails: [],
  apkMentions: [],
  brands: [],
};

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

describe('crypto payment requests', () => {
  // made-up addresses in the right formats
  const TRON = 'TAb3dEf5gHj7kLm9nPq2rSt4uVw6xYz8aB';
  const ETH = '0x1234567890abcdef1234567890abcdef12345678';
  const BECH = 'bc1qw3e4r5t6y7u8a9s0d2f3g4h5j6k7l8z9x0c';

  it.each([
    `Task 3 unlocked! Pay the registration fee of 100 USDT (TRC20) to ${TRON} to withdraw your profit.`,
    `Pending court fine. Send the amount to this wallet: ${ETH}`,
    `Your parcel is held at customs. Pay the clearance fee to ${BECH} today.`,
    'Guaranteed 30% daily returns. Deposit USDT now and double it in a week.',
    'Invest karo, sirf USDT me pay karna hai',
    'जुर्माना USDT में भरें, नहीं तो केस होगा',
    'లాభం కోసం ఇప్పుడే USDT పంపండి',
    'আজই USDT পাঠান, দ্বিগুণ লাভ',
  ])('finds %s', (text) => {
    expect(idsOf(text)).toContain('scam.crypto_payment');
  });

  it('lists the wallet addresses in the finding, for the police report', async () => {
    const text = `Pay 50 USDT to ${TRON} or ${ETH} to release your salary.`;
    const r = await analyze({ kind: 'message', text, lang: 'en', options: OFF });
    const f = patternFindings(r).find((x) => x.id === 'scam.crypto_payment');
    expect(f?.level).toBe('warning');
    expect(f?.detail).toContain(TRON);
    expect(f?.detail).toContain(ETH);
    expect(`${f!.title} ${f!.detail ?? ''}`).not.toMatch(/\bsafe\b/i);
    expect(patternFloor([f!])).toBe(55);
  });

  it.each([
    'Bitcoin price rose 5% today, says the market report.',
    'Beware: scammers ask you to pay in USDT. Report it at 1930.',
    'Never send crypto to people you met online.',
    'Your order 1234567890123456789012345678 has shipped. Pay on delivery.',
    'Please pay the electricity bill by Friday.',
  ])('stays quiet on %s', (text) => {
    expect(idsOf(text)).not.toContain('scam.crypto_payment');
  });
});

describe('group invites and changed bank details', () => {
  it.each([
    'Earn ₹3,000 daily from home! Join our task group: https://t.me/+AbCdEf123456',
    'VIP stock tips, guaranteed 20% returns. Join chat.whatsapp.com/AbCdEfGhIjKlMn',
    'घर बैठे कमाई करें, ग्रुप जॉइन करें t.me/joinchat/XyZ12345ab',
  ])('finds a group invite in %s', (text) => {
    expect(idsOf(text)).toContain('scam.group_invite');
  });

  it.each([
    'Family group for the wedding: https://chat.whatsapp.com/AbCdEfGhIjKlMn',
    'Follow our channel t.me/indianrailways for updates',
    'Beware of fake trading groups like t.me/+AbCdEf123456, report at 1930',
  ])('stays quiet on %s', (text) => {
    expect(idsOf(text)).not.toContain('scam.group_invite');
  });

  it.each([
    'Dear customer, our bank details have changed. Please pay invoice #4471 to the new account, IFSC ABCD0123456.',
    'Hi, this month please transfer the rent to my new account, old account is frozen.',
    'Sir, account change ho gaya hai, fees naye account me bhejo',
    'इस महीने का किराया नए खाते में भेजें',
  ])('finds a bank change in %s', (text) => {
    expect(idsOf(text)).toContain('scam.bank_details_change');
  });

  it.each([
    'Open a new bank account with us in 10 minutes.',
    'Never pay to a new account without calling us first. Our bank details have not changed.',
  ])('stays quiet on %s', (text) => {
    expect(idsOf(text)).not.toContain('scam.bank_details_change');
  });

  it('both are warnings with a floor of 55', () => {
    expect(patternFloor([{ id: 'scam.group_invite', level: 'warning' }])).toBe(55);
    expect(patternFloor([{ id: 'scam.bank_details_change', level: 'warning' }])).toBe(55);
  });
});

describe('loan apps (feature 20)', () => {
  const hit = (text: string) => findPatterns(text).find((h) => h.id === 'scam.loan_app');

  it.each([
    'Instant loan of ₹50,000, no CIBIL check, no documents! Download now: https://loan.example/app',
    'Loan approved ₹1,00,000. Pay processing fee ₹1,999 to release the amount.',
    'Turant loan milega, install apk from the link',
    'तुरंत लोन पाएं, बिना सिबिल, अभी डाउनलोड करें',
  ])('warns on %s', (text) => {
    expect(hit(text)?.withMoney).toBe(true);
    expect(patternFindings({ text, signals: [], entities: emptyEntities })[0]?.level).toBe(
      'warning',
    );
  });

  it('a plain loan offer with a link is a notice, with no floor', () => {
    const text = 'Pre-approved loan for you. Apply on our app: https://bank.example/loan';
    expect(hit(text)?.withMoney).toBe(false);
    expect(patternFloor([{ id: 'scam.loan_app', level: 'notice' }])).toBeNull();
  });

  it.each([
    'Your loan EMI of ₹4,200 is due on 5 March.',
    'Never download an instant loan app from a link sent by a stranger.',
    'Loan overdue! Pay today or we will send your photos to all your contacts.',
  ])('stays quiet on %s', (text) => {
    expect(hit(text)).toBeUndefined();
  });

  it('the warning has a floor of 45 (suspicious, not scam)', () => {
    expect(patternFloor([{ id: 'scam.loan_app', level: 'warning' }])).toBe(45);
  });
});

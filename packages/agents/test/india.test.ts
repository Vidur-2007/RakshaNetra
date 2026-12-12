import { describe, expect, it } from 'vitest';
import {
  callerFindings,
  classifyNumber,
  headerBrands,
  headerIn,
  numbersIn,
  parseHeader,
  readSender,
  sourceFor,
  type CallerFacts,
} from '../src/india';

const facts = (over: Partial<CallerFacts>): CallerFacts => ({
  text: '',
  signals: [],
  category: null,
  brands: [],
  phones: [],
  ...over,
});
const ids = (f: CallerFacts) => callerFindings(f).map((x) => x.id);

describe('classifyNumber', () => {
  it.each([
    ['1600-123-456', 'service'],
    ['1601 234 567', 'service'],
    ['140 1234 567', 'telemarketing'],
    ['+91 98765 43210', 'mobile'],
    ['098765 43210', 'mobile'],
    ['919876543210', 'mobile'],
    ['1800 123 4567', 'toll_free'],
    ['+971 50 123 4567', 'foreign'],
    ['0044 20 7946 0000', 'foreign'],
    ['022 2345 6789', 'other'],
  ])('%s → %s', (raw, kind) => {
    expect(classifyNumber(raw)?.kind).toBe(kind);
  });

  it('keeps the country code of a foreign number', () => {
    expect(classifyNumber('+971501234567')?.countryCode).toBe('971');
  });

  it('finds numbers in text but not amounts or dates', () => {
    const found = numbersIn('Pay Rs 1,250.00 by 12/12/2026 or call 98765 43210 or 1600-123-456');
    expect(found.map((n) => n.kind)).toEqual(['mobile', 'service']);
  });
});

describe('SMS sender headers', () => {
  it('parses operator, header and suffix', () => {
    expect(parseHeader('VM-SBIBNK-S')).toMatchObject({
      prefix: 'VM',
      header: 'SBIBNK',
      suffix: 'S',
      category: 'service',
    });
    expect(parseHeader('ax-hdfcbk-p')).toMatchObject({ header: 'HDFCBK', category: 'promotional' });
    expect(parseHeader('JD-ABCDEF')).toMatchObject({ header: 'ABCDEF' });
    expect(parseHeader('JD-ABCDEF')?.suffix).toBeUndefined();
    expect(parseHeader('AB-123456')).toBeNull();
    expect(parseHeader('hello world')).toBeNull();
  });

  it('reads the header from the first line or a From: line, not from the body', () => {
    expect(headerIn('VM-SBIBNK-T: Your a/c is debited')?.header).toBe('SBIBNK');
    expect(headerIn('From: AX-ICICIB-S\nYour OTP is…')?.header).toBe('ICICIB');
    expect(headerIn('Hello, forward to VM-SBIBNK-S now')).toBeNull();
  });

  it('names the brand in a header', () => {
    expect(headerBrands({ header: 'SBIBNK' }).map((b) => b.id)).toContain('sbi');
    expect(headerBrands({ header: 'HDFCBK' }).map((b) => b.id)).toContain('hdfc');
    expect(headerBrands({ header: 'ABCDEF' })).toEqual([]);
  });
});

describe('callerFindings', () => {
  it('warns when a bank message comes from an ordinary mobile number', () => {
    const f = facts({
      text: 'SBI: your account is blocked. Call 98765 43210 to update KYC.',
      brands: [{ brand: 'SBI', kind: 'bank' }],
    });
    const out = callerFindings(f, ['e1']);
    expect(out.map((x) => x.id)).toContain('india.bank_from_mobile');
    expect(out[0]).toMatchObject({ level: 'warning', evidenceIds: ['e1'] });
    expect(out[0]!.detail).toContain('98765 43210');
  });

  it('uses the sender the person typed over numbers in the text', () => {
    const f = facts({
      text: 'This is the RBI. Your account will be frozen.',
      sender: '+44 20 7946 0000',
      signals: ['AUTHORITY_CLAIM'],
    });
    expect(ids(f)).toEqual(['india.foreign_number']);
  });

  it('warns about a 140 number asking for an OTP', () => {
    expect(ids(facts({ text: 'Share the OTP you received', sender: '1401234567' }))).toContain(
      'india.telemarketing_otp',
    );
    expect(ids(facts({ text: 'Big sale this weekend', sender: '1401234567' }))).toEqual([]);
  });

  it('gives only information for a 1600-series number', () => {
    const out = callerFindings(
      facts({ text: 'HDFC Bank calling about your card', sender: '1600-123-456' }),
    );
    expect(out.map((x) => [x.id, x.level])).toEqual([['india.service_number', 'info']]);
    expect(out[0]!.detail).toMatch(/never share an OTP or PIN/);
  });

  it('warns about OTP, KYC, blocking or payment under a promotional header', () => {
    expect(
      ids(facts({ text: 'AX-SBIBNK-P: Your KYC is pending, account will be blocked' })),
    ).toContain('india.promo_header_sensitive');
    expect(ids(facts({ text: 'AX-SBIBNK-P: New festive offers on loans' }))).not.toContain(
      'india.promo_header_sensitive',
    );
    expect(ids(facts({ text: 'AX-SBIBNK-T: Your OTP is 123456' }))).not.toContain(
      'india.promo_header_sensitive',
    );
  });

  it('notes a header that names another brand', () => {
    const f = facts({
      text: 'VM-HDFCBK-S: Dear SBI customer, update your details',
      brands: [{ brand: 'SBI', kind: 'bank' }],
    });
    expect(ids(f)).toContain('india.header_brand_mismatch');
    const same = facts({
      text: 'VM-SBIBNK-S: Dear SBI customer',
      brands: [{ brand: 'SBI', kind: 'bank' }],
    });
    expect(ids(same)).not.toContain('india.header_brand_mismatch');
  });

  it('warns about a bank-style SMS from a 10-digit number', () => {
    const f = facts({
      text: 'Your account will be blocked today',
      sender: '9876543210',
      channel: 'sms',
    });
    expect(ids(f)).toContain('india.bank_from_mobile');
  });

  it('says nothing about an ordinary message from a friend', () => {
    expect(ids(facts({ text: 'See you at 7, call me on 98765 43210' }))).toEqual([]);
  });

  it('cites a source for every finding', () => {
    for (const id of [
      'india.bank_from_mobile',
      'india.foreign_number',
      'india.telemarketing_otp',
      'india.service_number',
      'india.promo_header_sensitive',
      'india.header_brand_mismatch',
    ]) {
      expect(sourceFor(id)).toMatch(/^https:\/\//);
    }
  });

  it('reads a From: number from the text', () => {
    expect(readSender({ text: 'From: +91 98765 43210\nhello', phones: [] }).number?.kind).toBe(
      'mobile',
    );
  });
});

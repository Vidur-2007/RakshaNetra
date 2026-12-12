import { describe, expect, it } from 'vitest';
import { lookalikeDomains, LOOKALIKE_KINDS, splitDomain, toAscii } from '../src/index';

describe('lookalikeDomains', () => {
  it('makes at most 60, the same every time, without the original', () => {
    const a = lookalikeDomains('hdfcbank.com');
    expect(a.length).toBeLessThanOrEqual(60);
    expect(a.length).toBeGreaterThan(40);
    expect(lookalikeDomains('hdfcbank.com')).toEqual(a);
    expect(a.map((v) => v.domain)).not.toContain('hdfcbank.com');
    expect(new Set(a.map((v) => v.domain)).size).toBe(a.length);
  });

  it('covers every kind of variation', () => {
    const kinds = new Set(lookalikeDomains('hdfcbank.com').map((v) => v.kind));
    expect([...kinds].sort()).toEqual([...LOOKALIKE_KINDS].sort());
  });

  it('includes the classic tricks', () => {
    const d = lookalikeDomains('paytm.com', 200).map((v) => v.display);
    expect(d).toContain('patm.com'); // omission
    expect(d).toContain('payytm.com'); // repetition
    expect(d).toContain('pyatm.com'); // swap
    expect(d).toContain('paytn.com'); // keyboard
    expect(d).toContain('pay-tm.com'); // hyphen
    expect(d).toContain('paytm.in'); // TLD
    expect(d).toContain('secure-paytm.com'); // affix
    expect(d).toContain('paytm-kyc.com');
    expect(d).toContain('paytrn.com'); // rn for m
  });

  it('turns Cyrillic look-alikes into punycode', () => {
    const cy = lookalikeDomains('sbi.co.in', 200).filter((v) =>
      [...v.display].some((ch) => ch.charCodeAt(0) > 0x7f),
    );
    expect(cy.length).toBeGreaterThan(0);
    for (const v of cy) {
      expect(v.kind).toBe('homoglyph');
      expect(v.domain).toMatch(/^xn--[a-z0-9-]+\.co\.in$/);
    }
  });

  it('keeps multi-part suffixes together', () => {
    expect(splitDomain('sbi.co.in')).toEqual(['sbi', 'co.in']);
    expect(
      lookalikeDomains('sbi.co.in').every((v) =>
        /\.(co\.in|in|com|net|org|online|site)$/.test(v.domain),
      ),
    ).toBe(true);
  });

  it('refuses what is not a registrable domain', () => {
    expect(lookalikeDomains('192.168.1.1')).toEqual([]);
    expect(lookalikeDomains('localhost')).toEqual([]);
    // a host is read as its registrable domain
    expect(lookalikeDomains('www.sbi.co.in')).toEqual(lookalikeDomains('sbi.co.in'));
    expect(toAscii('bad_name.com')).toBeNull();
  });
});

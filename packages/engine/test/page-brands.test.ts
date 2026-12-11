import { BRAND, LANGS } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { actionText, brandsNamed, foreignBrands, inspectUrl } from '../src';
import { loadAllStrings } from '../src/i18n';

const site = (url: string) => inspectUrl(url, { expand: false, domainAge: false });
const names = (brands: { name: string }[]) => brands.map((b) => b.name);

describe('brand names on a page', () => {
  it('lists each brand once', () => {
    expect(names(brandsNamed('SBI login | State Bank of India'))).toEqual(['SBI']);
    expect(brandsNamed('Weather for today')).toEqual([]);
  });

  it('reports a brand named on a site that is not its own', async () => {
    const title = 'State Bank of India: update your KYC';
    expect(names(foreignBrands(title, await site('https://kyc-portal.example.com/')))).toEqual([
      'SBI',
    ]);
    expect(foreignBrands(title, await site('https://sbi.co.in/'))).toEqual([]);
    expect(foreignBrands(title, await site('https://www.onlinesbi.sbi/'))).toEqual([]);
  });

  it('does not report bank and government sites that name another brand', async () => {
    const title = 'How to block your SBI card';
    expect(foreignBrands(title, await site('https://cybercrime.gov.in/'))).toEqual([]);
    expect(foreignBrands(title, await site('https://www.hdfcbank.com/'))).toEqual([]);
  });

  it('still reports pages hosted by a well-known company', async () => {
    const page = await site('https://sites.google.com/view/kyc');
    expect(names(foreignBrands('SBI KYC update', page))).toEqual(['SBI']);
  });
});

describe('product name in the engine strings', () => {
  it('comes from BRAND in every language', async () => {
    const strings = await loadAllStrings();
    for (const lang of LANGS) {
      expect(actionText('block_sender', lang).body, lang).toContain(BRAND.name);
      expect(actionText('block_sender', lang).body, lang).not.toContain('{{');
      expect(JSON.stringify(strings[lang]), lang).not.toMatch(/Akshi|अक्षि|అక్షి|অক্ষি/i);
    }
  });
});

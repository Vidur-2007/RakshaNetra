/**
 * Rebrand guard (SPEC_B_EXPERIENCE.md §2.3): the product name lives only in
 * packages/contracts/src/brand.ts. User-visible text says {{app}} or reads BRAND.
 */
import { BRAND } from '@akshi/contracts/brand';
import { FAQ } from '@akshi/content';
import { describe, expect, it } from 'vitest';
import bn from './bn.json';
import en from './en.json';
import hi from './hi.json';
import te from './te.json';
import indexHtml from '../../index.html?raw';
import expBn from '@/features/experience/locales/bn.json';
import expEn from '@/features/experience/locales/en.json';
import expHi from '@/features/experience/locales/hi.json';
import expTe from '@/features/experience/locales/te.json';

const OLD_NAME = /akshi|अक्षि|అక్షి|অক্ষি/i;

function strings(v: unknown, path = ''): [string, string][] {
  if (typeof v === 'string') return [[path, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
  if (v && typeof v === 'object') {
    return Object.entries(v).flatMap(([k, x]) => strings(x, path ? `${path}.${k}` : k));
  }
  return [];
}

describe('rebrand', () => {
  it.each([
    ['en', en],
    ['hi', hi],
    ['te', te],
    ['bn', bn],
    ['experience/en', expEn],
    ['experience/hi', expHi],
    ['experience/te', expTe],
    ['experience/bn', expBn],
  ])('%s has no old product name in any string', (_lang, json) => {
    const hits = strings(json).filter(([, s]) => OLD_NAME.test(s));
    expect(hits).toEqual([]);
  });

  it('the app name string is the {{app}} variable', () => {
    expect(en.app.name).toBe('{{app}}');
    expect(hi.app.name).toBe('{{app}}');
  });

  it('FAQ text shows the name from BRAND, in every language', () => {
    const text = FAQ.flatMap((f) => [...Object.values(f.q), ...Object.values(f.a), ...f.tags]);
    expect(text.filter((s) => OLD_NAME.test(s) || s.includes('{{app}}'))).toEqual([]);
    expect(text.some((s) => s.includes(BRAND.name))).toBe(true);
  });

  it('index.html names the product only through BRAND tokens', () => {
    const html = indexHtml;
    const visible = html.replace(/<script>[\s\S]*?<\/script>/, ''); // the theme script reads a storage key
    expect(visible).not.toMatch(OLD_NAME);
    expect(html).toContain('<title>__BRAND_TITLE__</title>');
    expect(html).toContain('__BRAND_DESCRIPTION__');
  });
});

import { BRAND } from '@akshi/contracts';
import { beforeAll, describe, expect, it } from 'vitest';
import i18n, { ensureLang, initI18n } from './i18n';
import { UI_LANGS } from './langs';
import { useAppStore } from './store';

const FEATURES = ['agents', 'experience', 'media'];

describe('i18n', () => {
  beforeAll(async () => {
    useAppStore.setState({ lang: 'en' });
    await initI18n();
  });

  it('resolves base strings and feature namespaces', () => {
    expect(i18n.t('nav.case')).toBe('Cases');
    expect(() => i18n.t('x', { ns: 'agents' })).not.toThrow();
  });

  it.each(UI_LANGS)('loads every feature namespace in %s', async (lang) => {
    await ensureLang(lang);
    for (const ns of FEATURES) expect(i18n.hasResourceBundle(lang, ns), ns).toBe(true);
    expect(i18n.getFixedT(lang)('nav.case')).not.toBe('nav.case');
  });

  it('fills {{app}} with the product name', () => {
    i18n.addResource('en', 'translation', 'testOnly.app', 'Ask {{app}}');
    expect(i18n.t('testOnly.app')).toBe(`Ask ${BRAND.name}`);
  });
});

/**
 * i18next setup (SPEC.md §8). English is bundled as the fallback for any missing
 * string. Hindi, Telugu and Bengali are separate chunks: the user's language loads
 * before first render, the rest prefetch when the browser is idle so switching
 * language keeps working offline for the session (the PWA precaches them in P4).
 *
 * Each feature folder's locales/ is a namespace named after the folder (docs/SPEC.md §6.4):
 * useTranslation('agents'). `{{app}}` in any string is the product name.
 */
import { BRAND } from '@akshi/contracts/brand';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import type { Lang } from './engine';
import { useAppStore } from './store';

type Bundle = Record<string, unknown>;

const LOADERS: Record<Exclude<Lang, 'en'>, () => Promise<{ default: Bundle }>> = {
  hi: () => import('@/locales/hi.json'),
  te: () => import('@/locales/te.json'),
  bn: () => import('@/locales/bn.json'),
};

const FEATURE_EN = import.meta.glob<Bundle>('../features/*/locales/en.json', {
  eager: true,
  import: 'default',
});
const FEATURE_LOADERS = import.meta.glob<Bundle>('../features/*/locales/{hi,te,bn}.json', {
  import: 'default',
});

/** '../features/agents/locales/hi.json' → ['agents', 'hi'] */
function featureFile(path: string): [ns: string, lang: string] {
  const parts = path.split('/');
  return [parts.at(-3) ?? '', (parts.at(-1) ?? '').replace('.json', '')];
}

const enFeatures: Record<string, Bundle> = Object.fromEntries(
  Object.entries(FEATURE_EN).map(([path, bundle]) => [featureFile(path)[0], bundle]),
);

function loadFeatures(lang: Lang): Promise<[ns: string, bundle: Bundle][]> {
  return Promise.all(
    Object.entries(FEATURE_LOADERS)
      .map(([path, load]) => ({ file: featureFile(path), load }))
      .filter(({ file }) => file[1] === lang)
      .map(async ({ file, load }): Promise<[string, Bundle]> => [file[0], await load()]),
  );
}

/** Short labels for the language switcher (§4). */
export const LANG_SHORT: Record<Lang, string> = { en: 'EN', hi: 'हि', te: 'తె', bn: 'বা' };

export function applyDocumentLang(lang: Lang): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
}

/** Makes sure a language's strings are loaded. Never throws: English covers a failure. */
export async function ensureLang(lang: Lang): Promise<void> {
  if (lang === 'en' || i18n.hasResourceBundle(lang, 'translation')) return;
  try {
    // all or nothing: 'translation' marks the language as loaded, so a partial load would stick
    const [base, features] = await Promise.all([LOADERS[lang](), loadFeatures(lang)]);
    for (const [ns, bundle] of features) i18n.addResourceBundle(lang, ns, bundle, true, true);
    i18n.addResourceBundle(lang, 'translation', base.default, true, true);
  } catch {
    /* offline before this chunk was ever fetched: English fallback */
  }
}

export function loadAllLanguages(): Promise<void> {
  return Promise.all((Object.keys(LOADERS) as Lang[]).map(ensureLang)).then(() => undefined);
}

async function switchTo(lang: Lang): Promise<void> {
  await ensureLang(lang);
  await i18n.changeLanguage(lang);
  applyDocumentLang(lang);
}

let ready: Promise<typeof i18n> | null = null;

/** Initialises i18next and resolves once the stored language is ready to render. */
export function initI18n(): Promise<typeof i18n> {
  if (ready) return ready;
  const lang = useAppStore.getState().lang;
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en, ...enFeatures } },
    ns: ['translation', ...Object.keys(enFeatures)],
    defaultNS: 'translation',
    lng: lang,
    fallbackLng: 'en',
    supportedLngs: ['en', 'hi', 'te', 'bn'],
    interpolation: {
      escapeValue: false, // React escapes already
      defaultVariables: { app: BRAND.name },
    },
    returnNull: false,
    initAsync: false,
  });
  applyDocumentLang(lang);
  useAppStore.subscribe((s, prev) => {
    if (s.lang !== prev.lang) void switchTo(s.lang);
  });
  ready = switchTo(lang).then(() => {
    const idle =
      typeof window !== 'undefined' && 'requestIdleCallback' in window
        ? (cb: () => void) => window.requestIdleCallback(cb, { timeout: 5000 })
        : (cb: () => void) => setTimeout(cb, 2000);
    idle(() => void loadAllLanguages());
    return i18n;
  });
  return ready;
}

export default i18n;

/**
 * The product name lives here and nowhere else (docs/SPEC.md §1.2). UI strings use `{{app}}`.
 * Imported by vite.config.ts through a relative path, so keep this file free of imports.
 */
export const BRAND = {
  name: 'RakshaNetra',
  shortName: 'RakshaNetra',
  tagline: 'Check it before it costs you.',
  /** decorative only; native readers to confirm */
  nativeNames: { hi: 'रक्षानेत्र', te: 'రక్షానేత్ర', bn: 'রক্ষানেত্র' },
} as const;

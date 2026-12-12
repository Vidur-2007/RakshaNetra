import { BRAND } from '@akshi/contracts/brand';

/** A locale string as the user sees it: i18n fills {{app}} with BRAND.name (lib/i18n.ts). */
export const withApp = (s: string): string => s.replaceAll('{{app}}', BRAND.name);

export { BRAND };

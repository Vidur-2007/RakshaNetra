/**
 * Brand names on a web page (docs/SPEC_A_AGENTS.md §4.1), for the link check in api/_lib/a.
 * A news site may name a bank in its title, so this is a warning sign, not proof.
 */
import { normalizeText, type UrlFinding } from '@akshi/contracts';
import { parse } from 'tldts-icann';
import { isOfficialFor, officialOwner } from '../links/inspect';
import type { Brand } from '../links/registry';
import { findBrandClaims } from './brands';

/** Every known brand the text names, once each, in order of appearance. */
export function brandsNamed(text: string): Brand[] {
  return [...new Set(findBrandClaims(normalizeText(text)).map((h) => h.brand))];
}

/**
 * Brands the page title names although the site is not theirs. Bank and government sites name
 * each other all the time, so their own domains never count as a mismatch. Other well-known
 * owners do: anyone can publish a page on a site builder or a form service.
 */
export function foreignBrands(
  title: string,
  site: Pick<UrlFinding, 'registrableDomain' | 'tld'>,
): Brand[] {
  const owner = officialOwner(site.registrableDomain, site.tld);
  const kind = owner === null || typeof owner === 'string' ? owner : owner.kind;
  if (kind === 'bank' || kind === 'govt') return [];
  return brandsNamed(title).filter((b) => !isOfficialFor(b, site.registrableDomain, site.tld));
}

/** The site a host name belongs to; null for an IP address or a bare name. */
export function siteOf(
  host: string,
): (Pick<UrlFinding, 'registrableDomain' | 'tld'> & { isPublic: boolean }) | null {
  const { domain, publicSuffix, isIp, isIcann } = parse(host);
  return isIp || !domain || !publicSuffix
    ? null
    : { registrableDomain: domain, tld: publicSuffix, isPublic: isIcann === true };
}

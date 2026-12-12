/**
 * What is known about a link (docs/SPEC_A_AGENTS.md §4.1). Seven lookups, each with its own
 * timeout; one that fails only leaves its own field empty. The score is fixed arithmetic on top of
 * the engine's local link check, and every step up has a finding that says why.
 *
 * Everything read from the page or the services is untrusted: findings never quote the page.
 */
import {
  LinkIntelSchema,
  type Finding,
  type LinkIntel,
  type RedirectChain,
  type UrlFinding,
} from '@akshi/contracts';
import { foreignBrands, inspectUrl, signalText } from '@akshi/engine';
import { isIP } from 'node:net';
import { lookupDomainAge, registrableDomain, type RdapFetch } from '../rdap.js';
import {
  checkTarget,
  expandUrl,
  isPrivateAddress,
  SsrfError,
  type HopFetch,
  type LookupFn,
} from '../ssrf.js';
import { CERT_TIMEOUT_MS, lookupFirstCertificate } from './certs.js';
import { DNS_TIMEOUT_MS, lookupLinkDns } from './dns.js';
import type { ApiFetch } from './http.js';
import { lookupPage, PAGE_TIMEOUT_MS, type PageFetch, type PageScan } from './page.js';
import { TRICK_TEXT } from './tricks.js';
import { lookupSafeBrowsing, SAFE_BROWSING_TIMEOUT_MS } from './safe-browsing.js';

/**
 * §4.1 allows 8 seconds, but the link agent waits only 6 (§3.3) and would then lose every answer.
 * Finishing in 5 leaves a second for the network and a cold start, and keeps what did arrive.
 */
export const INTEL_BUDGET_MS = 5_000;
export const EXPAND_BUDGET_MS = 2_500;
const AGE_TIMEOUT_MS = 4_500;
const MAX_AGE_SEC = 900;

const YOUNG_DAYS = 30;
const YOUNG_WITH_PASSWORD_DAYS = 90;
const NEW_CERTIFICATE_DAYS = 30;
const SAFE_BROWSING_RISK = 95;
const DAY_MS = 86_400_000;

export interface IntelDeps {
  /** dns.google, crt.sh and Safe Browsing */
  api?: ApiFetch;
  rdap?: RdapFetch;
  hop?: HopFetch;
  page?: PageFetch;
  lookup?: LookupFn;
  safeBrowsingKey?: string | undefined;
  now?: () => number;
  budgetMs?: number;
}

export interface IntelResult {
  intel: LinkIntel;
  /** how long the answer may be cached (shorter while a Google warning is shown) */
  maxAgeSec: number;
  /** milliseconds per lookup; -1 when it gave nothing */
  timings: Record<string, number>;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Null when the promise fails or takes longer than `ms`. */
function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), Math.max(0, ms));
    const done = (value: T | null) => {
      clearTimeout(timer);
      resolve(value);
    };
    work.then(done, () => done(null));
  });
}

const localCheck = (url: string) => inspectUrl(url, { expand: false, domainAge: false });

function tryTarget(url: string | undefined): URL | null {
  try {
    return url === undefined ? null : checkTarget(url);
  } catch {
    return null;
  }
}

/** The public registrable domain, or null for IP addresses and names outside the public DNS. */
function domainOf(finding: UrlFinding): string | null {
  try {
    return registrableDomain(finding.registrableDomain);
  } catch {
    return null;
  }
}

/** Where the link ends. A redirect to anything but a public web address gives `finalUrl: null`. */
function destination(start: URL, chain: RedirectChain | null) {
  const blocked = chain?.error === 'blocked_private_address';
  const answered = chain !== null && chain.hops.length > 0;
  const end = blocked || !answered ? null : tryTarget(chain.finalUrl);
  return {
    finalUrl: end?.href ?? null,
    target: end ?? tryTarget(chain?.hops.at(-1)?.url) ?? start,
    hops: chain?.hops.filter((h) => h.status >= 300 && h.status < 400).length ?? 0,
  };
}

export interface Facts {
  /** the local check of the address as given, and of where it leads */
  given: UrlFinding;
  end: UrlFinding;
  domain: string;
  ageDays: number | null;
  threats: readonly string[];
  certFirstSeen: string | null;
  /** the page as read; `tricks` become findings and never reach the response's `page` */
  page: LinkIntel['page'] | PageScan;
  now: number;
}

/** §4.1 "Risk": one finding for every step up. */
export function scoreLink(f: Facts): Pick<LinkIntel, 'findings' | 'riskScore'> {
  const findings: Finding[] = [];
  const add = (id: string, level: Finding['level'], title: string, detail: string) =>
    findings.push({ id, level, title, detail, evidenceIds: [] });

  let risk = f.given.risk;
  if (f.end.risk > risk) {
    risk = f.end.risk;
    const signs = f.end.flags.map((id) => signalText(id, 'en').label).join(', ');
    add(
      'link.risky_destination',
      'warning',
      'The link opens a different website with warning signs',
      `It leads to ${f.domain}. ${signs}.`,
    );
  }
  if (f.ageDays !== null && f.ageDays < YOUNG_DAYS) {
    risk += 20;
    add(
      'link.young_domain',
      'critical',
      f.ageDays === 0
        ? 'This website was registered today'
        : `This website was registered ${plural(f.ageDays, 'day')} ago`,
      `${f.domain} is very new. Scam sites are often only days old.`,
    );
  }
  const certAge =
    f.certFirstSeen === null
      ? null
      : Math.max(0, Math.floor((f.now - Date.parse(f.certFirstSeen)) / DAY_MS));
  if (certAge !== null && certAge < NEW_CERTIFICATE_DAYS) {
    risk += 10;
    add(
      'link.new_certificate',
      'notice',
      certAge === 0
        ? "The site's first certificate is from today"
        : `The site's first certificate is ${plural(certAge, 'day')} old`,
      'New sites get their first security certificate when they go online.',
    );
  }

  const asksPassword = f.page?.hasPasswordForm === true;
  const newWithPassword =
    asksPassword && f.ageDays !== null && f.ageDays < YOUNG_WITH_PASSWORD_DAYS;
  const named = f.page?.title ? foreignBrands(f.page.title, f.end)[0] : undefined;
  // one step for either reason, or both (§4.1)
  if (newWithPassword || named) risk += 20;
  if (newWithPassword) {
    add(
      'link.password_form',
      'warning',
      'The page asks for a password',
      'A login form on a website this new is a common phishing trick.',
    );
  }
  if (named) {
    add(
      'link.brand_mismatch',
      // news sites and blogs name banks too; a login page is another matter
      asksPassword ? 'warning' : 'notice',
      `The page title names ${named.name}, but the address is not on our list of official ${named.name} sites`,
      asksPassword
        ? 'It also asks for a password. Open the official app or type the official address yourself.'
        : 'Articles and blogs also name brands. Check the address before you type anything.',
    );
  }

  const tricks = f.page && 'tricks' in f.page ? f.page.tricks : [];
  for (const t of tricks) {
    const x = TRICK_TEXT[t];
    risk += x.risk;
    add(`link.page_${t}`, x.level, x.title, x.detail);
  }

  const borrowed = f.page && 'borrowed' in f.page ? f.page.borrowed : [];
  if (borrowed.length) {
    const who = borrowed.join(', ');
    const withPassword = !!f.page?.hasPasswordForm;
    risk += withPassword ? 25 : 10;
    add(
      'link.page_borrowed_logo',
      withPassword ? 'warning' : 'notice',
      `Shows ${who} logos or images loaded from ${who}'s own website`,
      withPassword
        ? `This is not ${who}'s website, yet it loads their logo and asks for a password. Copied (cloned) login pages do this. Do not sign in here.`
        : `This is not ${who}'s website. Copied (cloned) pages often keep loading the real logo. Check the address before you type anything.`,
    );
  }

  if (f.threats.length) {
    risk = Math.max(risk, SAFE_BROWSING_RISK);
    const kinds = f.threats.map((t) => THREAT_TEXT[t] ?? 'harmful content').join(', ');
    findings.unshift({
      id: 'link.safe_browsing',
      level: 'critical',
      title: 'Google Safe Browsing warns that this link may be dangerous',
      detail: `Suspected: ${kinds}. Advisory provided by Google. Its protection is not perfect.`,
      evidenceIds: [],
    });
  }
  return { findings, riskScore: Math.min(100, Math.round(risk)) };
}

const THREAT_TEXT: Record<string, string> = {
  MALWARE: 'malware',
  SOCIAL_ENGINEERING: 'phishing or another trick',
  UNWANTED_SOFTWARE: 'unwanted software',
  POTENTIALLY_HARMFUL_APPLICATION: 'a harmful app',
};

/** Throws SsrfError when the address itself is not allowed. */
export async function lookupLink(raw: string, deps: IntelDeps = {}): Promise<IntelResult> {
  const now = deps.now ?? Date.now;
  const started = performance.now();
  const budget = deps.budgetMs ?? INTEL_BUDGET_MS;
  const left = () => budget - (performance.now() - started);
  const timings: Record<string, number> = {};
  const timed = async <T>(name: string, ms: number, work: Promise<T>): Promise<T | null> => {
    const t = performance.now();
    const value = await within(work, Math.min(ms, left()));
    timings[name] = value === null ? -1 : Math.round(performance.now() - t);
    return value;
  };
  const apiDeps = deps.api ? { fetch: deps.api } : {};
  const lookupDep = deps.lookup ? { lookup: deps.lookup } : {};

  const start = checkTarget(raw);
  const literal = start.hostname.replace(/^\[|\]$/g, '');
  if (isIP(literal) && isPrivateAddress(literal)) throw new SsrfError('private_address');
  const given = await localCheck(start.href);

  const ageOf = (d: string) =>
    timed(
      'age',
      AGE_TIMEOUT_MS,
      lookupDomainAge(d, { now, ...(deps.rdap ? { fetch: deps.rdap } : {}) }),
    );
  const certificateOf = (d: string) =>
    timed('certificate', CERT_TIMEOUT_MS, lookupFirstCertificate(d, apiDeps));

  // These two are slow and most links don't change domain, so they start before the redirects
  // are known. For a short link they would be wasted.
  const givenDomain = domainOf(given);
  const early =
    givenDomain && !given.isShortener
      ? { domain: givenDomain, age: ageOf(givenDomain), certificate: certificateOf(givenDomain) }
      : null;

  const chain = await timed(
    'redirects',
    EXPAND_BUDGET_MS,
    expandUrl(start.href, { ...lookupDep, ...(deps.hop ? { fetch: deps.hop } : {}) }),
  );
  if (chain?.error === 'blocked_private_address' && chain.hops.length === 0)
    throw new SsrfError('private_address');

  const { finalUrl, target, hops } = destination(start, chain);
  const end = target.href === start.href ? given : await localCheck(target.href);
  const domain = domainOf(end);
  const same = early !== null && early.domain === domain;

  const visited = [start.href, ...(chain?.hops.map((h) => h.url) ?? []), target.href];
  const [age, certFirstSeen, safeBrowsing, dns, page] = await Promise.all([
    same ? early.age : domain ? ageOf(domain) : null,
    same ? early.certificate : domain ? certificateOf(domain) : null,
    timed(
      'safeBrowsing',
      SAFE_BROWSING_TIMEOUT_MS,
      lookupSafeBrowsing(visited, { apiKey: deps.safeBrowsingKey, ...apiDeps }),
    ),
    domain ? timed('dns', DNS_TIMEOUT_MS, lookupLinkDns(target.hostname, domain, apiDeps)) : null,
    timed(
      'page',
      PAGE_TIMEOUT_MS,
      lookupPage(target.href, { ...lookupDep, ...(deps.page ? { fetch: deps.page } : {}) }),
    ),
  ]);
  if (safeBrowsing?.checked !== true) timings.safeBrowsing = -1;

  const shownDomain = domain ?? end.registrableDomain;
  const ageDays = age?.ageDays ?? null;
  const threats = safeBrowsing?.threats ?? [];
  const intel: LinkIntel = {
    url: raw,
    finalUrl,
    hops,
    domain: shownDomain,
    ageDays,
    safeBrowsing: { checked: safeBrowsing?.checked ?? false, threats },
    certFirstSeen,
    dns: dns ?? { resolves: null, mx: null, dmarc: null },
    page,
    ...scoreLink({
      given,
      end,
      domain: shownDomain,
      ageDays,
      threats,
      certFirstSeen,
      page,
      now: now(),
    }),
  };
  return {
    intel: LinkIntelSchema.parse(intel),
    maxAgeSec: Math.min(MAX_AGE_SEC, safeBrowsing?.validForSec ?? MAX_AGE_SEC),
    timings,
  };
}

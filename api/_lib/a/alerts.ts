/**
 * Official alerts: RBI's and SEBI's press-release RSS feeds, kept to the items whose titles are
 * about fraud, cautions, unregistered entities or investor awareness. Feed text is untrusted: only
 * the title, date and a link on the regulator's own site are kept, as plain text; nothing in an
 * item is followed. Cached for 30 minutes per function instance.
 */
import { USER_AGENT } from '../ssrf.js';
import { systemFetch, type ApiFetch } from './http.js';

export type AlertSource = 'rbi' | 'sebi';

export interface OfficialAlert {
  source: AlertSource;
  title: string;
  url: string;
  /** ISO date, or null when the feed gave none that parses */
  date: string | null;
}

export interface AlertFeed {
  items: OfficialAlert[];
  /** feeds that could not be read this time */
  failed: AlertSource[];
  fetchedAt: string;
}

export const FEEDS: Readonly<Record<AlertSource, string>> = {
  rbi: 'https://www.rbi.org.in/pressreleases_rss.xml',
  sebi: 'https://www.sebi.gov.in/sebirss.xml',
};

const HOSTS: Readonly<Record<AlertSource, readonly string[]>> = {
  rbi: ['www.rbi.org.in', 'rbi.org.in'],
  sebi: ['www.sebi.gov.in', 'sebi.gov.in'],
};

const MAX_FEED_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 6000;
const TTL_MS = 30 * 60 * 1000;
const MAX_ITEMS = 20;
const MAX_TITLE = 300;

/** Titles about fraud and cautions, as RBI and SEBI word them. */
const ALERT_WORDS =
  /\b(?:fraud\w*|caution\w*|beware|fake|fictitious|impersonat\w*|unauthori[sz]ed|unregistered|not registered|cyber\w*|scam\w*|phishing|ponzi|deep ?fakes?|misleading|alert list|investor awareness|digital lending|loan apps?|mule\w*|forged|spurious|unsolicited|safeguards?)\b/i;

export function isAlertTitle(title: string): boolean {
  return ALERT_WORDS.test(title);
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Text of a tag: CDATA unwrapped, entities decoded, any markup and control characters dropped. */
function field(item: string, tag: string): string {
  const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(item);
  if (!m) return '';
  const raw = m[1]!.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return (
    decode(raw.replace(/<[^>]*>/g, ' '))
      .replace(/<[^>]*>/g, ' ')
      // control characters (a feed has no business sending them)
      .replace(/\p{Cc}+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

export interface RssItem {
  title: string;
  link: string;
  pubDate: string;
}

/** The items of an RSS 2.0 feed, at most 200. Never throws. */
export function parseRss(xml: string): RssItem[] {
  const out: RssItem[] = [];
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    out.push({
      title: field(m[1]!, 'title'),
      link: field(m[1]!, 'link'),
      pubDate: field(m[1]!, 'pubDate'),
    });
    if (out.length === 200) break;
  }
  return out;
}

/**
 * A link on the regulator's own site, as https, or null. Some SEBI items repeat the host
 * ("https://www.sebi.gov.in/https://www.sebi.gov.in/…"), so the last absolute URL is used.
 */
export function cleanLink(link: string, source: AlertSource): string | null {
  const at = Math.max(link.lastIndexOf('https://'), link.lastIndexOf('http://'));
  if (at < 0) return null;
  try {
    const u = new URL(link.slice(at).replace(/\s/g, ''));
    if (!HOSTS[source].includes(u.hostname.toLowerCase())) return null;
    if (u.username || u.password || (u.port && u.port !== '80' && u.port !== '443')) return null;
    u.protocol = 'https:';
    u.port = '';
    return u.href;
  } catch {
    return null;
  }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * RFC 822 dates, RBI's "Mon, 23 Nov 2026 18:10:00" (no zone: India time) and SEBI's
 * "11 Dec, 2026 +0530" (no time).
 */
export function isoDate(s: string): string | null {
  const m =
    /^(?:[A-Za-z]{3},\s*)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*,?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*(GMT|UTC|Z|[+-]\d{4})?\s*$/.exec(
      s.trim(),
    );
  if (!m) return null;
  const month = MONTHS.indexOf(m[2]!.toLowerCase());
  if (month < 0) return null;
  const zone =
    !m[7] || m[7] === 'GMT' || m[7] === 'UTC' || m[7] === 'Z' ? (m[7] ? '+0000' : '+0530') : m[7];
  const offset =
    (zone[0] === '-' ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(3)));
  const t =
    Date.UTC(
      Number(m[3]),
      month,
      Number(m[1]),
      Number(m[4] ?? 0),
      Number(m[5] ?? 0),
      Number(m[6] ?? 0),
    ) -
    offset * 60_000;
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** The alert items of one feed, newest first. */
export function pickAlerts(xml: string, source: AlertSource): OfficialAlert[] {
  const out: OfficialAlert[] = [];
  for (const it of parseRss(xml)) {
    if (!it.title || !isAlertTitle(it.title)) continue;
    const url = cleanLink(it.link, source);
    if (!url) continue;
    out.push({ source, title: it.title.slice(0, MAX_TITLE), url, date: isoDate(it.pubDate) });
  }
  return out;
}

async function fetchText(source: AlertSource, fetchImpl: ApiFetch): Promise<string> {
  const res = await fetchImpl(FEEDS[source], {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { accept: 'application/rss+xml, application/xml, text/xml', 'user-agent': USER_AGENT },
  });
  if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
  // a redirect must stay on the regulator's own site
  if (res.url && !HOSTS[source].includes(new URL(res.url).hostname.toLowerCase()))
    throw new Error('redirected away');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_FEED_BYTES) {
      await reader.cancel();
      throw new Error('feed too large');
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

let cache: { at: number; feed: AlertFeed } | null = null;

/** Test hook: forget the cached feed. */
export function clearAlertCache(): void {
  cache = null;
}

export async function loadAlerts(
  opts: { fetch?: ApiFetch; now?: number } = {},
): Promise<AlertFeed> {
  const now = opts.now ?? Date.now();
  if (cache && now - cache.at < TTL_MS) return cache.feed;
  const sources = Object.keys(FEEDS) as AlertSource[];
  const results = await Promise.all(
    sources.map(async (s) => {
      try {
        return { s, items: pickAlerts(await fetchText(s, opts.fetch ?? systemFetch), s) };
      } catch {
        return { s, items: null };
      }
    }),
  );
  const items = results
    .flatMap((r) => r.items ?? [])
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, MAX_ITEMS);
  const failed = results.filter((r) => r.items === null).map((r) => r.s);
  const feed: AlertFeed = { items, failed, fetchedAt: new Date(now).toISOString() };
  // a feed that failed is tried again on the next request, not after 30 minutes
  if (!failed.length) cache = { at: now, feed };
  return feed;
}

/** Official alerts feed (feature 16). Every feed below is made up. */
import { afterEach, describe, expect, it } from 'vitest';
import {
  cleanLink,
  clearAlertCache,
  FEEDS,
  isAlertTitle,
  loadAlerts,
  isoDate,
  parseRss,
  pickAlerts,
} from '../_lib/a/alerts.js';
import type { ApiFetch } from '../_lib/a/http.js';

const rss = (items: string) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>${items}</channel></rss>`;
const item = (title: string, link: string, date = 'Thu, 10 Dec 2026 18:30:00 GMT') =>
  `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;

const RBI = rss(
  item(
    'RBI cautions public against fictitious offers of money from abroad',
    'http://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=1',
  ) +
    item(
      'Auction of State Government Securities',
      'http://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=2',
    ) +
    item(
      '<![CDATA[Alert List &amp; unauthorised forex platforms]]>',
      'http://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=3',
      'Fri, 11 Dec 2026 10:00:00 GMT',
    ),
);
const SEBI = rss(
  item(
    'Caution to investors: beware of fraudulent trading apps',
    'https://www.sebi.gov.in/https://www.sebi.gov.in/media/press-releases/dec-2026/x.html',
    'Wed, 09 Dec 2026 10:00:00 GMT',
  ) +
    item(
      'Final Order in respect of a company',
      'https://www.sebi.gov.in/enforcement/orders/y.html',
    ) +
    item('Investor awareness on unregistered advisers', 'https://evil.example/phish'),
);

const fakeFetch =
  (bodies: Partial<Record<string, string | Error>>): ApiFetch =>
  async (url) => {
    const b = bodies[url];
    if (b instanceof Error || b === undefined) throw b ?? new Error('no route');
    return new Response(b, { status: 200 });
  };

afterEach(() => clearAlertCache());

describe('alerts feed', () => {
  it('keeps fraud and caution titles, drops the rest', () => {
    expect(isAlertTitle('RBI cautions public against fictitious offers')).toBe(true);
    expect(isAlertTitle('Money Market Operations as on December 10, 2026')).toBe(false);
    expect(pickAlerts(RBI, 'rbi').map((a) => a.title)).toEqual([
      'RBI cautions public against fictitious offers of money from abroad',
      'Alert List & unauthorised forex platforms',
    ]);
  });

  it("keeps only links on the regulator's own site, as https", () => {
    expect(cleanLink('http://www.rbi.org.in/scripts/a.aspx?prid=1', 'rbi')).toBe(
      'https://www.rbi.org.in/scripts/a.aspx?prid=1',
    );
    expect(cleanLink('https://www.sebi.gov.in/https://www.sebi.gov.in/a.html', 'sebi')).toBe(
      'https://www.sebi.gov.in/a.html',
    );
    expect(cleanLink('https://evil.example/a', 'sebi')).toBeNull();
    expect(cleanLink('https://www.rbi.org.in.evil.example/a', 'rbi')).toBeNull();
    expect(cleanLink('https://user@www.rbi.org.in/a', 'rbi')).toBeNull();
    expect(cleanLink('javascript:alert(1)', 'rbi')).toBeNull();
    expect(pickAlerts(SEBI, 'sebi')).toHaveLength(1);
  });

  it('reads RFC 822, RBI and SEBI dates', () => {
    expect(isoDate('Thu, 10 Dec 2026 18:30:00 GMT')).toBe('2026-12-10T18:30:00.000Z');
    expect(isoDate('Mon, 23 Nov 2026 18:10:00')).toBe('2026-11-23T12:40:00.000Z');
    expect(isoDate('11 Dec, 2026 +0530')).toBe('2026-12-10T18:30:00.000Z');
    expect(isoDate('soon')).toBeNull();
  });

  it('reads titles as plain text: no markup survives', () => {
    const [it0] = parseRss(
      rss(item('Fraud <b>alert</b> &lt;script&gt;x&lt;/script&gt;', 'https://www.rbi.org.in/a')),
    );
    expect(it0?.title).toBe('Fraud alert x');
  });

  it('merges both feeds newest first and reports a feed that failed', async () => {
    const feed = await loadAlerts({
      fetch: fakeFetch({ [FEEDS.rbi]: RBI, [FEEDS.sebi]: new Error('down') }),
      now: Date.parse('2026-12-12T00:00:00Z'),
    });
    expect(feed.failed).toEqual(['sebi']);
    expect(feed.items.map((a) => a.date)).toEqual([
      '2026-12-11T10:00:00.000Z',
      '2026-12-10T18:30:00.000Z',
    ]);
    const both = await loadAlerts({ fetch: fakeFetch({ [FEEDS.rbi]: RBI, [FEEDS.sebi]: SEBI }) });
    expect(both.failed).toEqual([]);
    expect(both.items.map((a) => a.source)).toEqual(['rbi', 'rbi', 'sebi']);
  });

  it('caches a full answer for 30 minutes', async () => {
    let calls = 0;
    const counting: ApiFetch = async (url, init) => {
      calls++;
      return fakeFetch({ [FEEDS.rbi]: RBI, [FEEDS.sebi]: SEBI })(url, init);
    };
    await loadAlerts({ fetch: counting, now: 0 });
    await loadAlerts({ fetch: counting, now: 29 * 60_000 });
    expect(calls).toBe(2);
    await loadAlerts({ fetch: counting, now: 31 * 60_000 });
    expect(calls).toBe(4);
  });

  it('refuses a redirect off the regulator site', async () => {
    const moved: ApiFetch = async () => {
      const r = new Response(RBI, { status: 200 });
      Object.defineProperty(r, 'url', { value: 'https://evil.example/feed.xml' });
      return r;
    };
    expect((await loadAlerts({ fetch: moved })).failed).toEqual(['rbi', 'sebi']);
  });
});

/**
 * Page tricks read from the HTML: no network, fake services (as in a-intel.test.ts).
 * The fixtures are harmless (an echo command), and the trigger words are split so that antivirus
 * scanners do not take this file for the attack it describes.
 */
import { describe, expect, it } from 'vitest';
import type { ApiFetch } from '../_lib/a/http.js';
import { lookupLink, type IntelDeps } from '../_lib/a/intel.js';
import type { PageFetch } from '../_lib/a/page.js';
import { borrowedBrands, pageTricks } from '../_lib/a/tricks.js';
import type { LookupFn } from '../_lib/ssrf.js';

const COPY = 'navigator.clip' + 'board.writeText';
const MARKER = 'harmless-test-marker';
const CLICKFIX =
  '<title>Verify you are human</title>' +
  '<p>To verify you are human: 1. Press Windows + R. 2. Press Ctrl + V. 3. Press Enter.</p>' +
  `<script>${COPY}("cm" + "d /c echo ${MARKER}")</script>`;
const CLICKFIX_NO_SCRIPT =
  '<p>Verify you are human: press Windows + R, then paste and press Enter.</p>';
const ALERT = '<h1>Your computer has been infected!</h1><p>Call Microsoft Support now.</p>';
const NOTIFY =
  '<p>Click Allow to verify you are not a robot</p><script>Notification.request' +
  'Permission()</script>';
const OBFUSCATED = '<script>ev' + 'al(at' + 'ob("eA=="))</script>';
const IFRAME = '<iframe src="https://ads.example/x" width="0" height="0"></iframe>';
const PLAIN =
  '<title>Shop</title><p>Copy your coupon code</p>' +
  `<script>${COPY}(code)</script>` +
  '<iframe src="https://www.youtube.com/embed/x" width="560" height="315"></iframe>';

describe('pageTricks', () => {
  it.each([
    ['clickfix', CLICKFIX],
    ['clickfix', CLICKFIX_NO_SCRIPT],
    ['fake_alert', ALERT],
    ['notification_bait', NOTIFY],
    ['obfuscated_script', OBFUSCATED],
    ['hidden_iframe', IFRAME],
  ])('finds %s', (trick, html) => {
    expect(pageTricks(html)).toContain(trick);
  });

  it('leaves an ordinary page alone (copy buttons and visible videos are fine)', () => {
    expect(pageTricks(PLAIN)).toEqual([]);
    expect(pageTricks('')).toEqual([]);
  });

  it('a captcha page with no Run box and no copied command is not ClickFix', () => {
    expect(pageTricks('<p>Please complete the captcha to continue</p>')).toEqual([]);
  });
});

const ok = (body: unknown) => Promise.resolve(Response.json(body));
async function* bytes(text: string) {
  yield new TextEncoder().encode(text);
}
const page =
  (html: string): PageFetch =>
  async () => ({ status: 200, contentType: 'text/html', body: bytes(html) });
const api: ApiFetch = (url) =>
  new URL(url).hostname === 'crt.sh'
    ? ok([{ not_before: '2019-03-01T00:00:00' }])
    : ok({ Status: 0, Answer: [] });
const publicDns: LookupFn = async () => [{ address: '93.184.216.34', family: 4 }];
const NOW = Date.parse('2026-12-11T12:00:00Z');
const deps = (html: string): IntelDeps => ({
  api,
  rdap: () => ok({ events: [{ eventAction: 'registration', eventDate: '2015-01-01T00:00:00Z' }] }),
  hop: async () => ({ status: 200, location: null }),
  page: page(html),
  lookup: publicDns,
  now: () => NOW,
});

describe('in the link check', () => {
  it('a ClickFix page becomes a critical finding and raises the risk', async () => {
    const plain = await lookupLink('https://old-shop.example/', deps(PLAIN));
    const bad = await lookupLink('https://old-shop.example/', deps(CLICKFIX));
    const f = bad.intel.findings.find((x) => x.id === 'link.page_clickfix');
    expect(f?.level).toBe('critical');
    expect(bad.intel.riskScore).toBeGreaterThanOrEqual(plain.intel.riskScore + 40);
    // the contract's page fields are unchanged, and nothing from the page is quoted
    expect(Object.keys(bad.intel.page ?? {}).sort()).toEqual(
      ['brandMentions', 'externalFormAction', 'fetched', 'hasPasswordForm', 'title'].sort(),
    );
    expect(JSON.stringify(bad.intel.findings)).not.toContain(MARKER);
  });

  it('an ordinary page gets no trick findings', async () => {
    const plain = await lookupLink('https://old-shop.example/', deps(PLAIN));
    expect(plain.intel.findings.filter((x) => x.id.startsWith('link.page_'))).toEqual([]);
  });
});

describe('logos loaded from the real bank', () => {
  const CLONE =
    '<title>SBI login</title><link rel="icon" href="https://www.onlinesbi.sbi/favicon.ico">' +
    '<img src="https://sbi.co.in/logo.png"><form><input type="password"></form>';
  const page = (host: string) => new URL(`https://${host}/login`);

  it('names the bank from the registry when another site loads its logo', () => {
    expect(borrowedBrands(CLONE, page('sbi-kyc-update.example'))).toEqual(['SBI']);
  });

  it('is quiet on the bank itself, on government and bank hosts, and for ordinary images', () => {
    expect(borrowedBrands(CLONE, page('www.onlinesbi.sbi'))).toEqual([]);
    expect(borrowedBrands(CLONE, page('portal.example.gov.in'))).toEqual([]);
    expect(borrowedBrands('<img src="https://cdn.example/a.png">', page('shop.example'))).toEqual(
      [],
    );
  });

  it('becomes a warning in the link check when the page asks for a password', async () => {
    const r = await lookupLink('https://sbi-kyc-update.example/', deps(CLONE));
    const f = r.intel.findings.find((x) => x.id === 'link.page_borrowed_logo');
    expect(f?.level).toBe('warning');
    expect(f?.title).toContain('SBI');
    expect(Object.keys(r.intel.page ?? {})).not.toContain('borrowed');
  });
});

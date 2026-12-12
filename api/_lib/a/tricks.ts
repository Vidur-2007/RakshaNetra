/**
 * Tricks a malicious page plays on the visitor, read from the HTML as delivered (scripts are never
 * run). The page is untrusted: findings name the trick, never quote the page.
 *
 * - clickfix: a fake "verify you are human" check that copies a command and tells the visitor to
 *   open the Run box (Win+R) or a terminal and paste it.
 * - fake_alert: "your device is infected / call support" scare pages.
 * - notification_bait: asks for notification permission while telling the visitor to press Allow.
 * - obfuscated_script: code that decodes and runs hidden code (eval(atob(…)) and the like).
 * - hidden_iframe: an invisible frame loading another site. Ads do this too: a notice only.
 */
import { BRANDS, siteOf } from '@akshi/engine';

export type PageTrick =
  'clickfix' | 'fake_alert' | 'notification_bait' | 'obfuscated_script' | 'hidden_iframe';

const CLIPBOARD_WRITE = /navigator\.clipboard\.writeText|execCommand\(\s*["']copy["']/i;
const RUN_DIALOG =
  /(?:win(?:dows)?(?:\s*key)?|⊞)\s*\+\s*r\b|press\s+(?:the\s+)?win(?:dows)?\s+key|ctrl\s*\+\s*v[\s\S]{0,60}enter|run\s+dialog/i;
const SHELL_COMMAND =
  /\b(?:powershell(?:\.exe)?\s+-|mshta(?:\.exe)?\s|cmd(?:\.exe)?\s+\/c\b|curl\s+-s?L?\s+https?:)/i;
const HUMAN_CHECK = /verify\s+(?:that\s+)?you\s+are\s+(?:a\s+)?human|not\s+a\s+robot|captcha/i;

const FAKE_ALERT =
  /your\s+(?:computer|device|phone|pc|system)\s+(?:is|has\s+been)\s+(?:infected|hacked|locked|compromised)|(?:virus|viruses|trojan|spyware)\s+(?:detected|found)|call\s+(?:microsoft|windows|apple)\s+support|windows\s+defender\s+(?:alert|warning)|do\s+not\s+(?:close|restart|shut\s+down)\s+(?:this|your)/i;

const NOTIFY_REQUEST = /Notification\.requestPermission|pushManager\.subscribe/;
const ALLOW_BAIT =
  /(?:click|press|tap)\s+["“]?allow|allow\s+to\s+(?:verify|continue|watch|download|confirm)/i;

const OBFUSCATED =
  /\beval\s*\(\s*(?:atob|unescape|decodeURIComponent|String\.fromCharCode|window\.atob)\s*\(|document\.write\s*\(\s*(?:unescape|atob)\s*\(|new\s+Function\s*\(\s*atob\s*\(/i;

const IFRAME = /<iframe\b[^>]*>/gi;
const HIDDEN =
  /\b(?:width|height)\s*=\s*["']?[01]["'\s>]|display\s*:\s*none|visibility\s*:\s*hidden|\bhidden\b/i;
const EXTERNAL_SRC = /\bsrc\s*=\s*["']?(?:https?:)?\/\//i;

// ───────────── borrowed brand assets ─────────────

/** icon, image and stylesheet addresses: the parts of a copied page that still point home */
const ASSET = /<(?:link\b[^>]*\brel\s*=\s*["']?[^"'>]*(?:icon|stylesheet)[^>]*|img\b[^>]*)>/gi;
const ASSET_URL = /\b(?:href|src)\s*=\s*["']?([^"'\s>]+)/i;
const BORROWED_KINDS: ReadonlySet<string> = new Set(['bank', 'govt']);
const MAX_ASSETS = 300;

/**
 * Banks and government sites whose own servers supply icons, images or styles to this page, when
 * the page is not on their site. Copied (cloned) login pages often keep loading the real logo.
 * Names come from the brand registry, never from the page.
 */
export function borrowedBrands(html: string, pageUrl: URL): string[] {
  const own = siteOf(pageUrl.hostname)?.registrableDomain;
  // government and bank sites share emblems and logos with each other
  if (!own || /\.(?:gov\.in|nic\.in|bank\.in)$/.test(own)) return [];
  const out = new Set<string>();
  let n = 0;
  for (const tag of html.matchAll(ASSET)) {
    if (++n > MAX_ASSETS) break;
    const raw = ASSET_URL.exec(tag[0])?.[1];
    if (!raw) continue;
    let host: string;
    try {
      host = new URL(raw, pageUrl).hostname;
    } catch {
      continue;
    }
    const site = siteOf(host);
    if (!site || site.registrableDomain === own) continue;
    for (const b of BRANDS) {
      if (!BORROWED_KINDS.has(b.kind)) continue;
      const official =
        b.domains.includes(site.registrableDomain) || (b.tlds ?? []).includes(site.tld);
      const pageIsOfficial =
        b.domains.includes(own) || (b.tlds ?? []).some((t) => own.endsWith(`.${t}`));
      if (official && !pageIsOfficial) out.add(b.name);
    }
  }
  return [...out].slice(0, 5);
}

/** Scripts and visible text together: the tricks need both (the code and the instructions). */
export function pageTricks(html: string): PageTrick[] {
  const out: PageTrick[] = [];
  const clip = CLIPBOARD_WRITE.test(html);
  const run = RUN_DIALOG.test(html);
  const shell = SHELL_COMMAND.test(html);
  if ((clip && (run || shell)) || (run && HUMAN_CHECK.test(html))) out.push('clickfix');
  if (FAKE_ALERT.test(html)) out.push('fake_alert');
  if (NOTIFY_REQUEST.test(html) && ALLOW_BAIT.test(html)) out.push('notification_bait');
  if (OBFUSCATED.test(html)) out.push('obfuscated_script');
  for (const m of html.matchAll(IFRAME)) {
    if (HIDDEN.test(m[0]) && EXTERNAL_SRC.test(m[0])) {
      out.push('hidden_iframe');
      break;
    }
  }
  return out;
}

export interface TrickText {
  level: 'critical' | 'warning' | 'notice';
  /** added to the link's risk (SPEC_A §4.1 steps) */
  risk: number;
  title: string;
  detail: string;
}

export const TRICK_TEXT: Readonly<Record<PageTrick, TrickText>> = {
  clickfix: {
    level: 'critical',
    risk: 40,
    title: 'The page tells you to paste a command into your computer',
    detail:
      'A fake "verify you are human" check copies a command and asks you to open Run (Win+R) or a terminal and paste it. That installs harmful software. Close the page and do not paste anything.',
  },
  fake_alert: {
    level: 'warning',
    risk: 20,
    title: 'The page shows a fake virus or "device locked" alert',
    detail:
      'Real warnings do not come from a web page, and Microsoft, Apple or your bank never ask you to call a number from one. Close the tab.',
  },
  notification_bait: {
    level: 'warning',
    risk: 20,
    title: 'The page tries to make you allow notifications',
    detail:
      'Pages that say "press Allow to continue" use notifications to send fake alerts and scam links later. Choose Block.',
  },
  obfuscated_script: {
    level: 'notice',
    risk: 10,
    title: 'The page hides part of its code',
    detail: 'It decodes and runs hidden code, which some scam pages use to avoid checks.',
  },
  hidden_iframe: {
    level: 'notice',
    risk: 0,
    title: 'The page loads another website in an invisible frame',
    detail: 'Ads do this too; on its own it is not a problem.',
  },
};

/**
 * Page features for the link check (docs/SPEC_A_AGENTS.md §4.1): one GET of the final URL with the
 * kit's SSRF guard. Only a few facts leave this file. The HTML itself is never returned, stored,
 * logged or sent to an AI.
 */
import type { LinkIntel } from '@akshi/contracts';
import { brandsNamed } from '@akshi/engine';
import { parse } from 'tldts';
import {
  assertPublicHost,
  checkTarget,
  guardedAgent,
  systemLookup,
  USER_AGENT,
  type LookupFn,
} from '../ssrf.js';
import { scanHtml } from './html.js';

import { borrowedBrands, pageTricks, type PageTrick } from './tricks.js';

export const PAGE_TIMEOUT_MS = 4_000;
export const MAX_PAGE_BYTES = 512 * 1024;
const MAX_BRANDS = 10;

export type PageFeatures = NonNullable<LinkIntel['page']>;
/** What the scan reads: the contract's page fields, plus the tricks (shown as findings only). */
/** `borrowed`: banks and government sites whose servers supply this page's logos (see tricks.ts) */
export type PageScan = PageFeatures & { tricks: PageTrick[]; borrowed: string[] };

export interface PageResponse {
  status: number;
  contentType: string | null;
  body: AsyncIterable<Uint8Array> | null;
}
export type PageFetch = (url: string, signal: AbortSignal) => Promise<PageResponse>;

/** No cookies are sent or kept, and redirects are not followed. */
export const guardedPageFetch: PageFetch = async (url, signal) => {
  const { fetch } = await import('undici');
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'manual',
    credentials: 'omit',
    signal,
    headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
    dispatcher: await guardedAgent(),
  });
  return { status: res.status, contentType: res.headers.get('content-type'), body: res.body };
};

/** Reads at most `max` bytes (after decompression) and then stops the download. */
async function readUpTo(body: AsyncIterable<Uint8Array>, max: number): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body) {
    const piece = chunk.subarray(0, max - size);
    chunks.push(piece);
    size += piece.length;
    if (size >= max) break; // leaving the loop cancels the stream
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

function decode(bytes: Uint8Array, contentType: string): string {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
  const charset =
    /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]{0,200}charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1] ??
    'utf-8';
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

const siteOf = (host: string) => parse(host).domain ?? host;

function postsElsewhere(action: string, base: URL, pageHost: string): boolean {
  if (!action) return false;
  let target: URL;
  try {
    target = new URL(action, base);
  } catch {
    return false;
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return false;
  return siteOf(target.hostname) !== siteOf(pageHost);
}

export function pageFeatures(html: string, pageUrl: URL): PageScan {
  const page = scanHtml(html);
  let base = pageUrl;
  if (page.baseHref) {
    try {
      base = new URL(page.baseHref, pageUrl);
    } catch {
      /* keep the page's own address */
    }
  }
  return {
    fetched: true,
    title: page.title,
    hasPasswordForm: page.hasPasswordInput,
    externalFormAction: page.forms.some((f) => postsElsewhere(f.action, base, pageUrl.hostname)),
    brandMentions: brandsNamed(`${page.title ?? ''}\n${page.text}`)
      .slice(0, MAX_BRANDS)
      .map((b) => b.name),
    tricks: pageTricks(html),
    borrowed: borrowedBrands(html, pageUrl),
  };
}

const NOT_READ: PageScan = {
  fetched: false,
  title: null,
  hasPasswordForm: false,
  externalFormAction: false,
  brandMentions: [],
  tricks: [],
  borrowed: [],
};

/**
 * Throws when the address is refused or the site does not answer (the caller reports `null`).
 * `fetched: false` means the site answered with something other than a readable web page.
 */
export async function lookupPage(
  url: string,
  deps: { fetch?: PageFetch; lookup?: LookupFn; timeoutMs?: number } = {},
): Promise<PageScan> {
  const target = checkTarget(url);
  await assertPublicHost(target.hostname, deps.lookup ?? systemLookup);
  const ctrl = new AbortController();
  const timer = setTimeout(
    () => ctrl.abort(new DOMException('timeout', 'TimeoutError')),
    deps.timeoutMs ?? PAGE_TIMEOUT_MS,
  );
  try {
    const res = await (deps.fetch ?? guardedPageFetch)(target.href, ctrl.signal);
    const type = res.contentType ?? '';
    const isHtml = /^\s*text\/html\s*(?:;|$)/i.test(type);
    if (res.status < 200 || res.status > 299 || !isHtml || !res.body) return { ...NOT_READ };
    return pageFeatures(decode(await readUpTo(res.body, MAX_PAGE_BYTES), type), target);
  } finally {
    clearTimeout(timer);
    ctrl.abort(); // closes the connection if anything is left to read
  }
}

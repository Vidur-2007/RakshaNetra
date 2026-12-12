/**
 * A small HTML tag scanner (docs/SPEC_A_AGENTS.md §4.1). It reads a stranger's page as data: it
 * never builds a document and never runs a script. One pass over the text, so a page made to be
 * slow to parse costs no more than any other page of its size.
 */

export interface PageForm {
  /** as written; '' when the form posts to its own page */
  action: string;
}

export interface ScannedPage {
  title: string | null;
  baseHref: string | null;
  forms: PageForm[];
  hasPasswordInput: boolean;
  /** visible text, shortened */
  text: string;
}

export const MAX_TITLE = 200;
export const MAX_TEXT = 40_000;
const MAX_FORMS = 50;
const MAX_ATTRIBUTES = 60;

/** Elements whose content is not markup, or is not shown. */
const RAW_TEXT = new Set(['script', 'style', 'template', 'textarea', 'title']);

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  middot: '·',
  bull: '•',
  raquo: '»',
  laquo: '«',
  copy: '©',
  reg: '®',
  trade: '™',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (all, hex, dec, name) => {
    if (name) return ENTITIES[String(name).toLowerCase()] ?? all;
    const code = hex ? parseInt(String(hex), 16) : Number(dec);
    const valid = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
    return valid ? String.fromCodePoint(code) : ' ';
  });
}

const tidy = (s: string) => decodeEntities(s).replace(/\s+/g, ' ').trim();

const isSpace = (c: string | undefined) =>
  c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f';

/** Reads the attributes after a tag name; returns them with the index just past the '>'. */
function readAttributes(html: string, from: number): { attrs: Map<string, string>; end: number } {
  const attrs = new Map<string, string>();
  let i = from;
  while (i < html.length) {
    while (isSpace(html[i]) || html[i] === '/') i++;
    if (i >= html.length) break;
    if (html[i] === '>') return { attrs, end: i + 1 };
    const nameStart = i;
    i++; // a stray '=' starts a name, as in browsers
    while (i < html.length && !isSpace(html[i]) && !'=/>'.includes(html[i]!)) i++;
    const name = html.slice(nameStart, i).toLowerCase();
    while (isSpace(html[i])) i++;
    let value = '';
    if (html[i] === '=') {
      i++;
      while (isSpace(html[i])) i++;
      const quote = html[i];
      if (quote === '"' || quote === "'") {
        const close = html.indexOf(quote, i + 1);
        if (close < 0) return { attrs, end: html.length };
        value = html.slice(i + 1, close);
        i = close + 1;
      } else {
        const start = i;
        while (i < html.length && !isSpace(html[i]) && html[i] !== '>') i++;
        value = html.slice(start, i);
      }
    }
    // the first one wins, as in browsers
    if (attrs.size < MAX_ATTRIBUTES && !attrs.has(name)) attrs.set(name, decodeEntities(value));
  }
  return { attrs, end: html.length };
}

export function scanHtml(html: string): ScannedPage {
  // ASCII only: toLowerCase() can change the length of other letters, and positions must match
  const lower = html.replace(/[A-Z]+/g, (m) => m.toLowerCase());
  const out: ScannedPage = {
    title: null,
    baseHref: null,
    forms: [],
    hasPasswordInput: false,
    text: '',
  };
  const text: string[] = [];
  let textLength = 0;
  const addText = (raw: string) => {
    if (textLength >= MAX_TEXT || !raw.trim()) return;
    const piece = raw.slice(0, MAX_TEXT - textLength);
    text.push(piece);
    textLength += piece.length;
  };

  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) {
      addText(html.slice(i));
      break;
    }
    addText(html.slice(i, lt));

    if (html.startsWith('<!--', lt)) {
      const close = html.indexOf('-->', lt + 4);
      i = close < 0 ? html.length : close + 3;
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const close = html.indexOf('>', lt);
      i = close < 0 ? html.length : close + 1;
      continue;
    }
    const closing = html[lt + 1] === '/';
    let n = lt + (closing ? 2 : 1);
    const nameStart = n;
    while (n < html.length && /[a-z0-9:-]/.test(lower[n]!)) n++;
    const name = lower.slice(nameStart, n);
    if (!/^[a-z]/.test(name)) {
      addText('<');
      i = lt + 1;
      continue;
    }
    const { attrs, end } = readAttributes(html, n);
    i = end;
    if (closing) continue;

    if (name === 'form' && out.forms.length < MAX_FORMS)
      out.forms.push({ action: (attrs.get('action') ?? '').trim() });
    if ((name === 'button' || name === 'input') && attrs.get('formaction')?.trim()) {
      if (out.forms.length < MAX_FORMS) out.forms.push({ action: attrs.get('formaction')!.trim() });
    }
    if (name === 'input' && attrs.get('type')?.trim().toLowerCase() === 'password')
      out.hasPasswordInput = true;
    if (name === 'base' && out.baseHref === null) out.baseHref = attrs.get('href')?.trim() || null;

    if (RAW_TEXT.has(name)) {
      const close = lower.indexOf(`</${name}`, end);
      const content = html.slice(end, close < 0 ? html.length : close);
      if (name === 'title' && out.title === null) {
        out.title = tidy(content.slice(0, MAX_TITLE * 10)).slice(0, MAX_TITLE) || null;
      }
      i = close < 0 ? html.length : close;
    }
  }
  out.text = tidy(text.join(' '));
  return out;
}

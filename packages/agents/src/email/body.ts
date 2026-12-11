/**
 * The readable text of an email body. A copied message source holds the text encoded and in parts
 * (MIME); links in an HTML part are written out, because their address is what matters.
 */
import { decodeWords, fromBase64, fromQuoted, splitEmail, type EmailHeaders } from './headers';

const MAX_DEPTH = 5;
const MAX_PARTS = 50;
/** the message check reads no more than this */
const MAX_TEXT = 18_000;

interface Part {
  type: string;
  text: string;
}

const param = (header: string, name: string) =>
  new RegExp(`\\b${name}\\*?\\s*=\\s*(?:"([^"]*)"|([^\\s;]+))`, 'i')
    .exec(header)
    ?.slice(1)
    .find((v) => v !== undefined);

function decode(body: string, encoding: string, charset: string | undefined): string {
  try {
    const kind = encoding.trim().toLowerCase();
    if (kind !== 'base64' && kind !== 'quoted-printable') return body;
    const bytes = kind === 'base64' ? fromBase64(body) : fromQuoted(body);
    return new TextDecoder(charset || 'utf-8').decode(bytes);
  } catch {
    return body;
  }
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** The address of a link tag, when it is one a person could be sent to. */
function hrefOf(tag: string): string {
  const m = /^a\s[^]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
  const href = m?.[1] ?? m?.[2] ?? m?.[3] ?? '';
  return /^(?:https?|upi|tel):/i.test(href) ? ` ${href} ` : ' ';
}

const BLOCK = /^\/?(?:p|div|br|tr|li|h\d|table)\b/i;
const HIDDEN = /^(script|style|head|title)\b/i;

const entity = (all: string, dec?: string, hex?: string, name?: string) => {
  const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
  if (code !== null) return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  return ENTITIES[(name ?? '').toLowerCase()] ?? all;
};

/**
 * Text only; the result is shown and checked as text, never as HTML. One pass over the tags, so
 * a page built to be slow (thousands of unclosed tags) takes no longer than any other.
 */
export function htmlToText(html: string): string {
  const lower = html.toLowerCase();
  let out = '';
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open < 0) {
      out += html.slice(at);
      break;
    }
    out += html.slice(at, open);
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      at = end < 0 ? html.length : end + 3;
      continue;
    }
    const close = html.indexOf('>', open + 1);
    if (close < 0) break;
    const tag = html.slice(open + 1, close);
    at = close + 1;
    const hidden = HIDDEN.exec(tag)?.[1];
    if (hidden) {
      const end = lower.indexOf(`</${hidden.toLowerCase()}`, at);
      at = end < 0 ? html.length : end;
      continue;
    }
    out += /^a\s/i.test(tag) ? hrefOf(tag) : BLOCK.test(tag) ? '\n' : ' ';
  }
  return out
    .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(\w{1,10}));/gi, entity)
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n[ \n]*/g, '\n')
    .trim();
}

function readParts(
  get: (name: string) => string | null,
  body: string,
  files: Set<string>,
  budget: { parts: number },
  depth = 0,
): Part[] {
  const type = get('content-type') ?? 'text/plain';
  const file = param(get('content-disposition') ?? '', 'filename') ?? param(type, 'name');
  if (file) files.add(decodeWords(file).slice(0, 120));
  const boundary = /^multipart\//i.test(type) ? param(type, 'boundary') : undefined;
  if (boundary && depth < MAX_DEPTH) {
    return `\n${body}`
      .split(`\n--${boundary}`)
      .slice(1)
      .flatMap((raw) => {
        if (raw.startsWith('--') || budget.parts-- <= 0) return [];
        // a part without headers starts with the empty line that would end them
        const part = /^[ \t]*\n[ \t]*\n/.test(raw)
          ? { headers: [], body: raw }
          : splitEmail(raw.replace(/^[^\n]*\n/, ''));
        const own = (name: string) => part.headers.find(([n]) => n === name)?.[1] ?? null;
        return readParts(own, part.body, files, budget, depth + 1);
      });
  }
  if (file || !/^text\//i.test(type)) return [];
  const text = decode(body, get('content-transfer-encoding') ?? '', param(type, 'charset'));
  return [{ type: /^text\/html/i.test(type) ? 'html' : 'plain', text }];
}

export interface EmailBody {
  text: string;
  /** names of attached files; their content is not opened */
  attachments: string[];
}

export function readBody({ get, body }: Pick<EmailHeaders, 'get' | 'body'>): EmailBody {
  const files = new Set<string>();
  const parts = readParts(get, body, files, { parts: MAX_PARTS });
  const texts = (type: string) => parts.filter((p) => p.type === type).map((p) => p.text);
  const plain = texts('plain').join('\n').trim();
  const html = texts('html').map(htmlToText).join('\n').trim();
  // the two can differ, and a mail app shows the HTML one
  const text = html && !plain.includes(html) ? html : plain || html;
  return { text: text.slice(0, MAX_TEXT), attachments: [...files] };
}

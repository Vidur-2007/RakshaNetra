/**
 * Reads the headers of a pasted email (docs/SPEC_A_AGENTS.md §8.1). Pure functions. The text is
 * untrusted: the sender can write any header, so only the parts a mail provider adds count as
 * checks, and nothing here is ever followed or fetched.
 */
import { siteOf } from '@akshi/engine';

export interface Address {
  name: string | null;
  address: string;
  /** the part after "@" */
  host: string;
  /** the domain the host belongs to: "mail.bank.in" and "x.mail.bank.in" belong to one owner */
  domain: string;
  /** false for names that cannot exist on the internet, like our samples under .example */
  isPublic: boolean;
}

export const AUTH_METHODS = ['spf', 'dkim', 'dmarc'] as const;
export type AuthMethod = (typeof AUTH_METHODS)[number];
/** weak: softfail or neutral. none: the sender's domain did not set it up. unknown: no result. */
export type AuthResult = 'pass' | 'fail' | 'weak' | 'none' | 'unknown';
export interface AuthCheck {
  result: AuthResult;
  /** the domain that was checked, when the header names it */
  domain: string | null;
}

export interface EmailHeaders {
  from: Address | null;
  replyTo: Address | null;
  returnPath: Address | null;
  subject: string | null;
  /** the mail server that wrote the results below */
  checkedBy: string | null;
  auth: Record<AuthMethod, AuthCheck>;
  /** header lines and the text after them, for the body reader */
  get: (name: string) => string | null;
  body: string;
}

/** Far more than any real header block; what follows is not read. */
const MAX_RAW = 2_000_000;

// ───────────────────────────── header block ─────────────────────────────

type Header = [name: string, value: string];

function unfold(block: string): Header[] {
  const out: Header[] = [];
  for (const line of block.split('\n')) {
    const last = out.at(-1);
    if (/^[ \t]/.test(line) && last) {
      last[1] += ` ${line.trim()}`;
      continue;
    }
    const at = line.indexOf(':');
    const name = line.slice(0, at).trim();
    if (at > 0 && /^[\w-]+$/.test(name)) out.push([name.toLowerCase(), line.slice(at + 1).trim()]);
  }
  return out;
}

/** The table Gmail shows above the original message, copied along with it. */
const GMAIL_TABLE = /^(?:message id|created at|spf|dkim|dmarc)\b/im;

/** The headers and what comes after the empty line that ends them. */
export function splitEmail(raw: string): { headers: Header[]; body: string; table: string } {
  const text = raw
    .slice(0, MAX_RAW)
    .replace(/\r\n?/g, '\n')
    .replace(/^\s*\n/, '');
  const cut = (s: string) => {
    const end = /\n[ \t]*\n/.exec(s);
    return end ? [s.slice(0, end.index), s.slice(end.index + end[0].length)] : [s, ''];
  };
  let [head = '', body = ''] = cut(text);
  let table = '';
  if (GMAIL_TABLE.test(head) && !/^(?:received|return-path):/im.test(head)) {
    const [next = '', rest = ''] = cut(body.replace(/^\s+/, ''));
    table = head;
    // only right below Gmail's own table: further down, the sender decides what is written
    if (/^(?:received|return-path|delivered-to):/im.test(next)) [head, body] = [next, rest];
  }
  return { headers: unfold(head), body, table };
}

/** "=?UTF-8?B?4KSP…?=" hides a name from a reader of the source, not from the mail app. */
export function decodeWords(value: string): string {
  return value
    .replace(/(\?=)\s+(?==\?)/g, '$1')
    .replace(
      /=\?([\w.:-]+)(?:\*[\w-]+)?\?([bq])\?([^?\s]*)\?=/gi,
      (all: string, charset: string, encoding: string, data: string) => {
        try {
          const bytes =
            encoding.toLowerCase() === 'b' ? fromBase64(data) : fromQuoted(data.replace(/_/g, ' '));
          return new TextDecoder(charset).decode(bytes);
        } catch {
          return all;
        }
      },
    );
}

export const fromBase64 = (data: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(data.replace(/[^A-Za-z0-9+/]/g, '')), (c) => c.charCodeAt(0));

export function fromQuoted(data: string): Uint8Array<ArrayBuffer> {
  const plain = data.replace(/=[ \t]*\n/g, '');
  const out: number[] = [];
  const encoder = new TextEncoder();
  for (let i = 0; i < plain.length;) {
    const hex = plain[i] === '=' ? /^[0-9a-f]{2}/i.exec(plain.slice(i + 1, i + 3))?.[0] : undefined;
    if (hex) {
      out.push(parseInt(hex, 16));
      i += 3;
    } else {
      const char = String.fromCodePoint(plain.codePointAt(i) ?? 0);
      for (const b of encoder.encode(char)) out.push(b);
      i += char.length;
    }
  }
  return Uint8Array.from(out);
}

// ───────────────────────────── addresses ─────────────────────────────

const ADDRESS = /[^\s<>"'(),;:@]+@[^\s<>"'(),;:@]+/;

export function parseAddress(header: string | null): Address | null {
  if (!header) return null;
  const value = decodeWords(header);
  // the last <…> is the address; a display name may hold another one in front of it
  const angle = [...value.matchAll(/<\s*([^<>]*@[^<>]*)>/g)].at(-1);
  const address = ADDRESS.exec(angle?.[1] ?? value)?.[0].toLowerCase();
  const host = address?.split('@')[1]?.replace(/\.+$/, '');
  if (!address || !host) return null;
  const site = siteOf(host);
  const name = (angle ? value.slice(0, angle.index) : '')
    .replace(/\\(.)/g, '$1')
    .replace(/^[\s"']+|[\s"']+$/g, '');
  return {
    name: name || null,
    address,
    host,
    domain: site?.registrableDomain ?? host,
    isPublic: site?.isPublic ?? false,
  };
}

// ───────────────────────────── authentication results ─────────────────────────────

const RESULTS: Record<string, AuthResult> = {
  pass: 'pass',
  fail: 'fail',
  hardfail: 'fail',
  softfail: 'weak',
  neutral: 'weak',
  policy: 'weak',
  none: 'none',
  // Outlook: "it would have passed, but the domain has no record"
  bestguesspass: 'none',
};
const toResult = (word: string | undefined): AuthResult =>
  RESULTS[(word ?? '').toLowerCase()] ?? 'unknown';

/** Comments may be nested: "(google.com: domain of a@b.c designates 1.2.3.4 (ok))". */
function withoutComments(value: string): string {
  let depth = 0;
  let out = '';
  for (const c of value) {
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (!depth) out += c;
  }
  return out;
}

interface MethodResult extends AuthCheck {
  method: string;
}

/** RFC 8601: "server; spf=pass smtp.mailfrom=a@b.c; dkim=pass header.d=b.c". */
function parseResults(value: string): { server: string | null; results: MethodResult[] } {
  const parts = withoutComments(value)
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  const named = !!parts[0] && !parts[0].includes('=');
  const results = parts.slice(named ? 1 : 0).flatMap((part): MethodResult[] => {
    const m = /^([\w-]+)(?:\/\d+)?\s*=\s*(\w+)/.exec(part);
    if (!m) return [];
    const prop = (name: string) =>
      new RegExp(`\\b${name.replace('.', '\\.')}\\s*=\\s*"?([^\\s;"]+)`, 'i').exec(part)?.[1];
    const where =
      prop('header.d') ?? prop('header.from') ?? prop('smtp.mailfrom') ?? prop('header.i');
    return [
      {
        method: (m[1] ?? '').toLowerCase(),
        result: toResult(m[2]),
        domain: where?.split('@').at(-1)?.toLowerCase() || null,
      },
    ];
  });
  return { server: named ? (parts[0]?.split(/\s/)[0] ?? null) : null, results };
}

const UNKNOWN: AuthCheck = { result: 'unknown', domain: null };

/** Several DKIM signatures are normal: one that passes for the sender's own domain is what counts. */
function best(results: readonly MethodResult[], own: string | undefined): AuthCheck {
  const rank = (r: MethodResult) =>
    (r.result === 'pass' ? 2 : 0) +
    (r.domain && siteOf(r.domain)?.registrableDomain === own ? 1 : 0);
  const [top] = [...results].sort((a, b) => rank(b) - rank(a));
  return top ? { result: top.result, domain: top.domain } : UNKNOWN;
}

export function parseHeaders(raw: string): EmailHeaders {
  const { headers, body, table } = splitEmail(raw);
  const all = (name: string) => headers.filter(([n]) => n === name).map(([, v]) => v);
  const get = (name: string) => all(name)[0] ?? null;
  const fromTable = (label: string) =>
    new RegExp(`^${label}\\b[:\\t ]+(.+)$`, 'im').exec(table)?.[1]?.trim() ?? null;

  const from = parseAddress(get('from') ?? fromTable('from'));

  // each server adds its results above the older lines, so the first header is the one written
  // last, by the person's own provider; one further down may come from the sender
  const parsed = all('authentication-results').map(parseResults);
  const server = parsed[0]?.server ?? null;
  const trusted = parsed
    .filter((p, i) => i === 0 || (server !== null && p.server === server))
    .flatMap((p) => p.results);
  const of = (method: AuthMethod): AuthCheck => {
    const found = trusted.filter((r) => r.method === method);
    if (found.length) return best(found, from?.domain);
    const row = /^'?(\w+)'?(?:.*\bdomain\s+([\w.-]+\w))?/i.exec(fromTable(method) ?? '');
    return row ? { result: toResult(row[1]), domain: row[2]?.toLowerCase() ?? null } : UNKNOWN;
  };
  const auth = { spf: of('spf'), dkim: of('dkim'), dmarc: of('dmarc') };
  if (auth.spf.result === 'unknown') {
    const received = get('received-spf');
    if (received) auth.spf = { result: toResult(/^\w+/.exec(received)?.[0]), domain: null };
  }
  if (!auth.dkim.domain) {
    const signer = /\bd\s*=\s*([\w.-]+)/i.exec(get('dkim-signature') ?? '')?.[1];
    if (signer) auth.dkim = { ...auth.dkim, domain: signer.toLowerCase() };
  }
  const subject = get('subject') ?? fromTable('subject');
  return {
    from,
    replyTo: parseAddress(get('reply-to')),
    returnPath: parseAddress(get('return-path')),
    subject: subject === null ? null : decodeWords(subject).slice(0, 300),
    checkedBy: server,
    auth,
    get,
    body,
  };
}

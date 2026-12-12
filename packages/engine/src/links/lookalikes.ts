/**
 * Look-alike domains a scammer could register to imitate a site: at most 60, the same list every
 * time for the same domain. Only names are generated here; whether they exist is checked by the
 * API (DNS over HTTPS, then RDAP for age). Nothing here visits a site.
 */
import { parse } from 'tldts-icann';

export const LOOKALIKE_KINDS = [
  'omission',
  'repetition',
  'swap',
  'keyboard',
  'homoglyph',
  'hyphen',
  'tld',
  'affix',
] as const;
export type LookalikeKind = (typeof LOOKALIKE_KINDS)[number];

export interface Lookalike {
  /** ASCII form, punycode for international names: what DNS is asked */
  domain: string;
  /** what a person sees, e.g. "sbі.co.in" with a Cyrillic і */
  display: string;
  kind: LookalikeKind;
}

export const MAX_LOOKALIKES = 60;

const KEYBOARD: Readonly<Record<string, string>> = {
  q: 'wa',
  w: 'qes',
  e: 'wrd',
  r: 'etf',
  t: 'ryg',
  y: 'tuh',
  u: 'yij',
  i: 'uok',
  o: 'ipl',
  p: 'ol',
  a: 'qsz',
  s: 'adw',
  d: 'sfe',
  f: 'dgr',
  g: 'fht',
  h: 'gjy',
  j: 'hku',
  k: 'jli',
  l: 'ko',
  z: 'asx',
  x: 'zcs',
  c: 'xvd',
  v: 'cbf',
  b: 'vng',
  n: 'bmh',
  m: 'nj',
};

/** Digit and letter look-alikes (ASCII), then Cyrillic letters that look Latin. */
const ASCII_LOOKS: Readonly<Record<string, string[]>> = {
  o: ['0'],
  l: ['1', 'i'],
  i: ['1', 'l'],
  e: ['3'],
  a: ['4'],
  s: ['5'],
  b: ['8'],
  g: ['9'],
  m: ['rn'],
  w: ['vv'],
};
const CYRILLIC: Readonly<Record<string, string>> = {
  a: '\u0430',
  c: '\u0441',
  e: '\u0435',
  i: '\u0456',
  j: '\u0458',
  o: '\u043e',
  p: '\u0440',
  s: '\u0455',
  x: '\u0445',
  y: '\u0443',
};

const TLDS = ['in', 'co.in', 'com', 'net', 'org', 'online', 'site'];
const PREFIXES = ['secure-', 'login-'];
const SUFFIXES = ['-kyc'];

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** The ASCII (punycode) form of a host, or null when it is not a valid name. */
export function toAscii(host: string): string | null {
  try {
    const h = new URL(`http://${host}/`).hostname;
    return h.split('.').every((l) => LABEL.test(l)) ? h : null;
  } catch {
    return null;
  }
}

/** Splits "sbi.co.in" into ["sbi", "co.in"]; null for IPs and names outside the public list. */
export function splitDomain(domain: string): [label: string, suffix: string] | null {
  const p = parse(domain.trim().toLowerCase());
  if (p.isIp || !p.domain || !p.publicSuffix || !p.domainWithoutSuffix) return null;
  if (p.domainWithoutSuffix.includes('.')) return null;
  return [p.domainWithoutSuffix, p.publicSuffix];
}

function variantsByKind(label: string, suffix: string): Record<LookalikeKind, string[]> {
  const out: Record<LookalikeKind, string[]> = {
    omission: [],
    repetition: [],
    swap: [],
    keyboard: [],
    homoglyph: [],
    hyphen: [],
    tld: [],
    affix: [],
  };
  const at = (l: string) => `${l}.${suffix}`;
  const n = label.length;
  for (let i = 0; i < n; i++) {
    if (n > 2) out.omission.push(at(label.slice(0, i) + label.slice(i + 1)));
    if (/[a-z]/.test(label[i]!)) out.repetition.push(at(label.slice(0, i + 1) + label.slice(i)));
    if (i < n - 1 && label[i] !== label[i + 1])
      out.swap.push(at(label.slice(0, i) + label[i + 1] + label[i] + label.slice(i + 2)));
    for (const k of KEYBOARD[label[i]!] ?? [])
      out.keyboard.push(at(label.slice(0, i) + k + label.slice(i + 1)));
    if (i > 0 && label[i - 1] !== '-' && label[i] !== '-')
      out.hyphen.push(at(`${label.slice(0, i)}-${label.slice(i)}`));
  }
  // ASCII look-alikes first (cheap to register, easy to miss), then one Cyrillic letter at a time
  for (let i = 0; i < n; i++)
    for (const r of ASCII_LOOKS[label[i]!] ?? [])
      out.homoglyph.push(at(label.slice(0, i) + r + label.slice(i + 1)));
  for (let i = 0; i < n; i++) {
    const cy = CYRILLIC[label[i]!];
    if (cy) out.homoglyph.push(at(label.slice(0, i) + cy + label.slice(i + 1)));
  }
  for (const t of TLDS) if (t !== suffix) out.tld.push(`${label}.${t}`);
  for (const p of PREFIXES) out.affix.push(at(p + label));
  for (const s of SUFFIXES) out.affix.push(at(label + s));
  return out;
}

/**
 * Up to `max` look-alikes of a registrable domain, taken in turn from each kind so every kind is
 * represented. Deterministic. [] when the domain cannot be split into a name and a public suffix.
 */
export function lookalikeDomains(domain: string, max = MAX_LOOKALIKES): Lookalike[] {
  const split = splitDomain(domain);
  if (!split) return [];
  const [label, suffix] = split;
  const original = toAscii(`${label}.${suffix}`);
  const byKind = variantsByKind(label, suffix);
  const seen = new Set<string>(original ? [original] : []);
  const queues = LOOKALIKE_KINDS.map((kind) => ({ kind, items: [...byKind[kind]] }));
  const out: Lookalike[] = [];
  while (out.length < max && queues.some((q) => q.items.length)) {
    for (const q of queues) {
      if (out.length >= max) break;
      while (q.items.length) {
        const display = q.items.shift()!;
        const ascii = toAscii(display);
        if (!ascii || seen.has(ascii)) continue;
        seen.add(ascii);
        out.push({ domain: ascii, display, kind: q.kind });
        break;
      }
    }
  }
  return out;
}

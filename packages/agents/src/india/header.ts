/**
 * SMS sender headers in India: "VM-SBIBNK-S", "AX-HDFCBK-T", "JD-ABCDEF". Two letters for the
 * operator and circle, the sender's header, then (mandatory since 6 May 2025) a suffix for the
 * kind of message: P promotional, S service, T transactional, G government.
 */
import { BRANDS, type Brand } from '@akshi/engine';

export type HeaderCategory = 'promotional' | 'service' | 'transactional' | 'government';

export interface SenderHeader {
  raw: string;
  /** operator and circle, e.g. "VM" */
  prefix: string;
  /** the sender's own header, upper case, e.g. "SBIBNK" */
  header: string;
  suffix?: 'P' | 'S' | 'T' | 'G';
  category?: HeaderCategory;
}

const CATEGORY: Record<'P' | 'S' | 'T' | 'G', HeaderCategory> = {
  P: 'promotional',
  S: 'service',
  T: 'transactional',
  G: 'government',
};

const HEADER =
  /(?<![A-Za-z0-9-])([A-Za-z]{2})[-‐-– ]([A-Za-z0-9]{3,9})(?:[-‐-–]([PSTGpstg]))?(?![A-Za-z0-9])/;

/** Parses a header on its own ("VM-SBIBNK-S", "ax-hdfcbk"); null when it is not one. */
export function parseHeader(raw: string): SenderHeader | null {
  const s = raw.trim();
  const m = new RegExp(`^${HEADER.source}$`).exec(s);
  if (!m) return null;
  const [, prefix, header, suffix] = m;
  // "AB-123456" is not a header: headers carry letters
  if (!/[A-Za-z]/.test(header!)) return null;
  const sfx = suffix?.toUpperCase() as SenderHeader['suffix'];
  return {
    raw: s,
    prefix: prefix!.toUpperCase(),
    header: header!.toUpperCase(),
    ...(sfx ? { suffix: sfx, category: CATEGORY[sfx] } : {}),
  };
}

/**
 * The sender header of a pasted SMS: a "From:" or "Sender:" line, or a header alone on the first
 * line ("VM-SBIBNK-S" or "VM-SBIBNK-S: Your account…"). Headers inside the body are ignored: a
 * message can quote anything.
 */
export function headerIn(text: string): SenderHeader | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  for (const line of lines.slice(0, 3)) {
    const labelled = /^(?:from|sender|sent by|प्रेषक)\s*[:-]\s*(\S+)/i.exec(line);
    if (labelled) return parseHeader(labelled[1]!.replace(/[:,]$/, ''));
  }
  const first = lines.find((l) => l.length > 0) ?? '';
  const lead = /^(\S+?)[:]?(?:\s|$)/.exec(first);
  return lead ? parseHeader(lead[1]!) : null;
}

/** Brands a header names, from the engine's brand list ("SBIBNK" → SBI, "HDFCBK" → HDFC Bank). */
export function headerBrands(h: Pick<SenderHeader, 'header'>): Brand[] {
  const code = h.header.toLowerCase();
  return BRANDS.filter((b) =>
    [...b.tokens, b.id].some((t) => t.length >= 3 && /^[a-z0-9]+$/.test(t) && code.includes(t)),
  );
}

/**
 * What each input is, so the planner can route it (docs/SPEC_A_AGENTS.md §3.3). Pure functions.
 */
import { normalizeText } from '@akshi/contracts';
import { detectInputKind } from '@akshi/engine';
import type { Toolbox } from './toolbox';

export type TextKind = Parameters<Toolbox['analyzeText']>[0]['kind'];

const EMAIL_HEADER_LINE = /^(?:Received|Authentication-Results):/im;

export function hasEmailHeaders(text: string): boolean {
  return EMAIL_HEADER_LINE.test(text);
}

/** The engine's kind for pasted text; raw headers always count as an email. */
export function textKind(text: string): TextKind {
  if (hasEmailHeaders(text)) return 'email';
  const { kind } = detectInputKind(text);
  // image and collect_request come from a form, never from text
  return kind === 'image' || kind === 'collect_request' ? 'message' : kind;
}

export type FileKind = 'image' | 'audio' | 'video' | 'text' | 'archive' | 'unsupported';

/** Files from some phones and desktops arrive without a MIME type. */
const BY_EXTENSION: Record<string, FileKind> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
  heic: 'image',
  ogg: 'audio',
  opus: 'audio',
  mp3: 'audio',
  m4a: 'audio',
  wav: 'audio',
  mp4: 'video',
  mov: 'video',
  webm: 'video',
  txt: 'text',
  eml: 'text',
  // a WhatsApp export with media
  zip: 'archive',
};

const ZIP_TYPES = ['application/zip', 'application/x-zip-compressed', 'application/x-zip'];

export function fileKind(file: { name: string; type: string }): FileKind {
  const main = file.type.split('/')[0];
  if (main === 'image' || main === 'audio' || main === 'video') return main;
  if (file.type === 'text/plain' || file.type === 'message/rfc822') return 'text';
  if (ZIP_TYPES.includes(file.type)) return 'archive';
  if (file.type && file.type !== 'application/octet-stream') return 'unsupported';
  return BY_EXTENSION[file.name.split('.').at(-1)?.toLowerCase() ?? ''] ?? 'unsupported';
}

/** More OCR text than this makes an image a message screenshot. */
export const SCREENSHOT_MIN_CHARS = 25;

/** A reference label with its number, so "send me the UTR" in a chat does not count. */
const REFERENCE = /\b(?:UTR|RRN|UPI\s*Ref|Transaction\s*ID|Ref(?:erence)?\s*No)\b\D{0,20}\d{6,}/i;
const TWELVE_DIGITS = /(?<!\d)\d{12}(?!\d)/;
const PAYMENT_WORD = /₹|\b(?:paid|payment|rs|inr)\b/i;

export function looksLikePayment(ocrText: string): boolean {
  const t = normalizeText(ocrText);
  return REFERENCE.test(t) || (TWELVE_DIGITS.test(t) && PAYMENT_WORD.test(t));
}

export type ImageKind = 'payment' | 'screenshot' | 'photo';

/** For an image without a QR code. */
export function imageKind(ocrText: string): ImageKind {
  if (looksLikePayment(ocrText)) return 'payment';
  return normalizeText(ocrText).length > SCREENSHOT_MIN_CHARS ? 'screenshot' : 'photo';
}

const URL_IN_TEXT = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;

/** Plain links in a text, for the plan; the engine finds the rest (bare domains, disguised dots). */
export function urlsInText(text: string): string[] {
  return (text.match(URL_IN_TEXT) ?? []).map((u) => u.replace(/[.,;:!?)\]}]+$/, ''));
}

/** Same page, same key: case, a missing scheme and a trailing slash do not matter. */
export function urlKey(url: string): string {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `http://${url}`;
  try {
    const u = new URL(withScheme);
    return `${u.host}${u.pathname.replace(/\/$/, '')}${u.search}`;
  } catch {
    return url.toLowerCase();
  }
}

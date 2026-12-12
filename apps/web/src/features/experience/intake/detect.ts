/**
 * Unified intake detection (SPEC_B_EXPERIENCE.md §3). Pure functions: the page passes in the
 * engine's detectInputKind and the kit's QR decoder, so the rules are tested without a browser.
 */
import type { InputKind } from '@/lib/engine';
import { toTextKind, type TextKind } from '@/lib/scan';

/** The four answers to "What is this picture?" (default: a screenshot of a message). */
export const IMAGE_KINDS = ['message_shot', 'payment_shot', 'photo', 'other_image'] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

export type IntakeKind = 'text' | 'email_headers' | 'qr' | ImageKind | 'audio' | 'video' | 'apk';

export interface IntakeItem {
  id: string;
  kind: IntakeKind;
  /** text items, email headers typed or pasted, and the payload of a QR code */
  text?: string;
  /** what the engine thinks a text is (message, link, UPI ID, ...); for the chip only */
  textKind?: TextKind;
  file?: File;
  /** decoded QR payload (from text "upi://..." or from a picture) */
  qrPayload?: string;
  /** a synthetic demo input (shows "Sample data") */
  sample?: boolean;
}

export type FileClass = 'image' | 'audio' | 'video' | 'email' | 'text' | 'apk';

export const MAX_ITEMS = 12;
/** Files over this are refused on the device before anything else happens. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

const HEADER_LINE = /^(?:received|authentication-results):/im;
const UPI_URI = /^upi:\/\//i;

export type DetectKind = (text: string) => { kind: InputKind };

export interface TextDetection {
  kind: 'text' | 'email_headers' | 'qr';
  textKind?: TextKind;
  qrPayload?: string;
}

/**
 * Text: raw email headers (a line starting "Received:" or "Authentication-Results:") go to the
 * email check; a "upi://" payload is a QR code; anything else is a text check, labelled with the
 * engine's kind (message, chat, email, link, UPI ID, phone) once the engine has loaded.
 */
export function detectText(text: string, detectKind?: DetectKind): TextDetection {
  const t = text.trim();
  if (HEADER_LINE.test(t)) return { kind: 'email_headers' };
  if (UPI_URI.test(t) && !/\s/.test(t)) return { kind: 'qr', qrPayload: t };
  const engineKind = detectKind?.(t).kind;
  if (engineKind === 'qr') return { kind: 'qr', qrPayload: t };
  return { kind: 'text', textKind: engineKind ? toTextKind(engineKind) : 'message' };
}

/** What a file is, from its type and then its name; null when the intake cannot take it. */
export function classifyFile(file: Pick<File, 'name' | 'type'>): FileClass | null {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('audio/')) return 'audio';
  if (type.startsWith('video/')) return 'video';
  if (type === 'message/rfc822' || name.endsWith('.eml')) return 'email';
  if (type === 'application/vnd.android.package-archive' || name.endsWith('.apk')) return 'apk';
  if (type.startsWith('text/') || name.endsWith('.txt')) return 'text';
  if (/\.(png|jpe?g|webp|gif|heic|avif)$/.test(name)) return 'image';
  if (/\.(mp3|m4a|ogg|opus|wav|aac|webm)$/.test(name)) return 'audio';
  if (/\.(mp4|mov|m4v|mkv)$/.test(name)) return 'video';
  return null;
}

/** Pictures: a QR code is decoded first; otherwise the user is asked, starting from "message". */
export async function detectImage(
  file: Blob,
  decode: (file: Blob) => Promise<string | null>,
): Promise<{ kind: 'qr'; qrPayload: string } | { kind: ImageKind }> {
  const payload = await decode(file).catch(() => null);
  return payload ? { kind: 'qr', qrPayload: payload } : { kind: 'message_shot' };
}

/** Kinds the user may switch an item between (the chip menu). */
export function kindChoices(item: Pick<IntakeItem, 'kind' | 'file' | 'qrPayload'>): IntakeKind[] {
  switch (item.kind) {
    case 'text':
    case 'email_headers':
      return item.file ? ['email_headers', 'text'] : ['text', 'email_headers'];
    case 'qr':
      return item.file ? ['qr', ...IMAGE_KINDS] : ['qr'];
    case 'message_shot':
    case 'payment_shot':
    case 'photo':
    case 'other_image':
      return item.qrPayload ? ['qr', ...IMAGE_KINDS] : [...IMAGE_KINDS];
    default:
      return [item.kind];
  }
}

export function isImageKind(kind: IntakeKind): kind is ImageKind {
  return (IMAGE_KINDS as readonly string[]).includes(kind);
}

/** Short label for a card: the file name, or the first 60 characters of the text. */
export function itemLabel(item: Pick<IntakeItem, 'file' | 'text' | 'qrPayload'>): string {
  if (item.file) return item.file.name;
  const text = (item.text ?? item.qrPayload ?? '').replace(/\s+/g, ' ').trim();
  return text.length > 60 ? `${text.slice(0, 59)}…` : text;
}

let seq = 0;
export function newItemId(): string {
  seq += 1;
  return `in-${Date.now().toString(36)}-${seq}`;
}

/**
 * WhatsApp chat exports ("Export chat" on Android and iPhone), as text. Pure functions. The text is
 * untrusted: it is only split into messages, never interpreted.
 *
 * Android: `10/12/26, 9:41 pm - Name: text`   (also 24-hour, 4-digit years, `.` or `-` in dates)
 * iPhone:  `[10/12/26, 9:41:05 PM] Name: text` (often with invisible direction marks)
 * Lines that do not start a message belong to the one before. Day and month order is decided for
 * the whole file: a first number over 12 means day first, a second over 12 means month first, and
 * day first (as in India) otherwise.
 */

export interface ChatMessage {
  /** position among all messages, from 0 */
  index: number;
  /** local time as written, `YYYY-MM-DDTHH:MM:SS` without a zone; null if the date is impossible */
  at: string | null;
  /** date and time as written in the export */
  stamp: string;
  /** null for WhatsApp's own notes ("Messages and calls are end-to-end encrypted") */
  sender: string | null;
  text: string;
  system: boolean;
  /** a photo, voice note or other file stood here; the export holds only its name */
  media: boolean;
}

export type ChatFormat = 'android' | 'ios';
export type DateOrder = 'dmy' | 'mdy';

export interface ParsedChat {
  format: ChatFormat | null;
  dateOrder: DateOrder;
  messages: ChatMessage[];
  senders: string[];
}

const DATE = String.raw`(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})`;
const TIME = String.raw`(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?`;
const MERIDIEM = String.raw`(?:\s*([ap]\.?\s?m\.?|पूर्वाह्न|अपराह्न))?`;
const ANDROID = new RegExp(String.raw`^${DATE},?\s+${TIME}${MERIDIEM}\s+[-–]\s+(.*)$`, 'i');
const IOS = new RegExp(String.raw`^\[${DATE},?\s+${TIME}${MERIDIEM}\]\s+(.*)$`, 'i');

/** Direction marks and other invisible characters exports put around names and notes. */
const INVISIBLE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const SENDER = /^([^:\n]{1,80}?):\s(.*)$/s;

const SYSTEM_NOTE =
  /end-to-end encrypted|security code (?:changed|with)|created (?:group|this group)|changed (?:the|this) group|changed the subject|changed (?:this group's|the group) (?:icon|description|settings)|joined using (?:this group's|a group) invite link|\b(?:added|removed|left)\b.*$|disappearing messages|is a contact\.?$|blocked this contact|unblocked this contact|changed (?:their|his|her) phone number|changed to \+?\d/i;
const MEDIA_NOTE =
  /^(?:<media omitted>|<attached: [^>]+>|.+\(file attached\)|(?:image|video|audio|sticker|gif|document|contact card) omitted|this message was deleted|you deleted this message|null)$/i;

interface Header {
  format: ChatFormat;
  a: number;
  b: number;
  year: number;
  hour: number;
  minute: number;
  second: number;
  meridiem: string | undefined;
  stamp: string;
  rest: string;
}

function header(line: string): Header | null {
  const clean = line.replace(INVISIBLE, '').replace(/[\u202f\u00a0]/g, ' ');
  const m = IOS.exec(clean) ?? ANDROID.exec(clean);
  if (!m) return null;
  const format: ChatFormat = clean.startsWith('[') ? 'ios' : 'android';
  const n = (i: number) => Number(m[i] ?? 0);
  const year = n(3) < 100 ? 2000 + n(3) : n(3);
  const stamp =
    format === 'ios'
      ? (clean.slice(1, clean.indexOf(']')) ?? '')
      : clean.slice(0, clean.search(/\s[-–]\s/));
  return {
    format,
    a: n(1),
    b: n(2),
    year,
    hour: n(4),
    minute: n(5),
    second: n(6),
    meridiem: m[7],
    stamp: stamp.trim(),
    rest: originalTail(line, (m[8] ?? '').length),
  };
}

/** The end of `line` that holds `visible` visible characters, keeping its invisible marks. */
function originalTail(line: string, visible: number): string {
  let k = line.length;
  for (let seen = 0; k > 0 && seen < visible; k--) {
    if (!/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(line[k - 1] ?? '')) seen++;
  }
  return line.slice(k);
}

function to24(hour: number, meridiem: string | undefined): number {
  if (!meridiem) return hour;
  const pm = /^p|अपराह्न/i.test(meridiem);
  if (hour === 12) return pm ? 12 : 0;
  return pm ? hour + 12 : hour;
}

const pad = (n: number) => String(n).padStart(2, '0');

function localTime(h: Header, order: DateOrder): string | null {
  const [day, month] = order === 'dmy' ? [h.a, h.b] : [h.b, h.a];
  const hour = to24(h.hour, h.meridiem);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || h.minute > 59) return null;
  const date = new Date(Date.UTC(h.year, month - 1, day));
  if (date.getUTCDate() !== day) return null; // 31 April
  return `${h.year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(h.minute)}:${pad(h.second)}`;
}

/** Day first unless a date in the file can only be month first. */
export function dateOrder(pairs: readonly { a: number; b: number }[]): DateOrder {
  if (pairs.some((p) => p.a > 12)) return 'dmy';
  if (pairs.some((p) => p.b > 12)) return 'mdy';
  return 'dmy';
}

/** True when at least two lines start a WhatsApp message (or one, in a one-line text). */
export function looksLikeChat(text: string): boolean {
  let found = 0;
  const lines = text.split(/\r?\n/, 400);
  for (const line of lines) if (header(line) && ++found >= 2) return true;
  return found === 1 && lines.filter((l) => l.trim()).length === 1;
}

export function parseChat(text: string): ParsedChat {
  const lines = text.replace(/^\ufeff/, '').split(/\r\n|\r|\n/);
  const heads: { h: Header; body: string[] }[] = [];
  for (const line of lines) {
    const h = header(line);
    if (h) heads.push({ h, body: [h.rest] });
    else if (heads.length) heads.at(-1)?.body.push(line);
  }
  const order = dateOrder(heads.map(({ h }) => h));
  const formats = heads.map(({ h }) => h.format);
  const ios = formats.filter((f) => f === 'ios').length;
  const format: ChatFormat | null = heads.length
    ? ios > formats.length - ios
      ? 'ios'
      : 'android'
    : null;

  const messages: ChatMessage[] = heads.map(({ h, body }, index) => {
    const raw = body.join('\n').replace(/\s+$/, '');
    // an iPhone note or attachment starts with a direction mark after the name
    const s = SENDER.exec(raw);
    const marked = s ? /^[\u200e\u200f]/.test(s[2] ?? '') : /^[\u200e\u200f]/.test(raw);
    const named = s && !/^https?$/i.test(s[1]?.trim() ?? '');
    const sender = named ? (s[1] ?? '').replace(INVISIBLE, '').trim() : null;
    const content = (named ? (s[2] ?? '') : raw).replace(INVISIBLE, '').trim();
    const media = MEDIA_NOTE.test(content);
    const system = !sender || (marked && !media && SYSTEM_NOTE.test(content));
    return {
      index,
      at: localTime(h, order),
      stamp: h.stamp,
      sender: system ? null : sender,
      text: content,
      system,
      media,
    };
  });
  const senders = [...new Set(messages.flatMap((m) => (m.sender && !m.system ? [m.sender] : [])))];
  return { format, dateOrder: order, messages, senders };
}

/** Messages a person wrote, with words in them: what the engine should read. */
export const readable = (chat: ParsedChat) =>
  chat.messages.filter((m) => !m.system && !m.media && m.text.trim());

/** The first message at or above `threshold` (40, "suspicious"); null if none. */
export function turningPoint(risks: readonly number[], threshold = 40): number | null {
  const i = risks.findIndex((r) => r >= threshold);
  return i < 0 ? null : i;
}

/** The chat as "Name: text" lines, in pieces the engine can take (it reads up to 20,000). */
export function chatChunks(chat: ParsedChat, maxChars = 18_000, maxChunks = 10): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const m of readable(chat)) {
    const line = `${m.sender ?? ''}: ${m.text}`.slice(0, maxChars);
    if (current && current.length + line.length + 1 > maxChars) {
      chunks.push(current);
      if (chunks.length >= maxChunks) return chunks;
      current = '';
    }
    current = current ? `${current}\n${line}` : line;
  }
  if (current) chunks.push(current);
  return chunks;
}

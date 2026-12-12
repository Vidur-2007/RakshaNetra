/**
 * A WhatsApp export as the person saved it: the .txt, or the .zip WhatsApp makes when media is
 * included (iPhone always). Only the chat text inside the zip is decompressed; photos and voice
 * notes in it are left alone.
 */
import { unzipSync } from 'fflate';

/** chats are text; anything bigger is not a chat export */
export const MAX_CHAT_BYTES = 10 * 1024 * 1024;
const DEFLATE = 8;
const STORED = 0;

const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

const decode = (b: Uint8Array) =>
  new TextDecoder('utf-8', { fatal: false }).decode(b).replace(/^\ufeff/, '');

/** `_chat.txt` (iPhone) first, then any other .txt at the top or in one folder. */
function pickChat(names: string[]): string | null {
  const txt = names.filter((n) => /\.txt$/i.test(n) && !n.startsWith('__MACOSX/'));
  return txt.find((n) => /(?:^|\/)_chat\.txt$/i.test(n)) ?? txt[0] ?? null;
}

/**
 * The chat text from the bytes of a .txt or .zip export; null for a zip without a chat, a broken
 * zip, or a chat over 10 MB.
 */
export function readChatExport(bytes: Uint8Array): string | null {
  if (!isZip(bytes)) return bytes.length <= MAX_CHAT_BYTES ? decode(bytes) : null;
  try {
    const names: string[] = [];
    unzipSync(bytes, {
      filter: (f) => {
        names.push(f.name);
        return false;
      },
    });
    const chat = pickChat(names);
    if (!chat) return null;
    const files = unzipSync(bytes, {
      filter: (f) =>
        f.name === chat &&
        f.originalSize <= MAX_CHAT_BYTES &&
        (f.compression === DEFLATE || f.compression === STORED),
    });
    const data = files[chat];
    return data ? decode(data) : null;
  } catch {
    return null;
  }
}

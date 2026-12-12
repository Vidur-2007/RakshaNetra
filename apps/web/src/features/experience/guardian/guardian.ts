/**
 * Family guardian (SPEC_B_EXPERIENCE.md §7): the family safe word in db.guardian (key `safeWord`,
 * written only here), the "pause and ask" message to the guardian contact (kit trustedContact)
 * and the Elder mode link. The safe word never leaves the device and is never put in a message.
 */
import { db } from '@/lib/db';

export const SAFE_WORD_KEY = 'safeWord';
export const MAX_SAFE_WORD = 60;

export async function getSafeWord(): Promise<string | null> {
  try {
    return (await db.guardian.get(SAFE_WORD_KEY))?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSafeWord(word: string): Promise<boolean> {
  const value = word.trim().slice(0, MAX_SAFE_WORD);
  if (!value) return false;
  try {
    await db.guardian.put({ key: SAFE_WORD_KEY, value });
    return true;
  } catch {
    return false;
  }
}

export async function clearSafeWord(): Promise<void> {
  try {
    await db.guardian.delete(SAFE_WORD_KEY);
  } catch {
    // nothing stored
  }
}

/** Dots for the masked view: the length is not revealed. */
export const MASKED = '••••••••';

/**
 * WhatsApp link to a phone number with a message. Ten-digit Indian numbers get the 91 prefix;
 * without a usable number the link opens WhatsApp's own contact picker.
 */
export function whatsappHref(phone: string | undefined, text: string): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  const to = digits.length === 10 ? `91${digits}` : digits.length >= 11 && digits.length <= 15 ? digits : '';
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

/** The kit's ?simple=1 flag turns Elder mode on for whoever opens the link. */
export function elderLink(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/?simple=1`;
}

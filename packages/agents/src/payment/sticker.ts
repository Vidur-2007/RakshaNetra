/**
 * Shop QR sticker guard: a shopkeeper saves their own payment QR once, then checks the sticker on
 * the counter against it. A swapped sticker pays someone else. The saved QR stays on the device.
 */
import { parseUpiUri } from '@akshi/engine';
import { z } from 'zod';

export const SavedShopQrSchema = z.object({
  /** payee UPI ID, lower case */
  vpa: z.string().min(3).max(256),
  /** payee name in the QR, if any */
  name: z.string().max(200).optional(),
  savedAt: z.string(),
});
export type SavedShopQr = z.infer<typeof SavedShopQrSchema>;

export interface ShopQr {
  vpa: string;
  name?: string;
}

/** The payee of a UPI payment QR; null when the QR is not a UPI payment link. */
export function readShopQr(payload: string | null): ShopQr | null {
  if (!payload) return null;
  const upi = parseUpiUri(payload);
  if (!upi.valid || !upi.pa) return null;
  const name = upi.pn?.replace(/\s+/g, ' ').trim();
  return { vpa: upi.pa.trim().toLowerCase(), ...(name ? { name } : {}) };
}

export type StickerCheck =
  | { result: 'same' }
  /** pays a different UPI ID: the sticker may have been replaced */
  | { result: 'different_vpa'; saved: string; sticker: string }
  /** same UPI ID, but the name shown in the QR differs */
  | { result: 'different_name'; saved: string; sticker: string };

const sameName = (a: string, b: string) =>
  a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') ===
  b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function compareSticker(
  saved: Pick<SavedShopQr, 'vpa' | 'name'>,
  sticker: ShopQr,
): StickerCheck {
  if (saved.vpa.toLowerCase() !== sticker.vpa.toLowerCase())
    return { result: 'different_vpa', saved: saved.vpa, sticker: sticker.vpa };
  if (saved.name && sticker.name && !sameName(saved.name, sticker.name))
    return { result: 'different_name', saved: saved.name, sticker: sticker.name };
  return { result: 'same' };
}

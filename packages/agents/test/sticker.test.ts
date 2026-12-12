import { describe, expect, it } from 'vitest';
import { compareSticker, readShopQr, SavedShopQrSchema } from '../src/payment';

const qr = (pa: string, pn?: string) =>
  `upi://pay?pa=${encodeURIComponent(pa)}${pn ? `&pn=${encodeURIComponent(pn)}` : ''}&cu=INR`;

describe('shop QR sticker guard', () => {
  it('reads the payee of a UPI QR', () => {
    expect(readShopQr(qr('Sharma.Kirana@okaxis', '  Sharma   Kirana Store '))).toEqual({
      vpa: 'sharma.kirana@okaxis',
      name: 'Sharma Kirana Store',
    });
    expect(readShopQr(qr('shop@ybl'))).toEqual({ vpa: 'shop@ybl' });
  });

  it('refuses QRs that are not UPI payments', () => {
    expect(readShopQr('https://example.com/menu')).toBeNull();
    expect(readShopQr('upi://pay?pn=NoPayee')).toBeNull();
    expect(readShopQr(null)).toBeNull();
  });

  it('matches the same QR, ignoring case and spacing', () => {
    const saved = { vpa: 'sharma.kirana@okaxis', name: 'Sharma Kirana Store' };
    expect(
      compareSticker(saved, readShopQr(qr('SHARMA.KIRANA@okaxis', 'sharma kirana store'))!),
    ).toEqual({
      result: 'same',
    });
    // a sticker without a name still matches on the UPI ID
    expect(compareSticker(saved, { vpa: 'sharma.kirana@okaxis' })).toEqual({ result: 'same' });
  });

  it('warns when the sticker pays someone else', () => {
    const saved = { vpa: 'sharma.kirana@okaxis', name: 'Sharma Kirana Store' };
    expect(
      compareSticker(saved, readShopQr(qr('sharma.klrana@ybl', 'Sharma Kirana Store'))!),
    ).toEqual({
      result: 'different_vpa',
      saved: 'sharma.kirana@okaxis',
      sticker: 'sharma.klrana@ybl',
    });
  });

  it('notes a changed name on the same UPI ID', () => {
    expect(
      compareSticker(
        { vpa: 'a@ybl', name: 'Sharma Kirana' },
        { vpa: 'a@ybl', name: 'Verma Traders' },
      ),
    ).toMatchObject({ result: 'different_name' });
  });

  it('validates what is read back from storage', () => {
    expect(
      SavedShopQrSchema.safeParse({ vpa: 'a@ybl', savedAt: '2026-12-12T00:00:00Z' }).success,
    ).toBe(true);
    expect(SavedShopQrSchema.safeParse({ vpa: 1 }).success).toBe(false);
  });
});

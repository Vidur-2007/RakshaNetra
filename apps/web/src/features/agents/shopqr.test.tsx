import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { routes } from './index';
import { readSavedQr, SHOP_QR_KEY } from './payment/ShopQrGuard';

const decoded: (string | null)[] = [];
vi.mock('@/lib/qr', () => ({ decodeImageFile: async () => decoded.shift() ?? null }));

beforeAll(() => initI18n());
beforeEach(() => {
  useAppStore.setState({ lang: 'en' });
  safeLocalStorage.removeItem(SHOP_QR_KEY);
  decoded.length = 0;
});

const show = () =>
  render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: ['/payment?tab=shop'] })}
    />,
  );
const picture = () => new File([new Uint8Array([1, 2, 3])], 'qr.png', { type: 'image/png' });
const choose = (label: string) =>
  fireEvent.change(screen.getByLabelText(label, { selector: 'input' }), {
    target: { files: [picture()] },
  });

describe('shop QR sticker guard', () => {
  it('is a tab on /payment', async () => {
    show();
    const tab = await screen.findByRole('tab', { name: 'Shop QR sticker' }, { timeout: 10_000 });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Payment screenshot' })).toBeTruthy();
  });

  it('saves the shop QR on this device, then matches the same sticker', async () => {
    show();
    decoded.push('upi://pay?pa=sharma.kirana@okaxis&pn=Sharma%20Kirana&cu=INR');
    await screen.findByTestId('shop-qr-guard', {}, { timeout: 10_000 });
    choose('Save my shop QR');
    await screen.findByText('sharma.kirana@okaxis');
    expect(readSavedQr()).toMatchObject({ vpa: 'sharma.kirana@okaxis', name: 'Sharma Kirana' });

    decoded.push('upi://pay?pa=SHARMA.KIRANA@okaxis&pn=Sharma%20Kirana');
    choose('Check the sticker on my counter');
    const result = await screen.findByTestId('sticker-result');
    expect(result.textContent).toMatch(/Matches your saved QR/);
  });

  it('warns when the sticker pays someone else, with both UPI IDs', async () => {
    safeLocalStorage.setItem(
      SHOP_QR_KEY,
      JSON.stringify({ vpa: 'sharma.kirana@okaxis', savedAt: '2026-12-12T09:00:00Z' }),
    );
    show();
    decoded.push('upi://pay?pa=sharma.klrana@ybl&pn=Sharma%20Kirana');
    await screen.findByTestId('shop-qr-guard', {}, { timeout: 10_000 });
    choose('Check the sticker on my counter');
    const result = await screen.findByTestId('sticker-result');
    expect(result.textContent).toMatch(/This QR pays someone else/);
    expect(within(result).getByText('sharma.kirana@okaxis')).toBeTruthy();
    expect(within(result).getByText('sharma.klrana@ybl')).toBeTruthy();
  });

  it('says so when the picture has no UPI QR', async () => {
    show();
    decoded.push('https://example.com/menu');
    await screen.findByTestId('shop-qr-guard', {}, { timeout: 10_000 });
    choose('Save my shop QR');
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/not a UPI payment QR/),
    );
    expect(readSavedQr()).toBeNull();
  });
});

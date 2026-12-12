/**
 * Quick Scan accepts a handoff from /check (?h=<id>, docs/SPEC.md §7.4) without changing what it
 * does otherwise: a text runs at once, a message screenshot opens the screenshot flow, an unknown
 * or reloaded id shows the normal input.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createHandoff, takeHandoff } from '@/features/handoff';
import type * as EngineModule from '@/lib/engine';
import type { Lang } from '@/lib/engine';
import { initI18n } from '@/lib/i18n';
import { DEFAULT_PREFS, useAppStore } from '@/lib/store';
import en from '@/locales/en.json';
import { routes } from '@/routes';

// Tesseract cannot run in jsdom: OCR returns a clear reading of a synthetic scam screenshot.
const SHOT_TEXT =
  'Dear Customer, your SBI account will be BLOCKED today due to pending KYC. Update KYC at http://sbi-kyc-update.xyz/verify';
vi.mock('@/lib/engine', async (importOriginal) => ({
  ...(await importOriginal<typeof EngineModule>()),
  ocrImage: async (_image: Blob, langs: Lang[]) => ({
    text: SHOT_TEXT,
    boxes: [{ text: SHOT_TEXT, x: 20, y: 40, w: 680, h: 120, start: 0, end: SHOT_TEXT.length }],
    width: 720,
    height: 1280,
    confidence: 92,
    langs,
  }),
}));

const T = { timeout: 8000 };

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeAll(async () => {
  useAppStore.setState({ ...DEFAULT_PREFS, lang: 'en' });
  await initI18n();
});

describe('Quick Scan with ?h=', () => {
  it('a handed-over text is checked straight away', async () => {
    const id = createHandoff({
      text: 'Your SBI KYC expires today. Update at http://sbi-kyc-update.xyz/verify or your account is blocked',
      source: 'intake',
    });
    const router = open(`/scan?h=${id}`);
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/scan\/.+/), T);
    expect(takeHandoff(id)).toBeUndefined();
  });

  it('a handed-over message screenshot goes through the screenshot flow', async () => {
    const id = createHandoff({
      files: [new File(['png'], 'shot.png', { type: 'image/png' })],
      source: 'intake',
    });
    const router = open(`/scan?h=${id}`);
    await screen.findByText(en.overlay.title, {}, T);
    expect(router.state.location.pathname).toMatch(/^\/scan\/.+/);
  });

  it('an unknown id (page reloaded) shows the normal input', async () => {
    const router = open('/scan?h=gone');
    expect(await screen.findByRole('heading', { level: 1, name: en.page.scan.title }, T)).toBeTruthy();
    expect((screen.getByLabelText(en.scan.inputLabel) as HTMLTextAreaElement).value).toBe('');
    expect(router.state.location.pathname).toBe('/scan');
  });
});

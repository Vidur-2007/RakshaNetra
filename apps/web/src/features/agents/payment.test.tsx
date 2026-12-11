import {
  PAYMENT_CHECK_IDS,
  PaymentScreenshotReportSchema,
  type OcrResult,
  type PaymentScreenshotReport,
} from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/payment-edited.json';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { domAnimation, LazyMotion } from 'motion/react';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHandoff, takeHandoff } from '@/features/handoff';
import i18n, { ensureLang, initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import en from './locales/en.json';
import hi from './locales/hi.json';
import PaymentPage, { PAYMENT_SAMPLES } from './pages/PaymentPage';
import PaymentReportPage from './pages/PaymentReportPage';
import type * as Check from './payment/check';
import { keepReport, resetReports } from './payment/reports';

const checkPayment = vi.hoisted(() => vi.fn<typeof Check.checkPayment>());
vi.mock('./payment/check', () => ({ checkPayment }));

const CONFIRM = 'Confirm the money in your bank app, not in a screenshot.';
const report = PaymentScreenshotReportSchema.parse(fixture);
const picture = (name = 'proof.png', type = 'image/png') => new File(['x'], name, { type });

function show(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/payment', element: <PaymentPage /> },
      { path: '/payment/:id', element: <PaymentReportPage /> },
      { path: '/case/new', element: <p>new case</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <StrictMode>
      <LazyMotion features={domAnimation} strict>
        <RouterProvider router={router} />
      </LazyMotion>
    </StrictMode>,
  );
  return router;
}

beforeAll(async () => {
  await initI18n();
  // jsdom has no object URLs
  URL.createObjectURL = () => 'blob:picture';
  URL.revokeObjectURL = () => undefined;
});
beforeEach(() => {
  useAppStore.setState({ lang: 'en' });
  checkPayment.mockReset().mockResolvedValue(report);
});
afterEach(() => {
  resetReports();
  vi.unstubAllGlobals();
});

describe('/payment', () => {
  it('checks a chosen picture and opens its report', async () => {
    const router = show('/payment');
    const file = picture();
    fireEvent.change(screen.getByTestId('payment-file'), { target: { files: [file] } });
    await waitFor(() => expect(router.state.location.pathname).toBe(`/payment/${report.id}`));
    expect(checkPayment.mock.calls[0]?.[0]).toBe(file);
    expect(checkPayment.mock.calls[0]?.[1]).toBe('en');
  });

  it('checks a dropped picture', async () => {
    const router = show('/payment');
    fireEvent.drop(screen.getByTestId('payment-drop'), { dataTransfer: { files: [picture()] } });
    await waitFor(() => expect(router.state.location.pathname).toBe(`/payment/${report.id}`));
  });

  it('shows the progress of the reading', async () => {
    let progress: (p: number) => void = () => undefined;
    checkPayment.mockImplementation((_f, _l, opts) => {
      progress = opts?.onProgress ?? progress;
      return new Promise<PaymentScreenshotReport>(() => undefined);
    });
    show('/payment');
    fireEvent.change(screen.getByTestId('payment-file'), { target: { files: [picture()] } });
    const bar = await screen.findByRole('progressbar');
    await waitFor(() => expect(checkPayment).toHaveBeenCalled());
    act(() => progress(0.42));
    expect(bar.getAttribute('aria-valuenow')).toBe('42');
  });

  it('refuses other files, and says so when a picture cannot be opened', async () => {
    show('/payment');
    const input = screen.getByTestId('payment-file');
    fireEvent.change(input, { target: { files: [picture('a.pdf', 'application/pdf')] } });
    expect((await screen.findByRole('alert')).textContent).toContain('Choose a picture');
    expect(checkPayment).not.toHaveBeenCalled();
    checkPayment.mockRejectedValue(new Error('broken'));
    fireEvent.change(input, { target: { files: [picture()] } });
    await screen.findByText(en.payment.failed);
    expect(screen.getByTestId('payment-drop')).toBeTruthy();
  });

  it('takes a picture from another page once, and explains a used-up link', async () => {
    const file = picture();
    const h = createHandoff({ files: [file], source: 'intake' });
    const router = show(`/payment?h=${h}`);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/payment/${report.id}`));
    expect(checkPayment).toHaveBeenCalledTimes(1);
    expect(checkPayment.mock.calls[0]?.[0]).toBe(file);
    await act(() => router.navigate(`/payment?h=${h}`));
    expect((await screen.findByRole('alert')).textContent).toBe(en.new.expired);
  });

  it('offers the four samples, labelled as sample data', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response('png', { headers: { 'content-type': 'image/png' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const router = show('/payment');
    expect(screen.getByText('Sample data')).toBeTruthy();
    for (const id of PAYMENT_SAMPLES)
      expect(screen.getByRole('button', { name: en.paymentSample[id] })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Still pending' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/payment/${report.id}`));
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/samples/payments/pending-shown-as-paid.png');
  });

  it('lists earlier checks', async () => {
    await keepReport(report, picture());
    show('/payment');
    const link = await screen.findByRole('link', { name: /edited-amount\.png/ });
    expect(link.getAttribute('href')).toBe(`/payment/${report.id}`);
    expect(link.textContent).toContain('Problems found');
  });
});

describe('/payment/:id', () => {
  const open = async (r: PaymentScreenshotReport = report, file = picture()) => {
    await keepReport(r, file);
    const router = show(`/payment/${r.id}`);
    await screen.findByTestId('payment-outcome');
    return router;
  };

  it('shows the fields, every check with its note, and the closing line', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Problems found');
    expect(screen.getByText('₹5,000')).toBeTruthy();
    expect(screen.getByText('000012345678')).toBeTruthy();
    const rows = [...document.querySelectorAll('[data-check]')];
    expect(rows.map((r) => r.getAttribute('data-check')).sort()).toEqual(
      [...PAYMENT_CHECK_IDS].sort(),
    );
    // the problems come first
    expect(rows.slice(0, 2).map((r) => r.getAttribute('data-result'))).toEqual(['fail', 'fail']);
    for (const c of report.checks) expect(screen.getByText(c.note!)).toBeTruthy();
    expect(screen.getByText(CONFIRM)).toBeTruthy();
    expect(screen.getByText('Sample data')).toBeTruthy();
  });

  it.each(['no_issues_found', 'unreadable'] as const)(
    'ends with the bank app for %s too, and promises nothing',
    async (outcome) => {
      const checks = outcome === 'unreadable' ? [] : report.checks.slice(0, 1);
      await open({ ...report, outcome, checks });
      expect(screen.getByText(en.paymentHint[outcome])).toBeTruthy();
      expect(screen.getByText(CONFIRM)).toBeTruthy();
      expect(document.body.textContent).not.toMatch(/\b(?:safe|genuine|fake|real payment)\b/i);
    },
  );

  it('writes the notes in the chosen language', async () => {
    useAppStore.setState({ lang: 'hi' });

    await ensureLang('hi');
    await act(async () => void (await i18n.changeLanguage('hi')));
    await open();
    expect(screen.getByText(hi.findings.note.AMOUNT_CONSISTENT.fail)).toBeTruthy();
    expect(screen.getByText(hi.payment.confirm)).toBeTruthy();
    await act(async () => void (await i18n.changeLanguage('en')));
  });

  it('hands the picture to a new case', async () => {
    const file = picture();
    const router = await open(report, file);
    fireEvent.click(screen.getByRole('button', { name: 'Add to a case' }));
    await screen.findByText('new case');
    const h = new URLSearchParams(router.state.location.search).get('h');
    expect(takeHandoff(h)?.files).toEqual([file]);
  });

  it('says when a check is not on this device', async () => {
    show('/payment/unknown');
    await screen.findByText(en.payment.missingTitle);
  });
});

describe('sample receipts', () => {
  it('has a picture and a samples.json entry for every chip', async () => {
    const folder = '../../../public/samples/payments/';
    const pictures = import.meta.glob('../../../public/samples/payments/*.png');
    const texts = import.meta.glob<string>('../../../public/samples/payments/*.json', {
      query: '?raw',
      import: 'default',
    });
    const raw = await texts[`${folder}samples.json`]!();
    const { samples } = JSON.parse(raw) as { samples: { id: string; file: string }[] };
    expect(samples.map((s) => s.id)).toEqual([...PAYMENT_SAMPLES]);
    expect(Object.keys(pictures).sort()).toEqual(samples.map((s) => folder + s.file).sort());
  });
});

describe('checkPayment', () => {
  const RECEIPT =
    'SamplePay\nPayment successful\n₹500\nPaid to\nAsha General Store\n10 Dec 2026, 09:41 pm\nUTR 000012345678';
  const ocr = (text: string, langs: OcrResult['langs']): OcrResult => ({
    text,
    confidence: 90,
    langs,
    width: 780,
    height: 1520,
    boxes: [],
  });
  const run = async (texts: Record<string, string>, lang: 'en' | 'hi') => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('no pictures here')));
    const real = await vi.importActual<typeof Check>('./payment/check');
    const readText = vi.fn<Check.ReadText>(async (_f, langs) =>
      ocr(texts[langs.join()] ?? '', langs),
    );
    const r = await real.checkPayment(picture(), lang, { readText });
    return {
      report: PaymentScreenshotReportSchema.parse(r),
      read: readText.mock.calls.map(([, langs]) => langs.join()),
    };
  };

  it('reads in English first, and stops there when the fields are found', async () => {
    const { report: r, read } = await run({ en: RECEIPT }, 'hi');
    expect(read).toEqual(['en']);
    expect(r.outcome).toBe('no_issues_found');
    expect(r.fields).toMatchObject({ amount: 500, utr: '000012345678' });
    expect(r.evidence).toMatchObject({ kind: 'payment_screenshot', label: 'proof.png' });
    expect(r.evidence.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("uses the person's language when it reads more, and only then", async () => {
    const hindi = 'पेमेंट सफल\n₹५००\nप्राप्तकर्ता\nआशा स्टोर\n१० दिसंबर २०२६\nUTR ००००१२३४५६७८';
    const better = await run({ en: 'noise noise noise noise', 'hi,en': hindi }, 'hi');
    expect(better.read).toEqual(['en', 'hi,en']);
    expect(better.report.fields).toMatchObject({ amount: 500, payee: 'आशा स्टोर' });
    const worse = await run({ en: 'Payment successful\n₹500 only', 'hi,en': 'शोर' }, 'hi');
    expect(worse.report.fields.amount).toBe(500);
  });

  it('claims nothing about editing without the media checks', async () => {
    const { report: r } = await run({ en: RECEIPT }, 'en');
    for (const id of ['EDITED_REGION', 'METADATA'])
      expect(r.checks.find((c) => c.id === id)?.result).toBe('unknown');
  });
});

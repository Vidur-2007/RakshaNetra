import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MotionConfig } from 'motion/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createHandoff, takeHandoff, type HandoffInput } from '@/features/handoff';
import { initI18n } from '@/lib/i18n';
import type * as Qr from '@/lib/qr';
import type * as SampleShots from '@/lib/sampleShots';
import en from '../locales/en.json';
import CheckPage from './CheckPage';

// sample screenshots are fetched in the browser; here they are a tiny PNG file
vi.mock('@/lib/sampleShots', async (orig) => ({
  ...(await orig<typeof SampleShots>()),
  loadSampleShot: async () => new File(['png'], 'sms-kyc-en.png', { type: 'image/png' }),
}));
// no QR code in any test picture (jsdom has no canvas)
vi.mock('@/lib/qr', async (orig) => ({
  ...(await orig<typeof Qr>()),
  decodeImageFile: async () => null,
}));

beforeAll(async () => {
  await initI18n();
});

/** Target routes record where they were opened and what handoff they found. */
const seen: { path: string; handoff: HandoffInput | undefined }[] = [];
function Target() {
  const loc = useLocation();
  const h = new URLSearchParams(loc.search).get('h');
  if (!seen.some((s) => s.path === loc.pathname + loc.search)) {
    seen.push({ path: loc.pathname + loc.search, handoff: takeHandoff(h) });
  }
  return <p>target {loc.pathname}</p>;
}

function open(entry: string) {
  seen.length = 0;
  const router = createMemoryRouter(
    [
      { path: '/check', element: <CheckPage /> },
      ...['/scan', '/case/new', '/voice', '/media', '/payment', '/modules/qr-link', '/modules/email-auth'].map(
        (path) => ({ path, element: <Target /> }),
      ),
    ],
    { initialEntries: [entry] },
  );
  render(
    <MotionConfig reducedMotion="always">
      <RouterProvider router={router} />
    </MotionConfig>,
  );
  return router;
}

const box = () => screen.getByLabelText(en.check.inputLabel) as HTMLTextAreaElement;

describe('/check', () => {
  it('renders the input, the tools, the samples and the privacy line', () => {
    open('/check');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(en.check.title);
    for (const label of [en.check.paste, en.check.camera, en.check.scanQr, en.check.upload]) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: en.check.sample.case })).toBeTruthy();
    expect(screen.getByText(en.check.privacy)).toBeTruthy();
    expect((screen.getByRole('button', { name: en.check.go }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('one text → Quick Scan with a handoff the page can take', async () => {
    const router = open('/check');
    fireEvent.change(box(), { target: { value: 'Your KYC expires today, update now' } });
    fireEvent.click(screen.getByRole('button', { name: en.check.go }));
    await screen.findByText('target /scan');
    expect(router.state.location.search).toMatch(/^\?h=/);
    expect(seen[0]!.handoff).toEqual({ text: 'Your KYC expires today, update now', source: 'intake' });
  });

  it('raw email headers → Email check', async () => {
    open('/check');
    fireEvent.change(box(), { target: { value: 'Received: from x\nAuthentication-Results: spf=fail' } });
    fireEvent.click(screen.getByRole('button', { name: en.check.go }));
    await screen.findByText('target /modules/email-auth');
    expect(seen[0]!.handoff?.text).toContain('Authentication-Results');
  });

  it('?text= prefills and starts the check at once (browser extension)', async () => {
    const router = open('/check?text=' + encodeURIComponent('Pay the fine at http://cbi.example/x'));
    await screen.findByText('target /scan');
    expect(router.state.location.search).toMatch(/^\?h=/);
    expect(seen[0]!.handoff).toEqual({ text: 'Pay the fine at http://cbi.example/x', source: 'extension' });
  });

  it('?url= with a upi:// payload opens QR & links', async () => {
    const router = open('/check?url=' + encodeURIComponent('upi://pay?pa=fine@paytm&am=4900'));
    await screen.findByText('target /modules/qr-link');
    expect(router.state.location.search).toContain('value=upi');
  });

  it('?h= puts a handoff back in the box without leaving the page', async () => {
    const id = createHandoff({ text: 'handed over', source: 'share' });
    open(`/check?h=${id}`);
    await waitFor(() => expect(box().value).toBe('handed over'));
    expect(takeHandoff(id)).toBeUndefined();
  });

  it('an uploaded voice note → Voice check', async () => {
    open('/check');
    const input = document.querySelector('input[type=file][multiple]') as HTMLInputElement;
    const note = new File(['ogg'], 'note.ogg', { type: 'audio/ogg' });
    await act(async () => {
      fireEvent.change(input, { target: { files: [note] } });
    });
    expect(await screen.findByText('note.ogg')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: en.check.go }));
    await screen.findByText('target /voice');
    expect(seen[0]!.handoff?.files).toEqual([note]);
  });

  it('a picture asks what it is; "Payment screenshot" → payment checker', async () => {
    open('/check');
    const input = document.querySelector('input[type=file][multiple]') as HTMLInputElement;
    const shot = new File(['png'], 'paid.png', { type: 'image/png' });
    await act(async () => {
      fireEvent.change(input, { target: { files: [shot] } });
    });
    await screen.findByText(en.check.whatPicture);
    fireEvent.click(screen.getByRole('radio', { name: en.check.kind.payment_shot }));
    fireEvent.click(screen.getByRole('button', { name: en.check.go }));
    await screen.findByText('target /payment');
    expect(seen[0]!.handoff?.files).toEqual([shot]);
  });

  it('the whole-case sample (Sample data) → Investigate everything → a new Case File', async () => {
    open('/check');
    fireEvent.click(screen.getByRole('button', { name: en.check.sample.case }));
    const go = await screen.findByRole('button', { name: en.check.goCase });
    expect(screen.getAllByText(en.check.sampleBadge).length).toBeGreaterThanOrEqual(3);
    await waitFor(() => expect((go as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(go);
    await screen.findByText('target /case/new');
    const h = seen[0]!.handoff!;
    expect(h.text).toContain('digital arrest');
    expect(h.text).toContain('upi://pay');
    expect(h.files?.map((f) => f.name)).toEqual(['sms-kyc-en.png']);
  });

  it('refuses files it cannot check, with a message', async () => {
    open('/check');
    const input = document.querySelector('input[type=file][multiple]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File(['%PDF'], 'bill.pdf', { type: 'application/pdf' })] } });
    });
    expect(await screen.findByText(en.check.unsupported.replace('{{name}}', 'bill.pdf'))).toBeTruthy();
  });
});

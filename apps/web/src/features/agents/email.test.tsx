import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { domAnimation, LazyMotion } from 'motion/react';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHandoff } from '@/features/handoff';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { EMAIL_SAMPLES } from './email/samples';
import en from './locales/en.json';
import EmailAuthPage from './pages/EmailAuthPage';

const fetchMock = vi.fn<typeof fetch>();

function show(path = '/modules/email-auth') {
  const router = createMemoryRouter([{ path: '/modules/email-auth', element: <EmailAuthPage /> }], {
    initialEntries: [path],
  });
  // the page reads ?h= from the address bar, as after a real navigation
  window.history.replaceState(null, '', path);
  render(
    <StrictMode>
      <LazyMotion features={domAnimation} strict>
        <RouterProvider router={router} />
      </LazyMotion>
    </StrictMode>,
  );
}

const outcome = async () =>
  (await screen.findByTestId('email-result'))
    .querySelector('[data-outcome]')
    ?.getAttribute('data-outcome');
const results = () =>
  [...document.querySelectorAll('[data-method]')].map(
    (r) => `${r.getAttribute('data-method')}:${r.getAttribute('data-result')}`,
  );

beforeAll(() => initI18n());
beforeEach(() => {
  useAppStore.setState({ lang: 'en', online: true, aiOptIn: false });
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('/modules/email-auth', () => {
  it('flags the spoofed sample without looking up its made-up domain', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: en.emailAuthSample.spoof }));
    expect(await outcome()).toBe('problems');
    expect(results()).toEqual(['spf:fail', 'dkim:none', 'dmarc:fail']);
    expect(
      screen.getByText('The sender name uses a known brand, but the address is not theirs'),
    ).toBeTruthy();
    expect(screen.getByText('Sample data')).toBeTruthy();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/api/intel/dns'))).toBe(
      false,
    );
  });

  it("reads the sender domain's DMARC policy when online", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).startsWith('/api/intel/dns')
        ? Response.json({ domain: 'sbi.co.in', spf: null, dmarc: 'v=DMARC1; p=none', mx: true })
        : new Response(null, { status: 404 }),
    );
    show();
    const box = screen.getByLabelText(en.emailAuth.inputLabel);
    fireEvent.change(box, {
      target: {
        value: 'Authentication-Results: mx.x.example; dmarc=pass\nFrom: SBI <a@sbi.co.in>',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: en.emailAuth.check }));
    await screen.findByText(en.emailAuthPolicy.none);
    expect(await outcome()).toBe('notes');
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/intel/dns?domain=sbi.co.in');
  });

  it('looks nothing up offline, and says what it could not check', async () => {
    useAppStore.setState({ online: false });
    show();
    fireEvent.change(screen.getByLabelText(en.emailAuth.inputLabel), {
      target: { value: 'From: Ravi <ravi@mail.example.com>\nSubject: hi' },
    });
    fireEvent.click(screen.getByRole('button', { name: en.emailAuth.check }));
    expect(await outcome()).toBe('unchecked');
    expect(screen.getByText(en.emailAuthPolicy.unknown)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('takes an email from another page, as text or as a saved file', async () => {
    const h = createHandoff({ text: EMAIL_SAMPLES.signed, source: 'intake' });
    show(`/modules/email-auth?h=${h}`);
    expect(await outcome()).toBe('confirmed');
    expect(document.body.textContent).toContain(
      'It came from shop.example. That does not tell you whether shop.example is who you think',
    );
  });

  it('opens a saved .eml file', async () => {
    show();
    const file = new File([EMAIL_SAMPLES.spoof], 'kyc.eml', { type: 'message/rfc822' });
    await act(async () => {
      fireEvent.change(screen.getByTestId('email-file'), { target: { files: [file] } });
    });
    await waitFor(async () => expect(await outcome()).toBe('problems'));
  });
});

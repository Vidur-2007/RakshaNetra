import { loadApk } from '@akshi/agents';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { domAnimation, LazyMotion } from 'motion/react';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createHandoff } from '@/features/handoff';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import en from './locales/en.json';
import ApkPage from './pages/ApkPage';

function show(path = '/modules/apk') {
  const router = createMemoryRouter([{ path: '/modules/apk', element: <ApkPage /> }], {
    initialEntries: [path],
  });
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
  (await screen.findByTestId('apk-result', {}, { timeout: 5000 }))
    .querySelector('[data-outcome]')
    ?.getAttribute('data-outcome');

const upload = (file: File) =>
  fireEvent.change(screen.getByTestId('apk-file'), { target: { files: [file] } });

let sampleApk: Awaited<ReturnType<typeof loadApk>>['sampleApk'];

beforeAll(async () => {
  initI18n();
  ({ sampleApk } = await loadApk());
});
beforeEach(() => useAppStore.setState({ lang: 'en' }));
afterEach(() => window.history.replaceState(null, '', '/'));

describe('/modules/apk', () => {
  it('explains the made-up sample app, watched permissions and services first', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: en.apk.sample }));
    expect(await outcome()).toBe('watched');
    const watched = screen.getByTestId('apk-watched');
    expect(watched.textContent).toContain(en.apkPerm.READ_SMS.title);
    expect(watched.textContent).toContain(en.apkPerm.READ_SMS.why);
    expect(watched.textContent).toContain('android.permission.SYSTEM_ALERT_WINDOW');
    expect(watched.textContent).not.toContain('INTERNET');
    const services = screen.getByTestId('apk-services');
    expect(services.textContent).toContain(en.apkService.accessibility.title);
    expect(services.textContent).toContain('.OtpListener');
    expect(screen.getByTestId('apk-other').textContent).toContain('android.permission.INTERNET');
    expect(screen.getAllByText('Sample data').length).toBeGreaterThan(1);
    expect(document.body.textContent).not.toMatch(/\bsafe\b/i);
  });

  it('reads a chosen file', async () => {
    show();
    const bytes = sampleApk({
      package: 'com.example.notes',
      permissions: ['android.permission.CAMERA'],
    });
    upload(new File([bytes], 'notes.apk'));
    expect(await outcome()).toBe('none_watched');
    expect(screen.getByText('com.example.notes')).toBeTruthy();
    expect(screen.getByText('notes.apk')).toBeTruthy();
    expect(screen.queryByTestId('apk-watched')).toBeNull();
  });

  it('names the problem with a file that is not an app', async () => {
    show();
    upload(new File(['hello'], 'photo.jpg'));
    const problem = await screen.findByTestId('apk-problem', {}, { timeout: 5000 });
    expect(problem.getAttribute('data-problem')).toBe('not_zip');
    expect(problem.textContent).toContain(en.apkProblem.not_zip);
  });

  it('refuses a file over 100 MB without reading it', async () => {
    show();
    const big = new File(['x'], 'big.apk');
    Object.defineProperty(big, 'size', { value: 100 * 1024 * 1024 + 1 });
    Object.defineProperty(big, 'arrayBuffer', {
      value: () => {
        throw new Error('read');
      },
    });
    upload(big);
    await waitFor(() =>
      expect(screen.getByTestId('apk-problem').getAttribute('data-problem')).toBe('too_big'),
    );
  });

  it('takes a file handed over with ?h=', async () => {
    const id = createHandoff({ files: [new File([sampleApk()], 'handed.apk')], source: 'intake' });
    show(`/modules/apk?h=${id}`);
    expect(await outcome()).toBe('watched');
    expect(screen.getByText('handed.apk')).toBeTruthy();
  });
});

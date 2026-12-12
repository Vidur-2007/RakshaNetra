import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { routes } from './index';
import { CALLER_SAMPLE, checkCaller } from './pages/CallerPage';

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en' }));

const show = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

describe('caller and SMS sender check', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    const link = within(tools).getByRole('link', { name: /Check a caller or SMS sender/ });
    expect(link.getAttribute('href')).toBe('/case/caller');
  });

  it('flags the sample and cites a source for each rule', async () => {
    show('/case/caller');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Use a sample' }, { timeout: 10_000 }),
    );
    expect(screen.getByText('Sample data')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Check the sender' }));
    const results = await screen.findByTestId('caller-results', {}, { timeout: 20_000 });
    expect(results.textContent).toMatch(/SMS header SBIBNK, promotional \(-P\)/);
    expect(results.textContent).toMatch(/promotional SMS asks/);
    expect(results.textContent).toMatch(/ordinary mobile number/);
    const why = within(results).getAllByRole('link', { name: /Why/ });
    expect(why.length).toBeGreaterThanOrEqual(2);
    for (const a of why) expect(a.getAttribute('href')).toMatch(/^https:\/\//);
  }, 30_000);

  it('works on a number alone, offline', async () => {
    const r = await checkCaller('1600-123-456', 'call', '', 'en');
    expect(r.reading.number?.kind).toBe('service');
    expect(r.findings.map((f) => f.id)).toEqual(['india.service_number']);
    const s = await checkCaller(CALLER_SAMPLE.sender, 'sms', CALLER_SAMPLE.text, 'en');
    expect(s.findings.map((f) => f.id)).toContain('india.promo_header_sensitive');
  }, 30_000);
});

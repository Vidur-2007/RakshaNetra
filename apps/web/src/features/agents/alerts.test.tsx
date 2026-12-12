import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { routes } from './index';

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en', online: false }));
afterEach(() => vi.restoreAllMocks());

const show = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};

const FEED = {
  items: [
    {
      source: 'sebi',
      title: 'Caution to investors about trading apps (sample)',
      url: 'https://www.sebi.gov.in/media/press-releases/sample.html',
      date: '2026-12-10T18:30:00.000Z',
    },
  ],
  failed: ['rbi'],
  fetchedAt: '2026-12-12T00:00:00.000Z',
};

describe('Official alerts', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Official alerts/ })
        .getAttribute('href'),
    ).toBe('/case/alerts');
  });

  it('offline: says so and still lists the official channels', async () => {
    show('/case/alerts');
    const feed = await screen.findByTestId('alerts-feed', {}, { timeout: 10_000 });
    expect(feed.textContent).toMatch(/You are offline/);
    expect(screen.getByRole('link', { name: /PIB Fact Check/ }).getAttribute('href')).toBe(
      'https://factcheck.pib.gov.in/',
    );
  });

  it("online: shows each title linked to the regulator's page and names a feed that failed", async () => {
    useAppStore.setState({ online: true });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(FEED)));
    show('/case/alerts');
    const link = await screen.findByRole(
      'link',
      { name: /Caution to investors/ },
      { timeout: 10_000 },
    );
    expect(link.getAttribute('href')).toBe(FEED.items[0]!.url);
    expect(screen.getByTestId('alerts-feed').textContent).toMatch(
      /Could not read Reserve Bank of India this time/,
    );
  });

  it('drops an answer whose link leaves the regulator site', async () => {
    useAppStore.setState({ online: true });
    const bad = { ...FEED, items: [{ ...FEED.items[0]!, url: 'https://evil.example/x' }] };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(bad)));
    show('/case/alerts');
    expect(
      await screen.findByText(/could not be read just now/, {}, { timeout: 10_000 }),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Caution to investors/ })).toBeNull();
  });
});

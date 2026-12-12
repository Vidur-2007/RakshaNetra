import { lookalikeDomains, type LookalikesResponse } from '@akshi/agents';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { routes } from './index';

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en', online: true }));
afterEach(() => vi.unstubAllGlobals());

const show = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};

function answer(): LookalikesResponse {
  const names = lookalikeDomains('paytm.com');
  return {
    domain: 'paytm.com',
    checkedAt: '2026-12-12T12:00:00.000Z',
    total: names.length,
    checked: names.length,
    partial: false,
    lookalikes: names.map((n) => ({
      ...n,
      resolves: n.domain === 'paytm.in' || n.domain === 'payytm.com',
      ...(n.domain === 'payytm.com' ? { ageDays: 6, registered: '2026-12-06T00:00:00Z' } : {}),
    })),
  };
}

describe('look-alike hunter', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Find look-alike websites/ })
        .getAttribute('href'),
    ).toBe('/case/lookalikes');
  });

  it('lists live look-alikes, youngest first, and checks one as a link in a case', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => Response.json(answer()));
    vi.stubGlobal('fetch', fetchMock);
    const router = show('/case/lookalikes');
    fireEvent.change(await screen.findByLabelText('The real website', {}, { timeout: 10_000 }), {
      target: { value: 'paytm.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Find look-alikes' }));
    const results = await screen.findByTestId('lookalike-results');
    expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/intel/lookalikes?domain=paytm.com');
    expect(results.textContent).toMatch(/2 of \d+ look-alikes of paytm\.com exist right now/);
    const live = within(results).getAllByRole('listitem').slice(0, 2);
    expect(live[0]!.textContent).toMatch(/payytm\.com.*Registered 6 days ago/);
    expect(live[1]!.textContent).toMatch(/paytm\.in.*Age unknown/);
    fireEvent.click(within(live[0]!).getByRole('button', { name: 'Check this link' }));
    expect(router.state.location.pathname).toBe('/case/new');
    expect(router.state.location.search).toMatch(/^\?h=/);
  });

  it('offline, still lists the names to watch for', async () => {
    useAppStore.setState({ online: false });
    show('/case/lookalikes');
    fireEvent.change(await screen.findByLabelText('The real website', {}, { timeout: 10_000 }), {
      target: { value: 'https://www.sbi.co.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Find look-alikes' }));
    const names = await screen.findByTestId('lookalike-names');
    expect(names.textContent).toMatch(/You are offline/);
    expect(names.textContent).toMatch(/Look-alikes of sbi\.co\.in/);
  });
});

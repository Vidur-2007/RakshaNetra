import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { routes } from './index';

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en', online: false }));

const show = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};

describe('SMS inbox triage', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Sort an SMS inbox/ })
        .getAttribute('href'),
    ).toBe('/case/sms-triage');
  });

  it('ranks the sample inbox offline, filters it, and opens a message as a case', async () => {
    const router = show('/case/sms-triage');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Try a sample inbox' }, { timeout: 10_000 }),
    );
    const results = await screen.findByTestId('sms-results', {}, { timeout: 10_000 });
    expect(results.textContent).toMatch(/10 messages checked, \d+ with warning signs/);
    expect(results.textContent).toMatch(/Sample/);

    const rows = () => [
      ...screen.getByTestId('sms-top').querySelectorAll<HTMLElement>(':scope > li'),
    ];
    const all = rows();
    expect(all.length).toBeGreaterThan(3);
    expect(all.map((r) => r.getAttribute('data-sms'))).not.toContain(null);
    // The sent message (type 2) is never listed.
    expect(screen.queryByText('Ok, drive safe.')).toBeNull();

    fireEvent.click(within(results).getByRole('radio', { name: 'Scam' }));
    for (const r of rows()) expect(r.textContent).toMatch(/Scam/);

    fireEvent.click(within(results).getByRole('radio', { name: 'All' }));
    fireEvent.click(within(results).getByRole('checkbox', { name: /sender or payee warnings/ }));
    const senders = rows().map((r) => r.getAttribute('data-sms'));
    expect(senders).toContain('1401234567');
    expect(senders).not.toContain('JM-ZOMATO-S');

    fireEvent.click(within(rows()[0]!).getByRole('button', { name: 'Open as a case' }));
    expect(router.state.location.pathname).toBe('/case/new');
    expect(router.state.location.search).toMatch(/^\?h=/);
  });

  it('says so when the file is not an SMS backup', async () => {
    show('/case/sms-triage');
    const input = await screen.findByLabelText(
      'Choose an SMS backup (.xml)',
      {},
      { timeout: 10_000 },
    );
    const file = new File(['<html><body>hello</body></html>'], 'page.xml', { type: 'text/xml' });
    fireEvent.change(input, { target: { files: [file] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /not an SMS Backup & Restore XML file/,
    );
  });
});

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

describe('Office attachment check', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Check a PDF, Word, Excel or PowerPoint file/ })
        .getAttribute('href'),
    ).toBe('/case/office');
  });

  it('reads the sample offline and names what it found, without calling it safe', async () => {
    show('/case/office');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Try a sample file' }, { timeout: 10_000 }),
    );
    const results = await screen.findByTestId('office-results', {}, { timeout: 10_000 });
    expect(results.textContent).toMatch(/2 warning signs found/);
    expect(results.textContent).toMatch(/Sample/);
    expect(results.textContent).toMatch(/Contains macros/);
    expect(results.textContent).toMatch(/Loads a template or page from the internet/);
    expect(results.textContent).not.toMatch(/\bsafe\b/i);
  });
});

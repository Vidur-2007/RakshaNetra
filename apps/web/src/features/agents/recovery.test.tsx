import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { routes } from './index';
import { RECOVERY_KEY } from './pages/RecoveryPage';

beforeAll(() => initI18n());
beforeEach(() => {
  useAppStore.setState({ lang: 'en', online: false });
  safeLocalStorage.removeItem(RECOVERY_KEY);
});

const show = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};

describe('Recovery steps', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Lost money\? Recovery steps/ })
        .getAttribute('href'),
    ).toBe('/case/recovery');
  });

  it('lists 1930 first, and keeps a ticked step on this device', async () => {
    show('/case/recovery');
    const list = await screen.findByTestId('recovery-steps', {}, { timeout: 10_000 });
    const first = list.querySelector('li');
    expect(first?.getAttribute('data-step')).toBe('call_1930');
    expect(within(list).getAllByRole('link', { name: /source/i }).length).toBe(7);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Call 1930' }));
    const stored = JSON.parse(safeLocalStorage.getItem(RECOVERY_KEY) ?? '{}') as {
      done?: Record<string, string>;
    };
    expect(Object.keys(stored.done ?? {})).toEqual(['call_1930']);
    expect(list.querySelector('li:last-child')?.getAttribute('data-step')).toBe('call_1930');
  });
});

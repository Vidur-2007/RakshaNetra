import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { routes } from './index';
import { CHECKUP_KEY } from './pages/CheckupPage';

beforeAll(() => initI18n());
beforeEach(() => {
  useAppStore.setState({ lang: 'en', online: false });
  safeLocalStorage.removeItem(CHECKUP_KEY);
});

const show = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};

describe('Security checkup', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Security checkup/ })
        .getAttribute('href'),
    ).toBe('/case/checkup');
  });

  it('counts the protections answered yes, keeps the answers on the device and never says safe', async () => {
    show('/case/checkup');
    const result = await screen.findByTestId('checkup-result', {}, { timeout: 10_000 });
    expect(result.textContent).toMatch(/0 of 8 protections on/);
    const wa = screen.getByRole('group', { name: /WhatsApp two-step verification/ });
    fireEvent.click(within(wa).getByRole('radio', { name: 'Yes' }));
    expect(result.textContent).toMatch(/1 of 8 protections on \(15 of 100/);
    expect(result.textContent).toMatch(/Do these next/);
    expect(JSON.parse(safeLocalStorage.getItem(CHECKUP_KEY) ?? '{}').answers).toEqual({
      whatsapp_2sv: 'yes',
    });
    expect(screen.getAllByRole('link', { name: /^Why/ }).length).toBe(6);
    // "safe word" is the family code word, which the truth rules allow
    expect(result.textContent).not.toMatch(/\bsafe\b(?! word)/i);
  });
});

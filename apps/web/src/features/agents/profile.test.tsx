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

describe('Social profile check', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Is this social profile who it claims to be\?/ })
        .getAttribute('href'),
    ).toBe('/case/profile');
  });

  it('explains each ticked sign and never calls the profile real or safe', async () => {
    show('/case/profile');
    const result = await screen.findByTestId('profile-result', {}, { timeout: 10_000 });
    expect(result.textContent).toMatch(/not proof the profile is real/);
    fireEvent.click(screen.getByRole('checkbox', { name: /asked for money/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /already friends/ }));
    expect(result.textContent).toMatch(/Many warning signs \(2\)/);
    expect(result.textContent).toMatch(/never share an OTP/);
    expect(result.textContent).not.toMatch(/\bsafe\b/i);
  });
});

import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { routes } from './index';
import { LAB_SAMPLE, runLab } from './pages/RobustnessPage';

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en' }));

const show = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

describe('robustness lab', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' });
    const link = within(tools).getByRole('link', { name: /Robustness lab/ });
    expect(link.getAttribute('href')).toBe('/case/robustness');
    expect(within(tools).getByRole('link', { name: /Check a WhatsApp chat/ })).toBeTruthy();
  });

  it('checks 30 disguises of the sample and lists the ones it missed', async () => {
    show('/case/robustness');
    fireEvent.click(await screen.findByRole('button', { name: 'Use a sample message' }));
    expect(screen.getByText('Sample data')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Make 30 disguises and check them' }));
    const results = await screen.findByTestId('lab-results', {}, { timeout: 20_000 });
    expect(results.textContent).toMatch(/of 30 disguises still reached/);
  }, 30_000);

  it('runs offline, the same way every time', async () => {
    const a = await runLab(LAB_SAMPLE, 'en');
    const b = await runLab(LAB_SAMPLE, 'en');
    expect(a.run.total).toBe(30);
    expect(a.original).toBeGreaterThanOrEqual(40);
    expect(b).toEqual(a);
  }, 30_000);
});

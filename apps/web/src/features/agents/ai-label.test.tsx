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

describe('AI labels in an image file', () => {
  it('is reached from the Tools section on /case', async () => {
    show('/case');
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    expect(
      within(tools)
        .getByRole('link', { name: /Does this image say it was made with AI\?/ })
        .getAttribute('href'),
    ).toBe('/case/ai-label');
  });

  it('reads the sample, cites the source and points to the image check', async () => {
    show('/case/ai-label');
    fireEvent.click(
      await screen.findByRole('button', { name: /Try a sample image/ }, { timeout: 10_000 }),
    );
    const results = await screen.findByTestId('ai-label-results', {}, { timeout: 10_000 });
    expect(results.textContent).toMatch(/holds the settings used to make it with AI/);
    expect(results.textContent).not.toMatch(/police officer/);
    expect(within(results).getByRole('link', { name: /^Why/ }).getAttribute('href')).toContain(
      'stable-diffusion-webui',
    );
    expect(
      within(results).getByRole('link', { name: 'Open the image check' }).getAttribute('href'),
    ).toBe('/media');
    expect(results.textContent).not.toMatch(/\b(?:safe|fake|genuine|authentic)\b/i);
  });
});

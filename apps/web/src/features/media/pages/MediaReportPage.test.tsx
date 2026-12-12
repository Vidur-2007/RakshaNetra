import mediaAiPortrait from '@akshi/contracts/fixtures/snow/media-ai-portrait.json';
import type { MediaReport } from '@akshi/contracts';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import type * as Store from '../lib/store';
import MediaReportPage from './MediaReportPage';

const fixture = mediaAiPortrait as MediaReport;

vi.mock('../lib/store', async (orig) => ({
  ...(await orig<typeof Store>()),
  getMediaReport: async (id: string) => (id === fixture.id ? fixture : undefined),
  getMediaEvidenceBlob: async () => undefined,
}));

beforeAll(async () => {
  await initI18n();
});

function show(id: string) {
  return render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: '/media/:id', element: <MediaReportPage /> }],
        { initialEntries: [`/media/${id}`] },
      )}
    />,
  );
}

describe('MediaReportPage', () => {
  it('renders a saved report, its level and its signals', async () => {
    show(fixture.id);
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Media Lab');
    expect(await screen.findByText('Strong concerns')).toBeTruthy();
    expect(screen.getByText(fixture.signals[0]!.note)).toBeTruthy();
  });

  it('shows a not-found state for an unknown id, without hanging', async () => {
    show('no-such-report');
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Media Lab');
    expect(await screen.findByText(/not found/i)).toBeTruthy();
  });
});

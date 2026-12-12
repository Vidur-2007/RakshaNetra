import type { MediaReport } from '@akshi/contracts';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createHandoff } from '@/features/handoff';
import { initI18n } from '@/lib/i18n';
import MediaLabPage from './MediaLabPage';

const fixtureReport: MediaReport = {
  id: 'r1',
  createdAt: new Date().toISOString(),
  evidence: {
    id: 'e1',
    kind: 'image',
    label: 'photo.jpg',
    sha256: '0'.repeat(64),
    capturedAt: new Date().toISOString(),
    sizeBytes: 10,
    mime: 'image/jpeg',
  },
  kind: 'image',
  available: true,
  width: 100,
  height: 100,
  durationSec: null,
  exif: {},
  c2pa: { present: false, valid: null, generator: null, aiDeclared: false },
  aiScore: null,
  aiModel: null,
  frames: [],
  signals: [],
  level: 'no_concerns_found',
  latencyMs: 5,
};

const analyzeImage = vi.fn(async (_file: Blob, _opts?: unknown) => fixtureReport);

vi.mock('@akshi/media', () => ({
  analyzeImage: (file: Blob, opts?: unknown) => analyzeImage(file, opts),
  elaHeatmap: async () => null,
  frequencySpectrum: async () => null,
  elaHotspots: async () => [],
}));

beforeAll(async () => {
  await initI18n();
});

describe('MediaLabPage handoff intake', () => {
  it('analyses the file handed off via ?h=', async () => {
    const file = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    const id = createHandoff({ files: [file], source: 'intake' });

    render(
      <RouterProvider
        router={createMemoryRouter([{ path: '/media', element: <MediaLabPage /> }], {
          initialEntries: [`/media?h=${id}`],
        })}
      />,
    );

    expect(await screen.findByText('No concerns found')).toBeTruthy();
    expect(analyzeImage).toHaveBeenCalledTimes(1);
    expect(analyzeImage.mock.calls[0]?.[0]).toBe(file);
  });
});

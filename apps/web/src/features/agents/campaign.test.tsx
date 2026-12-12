import { CaseFileSchema, type CaseFile } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { render, screen, within } from '@testing-library/react';
import { domAnimation, LazyMotion } from 'motion/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { resetRuns, seedCase } from './case/runs';
import CasePage from './pages/CasePage';
import { createToolbox } from './toolbox';

const sample = CaseFileSchema.parse(fixture);
const OLD = '22222222-aaaa-4bbb-8ccc-000000000009';

function withCampaign(): CaseFile {
  return {
    ...sample,
    id: 'new-case',
    sample: false,
    steps: sample.steps.map((s) =>
      s.agent === 'intel'
        ? {
            ...s,
            findings: [
              ...s.findings,
              {
                id: 'intel.same_campaign',
                level: 'warning',
                title: 'Same campaign as an earlier case on this device',
                detail: `Case ${OLD} shares +919876500021`,
                evidenceIds: [],
              },
            ],
          }
        : s,
    ),
  };
}

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en' }));
afterEach(() => {
  resetRuns();
  vi.restoreAllMocks();
});

describe('same campaign', () => {
  it('links to the earlier case from the verdict', async () => {
    const c = withCampaign();
    seedCase(c);
    const router = createMemoryRouter([{ path: '/case/:id', element: <CasePage /> }], {
      initialEntries: [`/case/${c.id}`],
    });
    render(
      <LazyMotion features={domAnimation} strict>
        <RouterProvider router={router} />
      </LazyMotion>,
    );
    const chips = await screen.findByTestId('same-campaign');
    const link = within(chips).getByRole('link', { name: /Same campaign as case #22222222/ });
    expect(link.getAttribute('href')).toBe(`/case/${OLD}`);
  });

  it('gives the Intel agent the cases stored on this device', async () => {
    // no IndexedDB in the tests: the table answers what it would hold
    vi.spyOn(db.cases, 'toArray').mockResolvedValue([{ ...sample, id: OLD, sample: false }]);
    const earlier = await createToolbox().earlierCases!();
    expect(earlier).toContainEqual({
      id: OLD,
      verdict: sample.verdict,
      entities: sample.entities,
      sample: false,
    });
  });
});

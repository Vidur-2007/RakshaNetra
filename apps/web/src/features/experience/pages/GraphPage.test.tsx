import campaignSamples from '@akshi/content/campaign-samples.json';
import { INDICATORS } from '@akshi/content';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MotionConfig } from 'motion/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import en from '../locales/en.json';
import { buildNetwork, type CampaignInput } from '../graph/build';
import type * as GraphLoad from '../graph/load';
import type { GraphViewProps } from '../graph/view';
import GraphPage from './GraphPage';

// the views draw on canvas/WebGL; here they record what they were given
const seen = vi.hoisted(() => ({ view: '' as '' | '3d' | '2d', props: null as GraphViewProps | null }));
vi.mock('../graph/Graph3D', () => ({
  default: (p: GraphViewProps) => {
    seen.view = '3d';
    seen.props = p;
    return <div data-testid="view-3d">{p.nodes.length}</div>;
  },
}));
vi.mock('../graph/Graph2D', () => ({
  default: (p: GraphViewProps) => {
    seen.view = '2d';
    seen.props = p;
    return <div data-testid="view-2d">{p.nodes.length}</div>;
  },
}));
// the real builder on the fixtures and samples, without IndexedDB or the engine loader
vi.mock('../graph/load', async () => {
  const { fixtureCases } = await vi.importActual<typeof GraphLoad>('../graph/load');
  return {
    fixtureCases,
    loadNetwork: async () => ({
      ...buildNetwork({
        scans: [],
        cases: await fixtureCases(),
        indicators: INDICATORS,
        campaign: campaignSamples as unknown as CampaignInput,
      }),
      seeded: true,
    }),
  };
});

const g = en.graph;

beforeAll(async () => {
  await initI18n();
});
beforeEach(() => {
  seen.view = '';
  seen.props = null;
  useAppStore.setState({ lang: 'en', deviceTier: 'high', elderMode: false });
  // jsdom has no layout: give the stage a size
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
});
afterEach(() => vi.restoreAllMocks());

function open(entry = '/graph', reduced = false) {
  const router = createMemoryRouter([{ path: '/graph', element: <GraphPage /> }], { initialEntries: [entry] });
  render(
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <RouterProvider router={router} />
    </MotionConfig>,
  );
}

describe('/graph', () => {
  it('without WebGL: the 2D view, the sample network and its labels', async () => {
    open();
    expect(await screen.findByTestId('view-2d')).toBeTruthy();
    expect(screen.getByText(g.sample)).toBeTruthy();
    expect(screen.getByText(g.seededNote)).toBeTruthy();
    expect(screen.getByText(g.view2d)).toBeTruthy();
    expect(seen.props!.nodes.length).toBeGreaterThan(150);
    expect(seen.props!.focus).toBeNull();
  });

  it('with WebGL on a capable device: the 3D view', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as RenderingContext);
    open();
    expect(await screen.findByTestId('view-3d')).toBeTruthy();
    expect(screen.queryByText(g.view2d)).toBeNull();
  });

  it('reduced motion or low tier gets 2D even with WebGL', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as RenderingContext);
    useAppStore.setState({ deviceTier: 'low' });
    open();
    expect(await screen.findByTestId('view-2d')).toBeTruthy();
  });

  it('?case= focuses that case and its cluster; an unknown case says so', async () => {
    open('/graph?case=fx-case-digital-arrest');
    await screen.findByTestId('view-2d');
    expect(screen.getByText(g.focusNote)).toBeTruthy();
    const focus = seen.props!.focus!;
    expect(focus.center).toBe('case:fx-case-digital-arrest');
    expect(focus.ids.has('upi:court.fine.payment@paytm')).toBe(true);
    expect(focus.ids.size).toBeLessThan(seen.props!.nodes.length);
  });

  it('says when the ?case= id is not here', async () => {
    open('/graph?case=nope');
    expect(await screen.findByText(g.caseMissing)).toBeTruthy();
  });

  it('filters by type, and "only my checks" shows the empty state on a fresh device', async () => {
    open();
    await screen.findByTestId('view-2d');
    const before = seen.props!.nodes.length;
    fireEvent.click(screen.getByRole('button', { name: g.type.phone, pressed: true }));
    await waitFor(() => expect(seen.props!.nodes.length).toBeLessThan(before));
    expect(seen.props!.nodes.some((n) => n.type === 'phone')).toBe(false);
    fireEvent.click(screen.getByRole('switch', { name: g.mineOnly }));
    expect(await screen.findByText(g.mineEmpty)).toBeTruthy();
    expect(screen.getByRole('link', { name: g.checkNow }).getAttribute('href')).toBe('/check');
  });

  it('a node opens a side panel with what is behind it', async () => {
    open();
    await screen.findByTestId('view-2d');
    const top = screen.getByRole('heading', { name: g.top }).parentElement!;
    fireEvent.click(within(top).getAllByRole('button')[0]!);
    const panel = await screen.findByRole('complementary');
    expect(within(panel).getByText(g.panel.sampleData)).toBeTruthy();
    expect(within(panel).getByText(/connections?$/)).toBeTruthy();

    // a case node links to its case page
    const caseNode = seen.props!.nodes.find((n) => n.id === 'case:fx-case-kyc-link')!;
    seen.props!.onSelect(caseNode);
    await waitFor(() =>
      expect(screen.getByRole('complementary').querySelector('a')?.getAttribute('href')).toBe('/case/fx-case-kyc-link'),
    );
    fireEvent.click(screen.getByRole('button', { name: g.panel.close }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
  });
});

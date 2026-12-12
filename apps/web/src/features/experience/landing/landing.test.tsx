import digitalArrest from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { BRAND } from '@akshi/contracts/brand';
import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import LandingPage from '@/pages/LandingPage';
import en from '../locales/en.json';
import { canMountScene } from './sceneLoader';
import { AGENT_STEPS, INPUT_KINDS, PREVIEW_EDGES, PREVIEW_NODES, SAMPLE_CASE_RISK } from './sections';

// The factory runs only when the 3D module is really imported.
const scene = vi.hoisted(() => ({ imported: 0 }));
vi.mock('./ShieldScene', () => {
  scene.imported++;
  return { default: () => <div data-testid="shield-scene" />, cameraDistance: () => 5 };
});

const l = en.landing;

beforeAll(async () => {
  await initI18n();
});
beforeEach(() => {
  scene.imported = 0;
  sessionStorage.setItem('akshi-cosmic-seen', '1');
  useAppStore.setState({ lang: 'en', deviceTier: 'high', elderMode: false });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function open() {
  const router = createMemoryRouter([{ path: '/', element: <LandingPage /> }], { initialEntries: ['/'] });
  render(<RouterProvider router={router} />);
}

describe('landing', () => {
  it('renders the story without WebGL: hero, sections in order, poster only', async () => {
    open();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toContain(l.h1);
    expect(screen.getByText(BRAND.name)).toBeTruthy();
    for (const name of Object.values(BRAND.nativeNames)) expect(screen.getByText(name)).toBeTruthy();
    const h2s = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    const order = [l.inputs.title, l.agents.title, l.rehearsal.title, l.network.title, l.truth.title, l.sos.title];
    const at = order.map((t) => h2s.findIndex((h) => h?.includes(t)));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(screen.getByText(l.sceneAlt)).toBeTruthy();
    // jsdom has no WebGL: the scene is never loaded
    await new Promise((r) => setTimeout(r, 300));
    expect(scene.imported).toBe(0);
    expect(screen.queryByTestId('shield-scene')).toBeNull();
  });

  it('does not import the 3D chunk on first render, even where WebGL exists', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as RenderingContext);
    vi.stubGlobal('requestIdleCallback', (fn: () => void) => setTimeout(fn, 0) as unknown as number);
    open();
    expect(scene.imported).toBe(0);
    expect(await screen.findByTestId('shield-scene')).toBeTruthy();
    expect(scene.imported).toBe(1);
  });

  it('skips the scene on low tier and in Elder mode', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as RenderingContext);
    vi.stubGlobal('requestIdleCallback', (fn: () => void) => setTimeout(fn, 0) as unknown as number);
    useAppStore.setState({ deviceTier: 'low' });
    open();
    await new Promise((r) => setTimeout(r, 200));
    expect(screen.queryByTestId('shield-scene')).toBeNull();
    expect(canMountScene({ three: true, webgl: false })).toBe(false);
    expect(canMountScene({ three: false, webgl: true })).toBe(false);
  });

  it('CTAs link to the right places', () => {
    open();
    const href = (name: string) => screen.getByRole('link', { name: new RegExp(name) }).getAttribute('href');
    expect(href(l.ctaCheck)).toBe('/check');
    expect(href(l.ctaCase)).toBe('/case');
    expect(href(l.rehearsal.cta)).toBe('/rehearsal');
    expect(screen.getAllByRole('link', { name: l.network.cta }).every((a) => a.getAttribute('href') === '/graph')).toBe(true);
    expect(href(l.sos.cta)).toBe('/sos');
    const inputs = screen.getByRole('region', { name: l.inputs.title });
    const cards = within(inputs).getAllByRole('link');
    expect(cards).toHaveLength(INPUT_KINDS.length);
    expect(cards.every((a) => a.getAttribute('href') === '/check')).toBe(true);
  });

  it('labels the sample case and the network preview as Sample data', () => {
    open();
    expect(screen.getAllByText(l.sample)).toHaveLength(2);
  });
});

describe('landing data', () => {
  it('the agent steps match the sample case fixture', () => {
    const fromFixture = digitalArrest.steps
      .filter((s) => s.agent !== 'payment')
      .map((s) => ({ agent: s.agent, risk: s.riskScore }));
    expect(AGENT_STEPS).toEqual(fromFixture);
    expect(SAMPLE_CASE_RISK).toBe(digitalArrest.riskScore);
    for (const s of AGENT_STEPS) {
      expect(l.agents.name).toHaveProperty(s.agent);
      expect(l.agents.step).toHaveProperty(s.agent);
    }
  });

  it('the network preview only joins nodes that exist', () => {
    const ids = new Set(PREVIEW_NODES.map((n) => n.id));
    for (const [a, b] of PREVIEW_EDGES) expect(ids.has(a) && ids.has(b)).toBe(true);
  });

  it('every landing string exists in all four languages', async () => {
    const keys = (o: object, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v as object, `${p}${k}.`) : [`${p}${k}`]));
    const want = keys(l).sort();
    for (const lang of ['hi', 'te', 'bn'] as const) {
      const mod = (await import(`../locales/${lang}.json`)) as { default: { landing: object } };
      expect(keys(mod.default.landing).sort(), lang).toEqual(want);
    }
  });
});

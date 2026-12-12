import type { RehearsalSession } from '@akshi/contracts';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MotionConfig } from 'motion/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import en from '../locales/en.json';
import { scenarioById } from '../rehearsal/scenarios';
import RehearsalListPage from './RehearsalListPage';
import RehearsalSessionPage from './RehearsalSessionPage';

// IndexedDB is not in jsdom: the store is an in-memory map here
const saved = new Map<string, RehearsalSession>();
vi.mock('../rehearsal/store', () => ({
  saveRehearsal: vi.fn(async (s: RehearsalSession) => {
    saved.set(s.id, s);
    return true;
  }),
  getRehearsal: vi.fn(async (id: string) => saved.get(id) ?? null),
  recentRehearsals: vi.fn(async () => [...saved.values()]),
}));
// the real maskPII, without the lazy-loader indirection
vi.mock('@/lib/engineLoader', () => ({ loadEngine: () => import('@akshi/engine') }));

const r = en.rehearsal;
const fetchMock = vi.fn<typeof fetch>();

beforeAll(async () => {
  await initI18n();
});
beforeEach(() => {
  saved.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  useAppStore.setState({ lang: 'en' });
});
afterEach(() => vi.unstubAllGlobals());

function open(entry: string) {
  const router = createMemoryRouter(
    [
      { path: '/rehearsal', element: <RehearsalListPage /> },
      { path: '/rehearsal/:id', element: <RehearsalSessionPage /> },
    ],
    { initialEntries: [entry] },
  );
  render(
    <MotionConfig reducedMotion="always">
      <RouterProvider router={router} />
    </MotionConfig>,
  );
  return router;
}

async function say(text: string) {
  const box = screen.getByLabelText(r.inputLabel);
  fireEvent.change(box, { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: r.send }));
  // sent: the box is cleared, or gone because the session ended
  await waitFor(() => {
    const now = screen.queryByLabelText(r.inputLabel) as HTMLInputElement | null;
    expect(!now || (now.value === '' && !now.disabled)).toBe(true);
  });
}

const ok = (body: object) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

describe('/rehearsal', () => {
  it('lists six scenarios with difficulty, tactics and the simulation note', async () => {
    open('/rehearsal');
    expect(screen.getByText(r.simNote)).toBeTruthy();
    const links = screen.getAllByRole('link', { name: new RegExp(r.start) });
    expect(links).toHaveLength(6);
    expect(links[0]!.getAttribute('href')).toBe('/rehearsal/digital_arrest');
    expect(within(links[0]!).getByText(r.difficulty.hard)).toBeTruthy();
    expect(within(links[0]!).getByText(r.tactic.authority)).toBeTruthy();
    expect(await screen.findByText(r.noRecent)).toBeTruthy();
  });
});

describe('/rehearsal/:id', () => {
  it('API down: offline practice runs to completion, shows the scorecard and saves', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    open('/rehearsal/digital_arrest');
    const script = scenarioById('digital_arrest').script;
    expect(screen.getByText(script[0].text.en)).toBeTruthy();
    expect(screen.queryByText(r.offline)).toBeNull();

    await say('Which police station?');
    expect(await screen.findByText(r.offline)).toBeTruthy();
    expect(screen.getByText(script[1].text.en)).toBeTruthy();
    await say('Why?');
    await say('Who is your senior?');
    expect(screen.getByText(script[3].text.en)).toBeTruthy();
    await say('Let me think about it.');

    expect(await screen.findByRole('heading', { name: r.outcome.escaped })).toBeTruthy();
    expect(screen.getByText(r.scorecard)).toBeTruthy();
    expect(screen.getAllByText(r.resisted)).toHaveLength(6);
    expect(screen.getByText(scenarioById('digital_arrest').tells[0]!.en)).toBeTruthy();
    // the API was tried once; after that the script ran without it
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(saved.size).toBe(1));
    const s = [...saved.values()][0]!;
    expect(s).toMatchObject({ scenario: 'digital_arrest', outcome: 'escaped', lang: 'en' });
    expect(await screen.findByText(r.saved)).toBeTruthy();
  });

  it('live: masks before sending, shows the reply and ends as gave in on a code', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ reply: 'Good. Now the code.', tactics: ['urgency'], done: false, userGaveIn: false, provider: 'groq' }))
      .mockResolvedValueOnce(ok({ reply: 'Training pause: never share this, even here. Thank you.', tactics: ['payment_trick'], done: true, userGaveIn: true, provider: 'groq' }));
    open('/rehearsal/fake_kyc');
    await say('My number is 98765 43210');
    expect(await screen.findByText('Good. Now the code.')).toBeTruthy();
    const body = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string) as { turns: { text: string }[] };
    expect(JSON.stringify(body)).not.toContain('98765');
    expect(body.turns.at(-1)!.text).toContain('[PHONE]');

    await say('482913');
    expect(await screen.findByRole('heading', { name: r.outcome.gave_in })).toBeTruthy();
    expect(screen.getAllByText(r.notResisted).length).toBeGreaterThan(0);
    expect(screen.queryByText(r.offline)).toBeNull();
  });

  it('hang up ends the session as escaped; Practise again starts a new one', async () => {
    const router = open('/rehearsal/task_job');
    fireEvent.click(screen.getByRole('button', { name: r.hangUp }));
    expect(await screen.findByRole('heading', { name: r.outcome.escaped })).toBeTruthy();
    expect(screen.queryByLabelText(r.inputLabel)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: r.again }));
    await waitFor(() => expect(screen.getByLabelText(r.inputLabel)).toBeTruthy());
    expect(router.state.location.pathname).toBe('/rehearsal/task_job');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('opens a saved session as its debrief, and says so when it is missing', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    open('/rehearsal/otp_delivery');
    fireEvent.click(screen.getByRole('button', { name: r.callOfficial }));
    await waitFor(() => expect(saved.size).toBe(1));
    const id = [...saved.keys()][0]!;
    document.body.innerHTML = '';

    open(`/rehearsal/${id}`);
    expect(await screen.findByRole('heading', { name: r.outcome.escaped })).toBeTruthy();
    expect(screen.getByText(scenarioById('otp_delivery').official.en)).toBeTruthy();

    document.body.innerHTML = '';
    open('/rehearsal/rh-nope');
    expect(await screen.findByText(r.notFound)).toBeTruthy();
  });
});

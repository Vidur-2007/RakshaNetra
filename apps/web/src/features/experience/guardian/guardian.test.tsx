import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MotionConfig } from 'motion/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import en from '../locales/en.json';
import GuardianPage from '../pages/GuardianPage';
import type * as GuardianLib from './guardian';
import { elderLink, whatsappHref } from './guardian';
import type * as PreparednessLib from './preparedness';
import { scorePreparedness, STEPS } from './preparedness';

// IndexedDB is not in jsdom: the safe word lives in a map, the other facts are fixed
const store = vi.hoisted(() => ({ word: null as string | null }));
vi.mock('./guardian', async (orig) => ({
  ...(await orig<typeof GuardianLib>()),
  getSafeWord: async () => store.word,
  setSafeWord: async (w: string) => {
    store.word = w.trim();
    return true;
  },
  clearSafeWord: async () => {
    store.word = null;
  },
}));
vi.mock('./preparedness', async (orig) => {
  const real = await orig<typeof PreparednessLib>();
  return {
    ...real,
    loadPreparednessFacts: async (guardianContact: boolean) => ({
      guardianContact,
      safeWord: store.word !== null,
      rehearsalEscaped: false,
      checkDone: true,
      blocklistUsed: false,
    }),
  };
});

const g = en.guardian;

beforeAll(async () => {
  await initI18n();
});
beforeEach(() => {
  store.word = null;
  useAppStore.setState({ lang: 'en', trustedContact: null });
});

function open() {
  const router = createMemoryRouter([{ path: '/guardian', element: <GuardianPage /> }], { initialEntries: ['/guardian'] });
  render(
    <MotionConfig reducedMotion="always">
      <RouterProvider router={router} />
    </MotionConfig>,
  );
}

describe('guardian helpers', () => {
  it('builds WhatsApp links: 91 for ten digits, no number when unusable, text encoded', () => {
    expect(whatsappHref('98765 43210', 'Hi & call')).toBe('https://wa.me/919876543210?text=Hi%20%26%20call');
    expect(whatsappHref('+44 20 7946 0958', 'x')).toBe('https://wa.me/442079460958?text=x');
    expect(whatsappHref('123', 'x')).toBe('https://wa.me/?text=x');
    expect(whatsappHref(undefined, 'x')).toBe('https://wa.me/?text=x');
  });

  it('the Elder mode link uses the kit ?simple=1 flag', () => {
    expect(elderLink('https://example.app/')).toBe('https://example.app/?simple=1');
  });

  it('preparedness adds up the steps taken, 0 to 100', () => {
    const none = { guardianContact: false, safeWord: false, rehearsalEscaped: false, checkDone: false, blocklistUsed: false };
    expect(scorePreparedness(none).score).toBe(0);
    expect(scorePreparedness({ ...none, guardianContact: true, safeWord: true }).score).toBe(50);
    const all = Object.fromEntries(STEPS.map((s) => [s.id, true])) as typeof none;
    expect(scorePreparedness(all).score).toBe(100);
    expect(STEPS.reduce((a, s) => a + s.points, 0)).toBe(100);
  });

  it('the preparedness strings never say risk or safety', () => {
    // "safe word" is the feature's name, not a claim about the user's safety
    const values = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : values(v as object)));
    const text = values(en.prep).join(' ').toLowerCase().replaceAll('safe word', '');
    expect(text).not.toMatch(/\brisk|\bsafe/);
  });
});

describe('/guardian', () => {
  it('sets the safe word, shows it masked, reveals and hides it, and removes it', async () => {
    open();
    const field = await screen.findByLabelText(g.safeWord.label);
    expect((field as HTMLInputElement).type).toBe('password');
    fireEvent.change(field, { target: { value: 'mango lassi' } });
    fireEvent.click(screen.getByRole('button', { name: g.safeWord.save }));
    const reveal = await screen.findByRole('button', { name: g.safeWord.reveal });
    expect(screen.queryByText('mango lassi')).toBeNull();
    expect(store.word).toBe('mango lassi');
    fireEvent.click(reveal);
    expect(screen.getByText('mango lassi')).toBeTruthy();
    expect(screen.getByRole('button', { name: g.safeWord.hide }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: g.safeWord.hide }));
    expect(screen.queryByText('mango lassi')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: g.safeWord.remove }));
    expect(await screen.findByLabelText(g.safeWord.label)).toBeTruthy();
    expect(store.word).toBeNull();
  });

  it('saves the guardian contact to the kit trustedContact and checks the number', async () => {
    open();
    const name = await screen.findByLabelText(g.contact.name);
    fireEvent.change(name, { target: { value: 'Asha' } });
    fireEvent.change(screen.getByLabelText(g.contact.phone), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: g.contact.save }));
    expect(screen.getByRole('alert').textContent).toBe(g.contact.invalid);
    fireEvent.change(screen.getByLabelText(g.contact.phone), { target: { value: '98765 43210' } });
    fireEvent.click(screen.getByRole('button', { name: g.contact.save }));
    expect(useAppStore.getState().trustedContact).toEqual({ name: 'Asha', phone: '98765 43210' });
  });

  it('previews the pause-and-ask message, which never holds the safe word, and links to WhatsApp', async () => {
    store.word = 'mango lassi';
    act(() => useAppStore.setState({ trustedContact: { name: 'Asha', phone: '9876543210' } }));
    open();
    const message = g.pauseMessage.replace('{{name}}', 'Asha');
    const section = (await screen.findByRole('heading', { name: g.pause.title })).closest('section')!;
    expect(within(section).getByText(message)).toBeTruthy();
    const link = within(section).getByRole('link', { name: g.pauseAsk.replace('{{name}}', 'Asha') });
    expect(link.getAttribute('href')).toBe(whatsappHref('9876543210', message));
    expect(link.getAttribute('href')).not.toContain('mango');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('without a contact, "pause and ask" leads to setting one up', async () => {
    open();
    const section = (await screen.findByRole('heading', { name: g.pause.title })).closest('section')!;
    expect(within(section).getByRole('link', { name: g.pauseSetUp }).getAttribute('href')).toBe('/guardian');
  });

  it('shows the Elder mode link and the preparedness score with its steps', async () => {
    open();
    expect((screen.getByLabelText(g.elder.label) as HTMLInputElement).value).toMatch(/\/\?simple=1$/);
    const card = (await screen.findByRole('heading', { name: en.prep.title })).closest('section')!;
    await waitFor(() => expect(within(card).getByRole('meter').getAttribute('aria-valuenow')).toBe('15'));
    expect(within(card).getByRole('link', { name: new RegExp(en.prep.step.safeWord) }).getAttribute('href')).toBe('/guardian');
    expect(within(card).getByRole('link', { name: new RegExp(en.prep.step.rehearsalEscaped) }).getAttribute('href')).toBe('/rehearsal');
    expect(within(card).queryByRole('link', { name: new RegExp(en.prep.step.checkDone) })).toBeNull();
  });
});

import { CaseFileSchema } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { AskCase, askableFindings, askCase } from './case/AskCase';

const sample = CaseFileSchema.parse(fixture);
const reply = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en', aiOptIn: true, online: true }));
afterEach(() => vi.restoreAllMocks());

describe('ask the case', () => {
  it('sends masked findings with short unique ids, and no info notes', () => {
    const list = askableFindings(sample);
    expect(list.length).toBeGreaterThan(2);
    expect(new Set(list.map((f) => f.id)).size).toBe(list.length);
    expect(list.every((f) => f.finding.level !== 'info')).toBe(true);
  });

  it('shows the AI answer with the findings it cites', async () => {
    const fetch = reply({ answer: 'It claims to be the police.', citedFindingIds: ['f1', 'f99'] });
    render(<AskCase c={sample} />);
    fireEvent.change(screen.getByLabelText('Your question about this case'), {
      target: { value: 'Who are they pretending to be? Call me on 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await screen.findByText('It claims to be the police.');
    const cited = screen.getByTestId('cited');
    expect(within(cited).getAllByRole('listitem')).toHaveLength(1);
    expect(cited.textContent).toContain(askableFindings(sample)[0]!.finding.title);
    const body = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body)) as { question: string };
    expect(body.question).not.toContain('9876543210');
  });

  it('answers from the guide on this device when the API says 503', async () => {
    reply({ error: 'x' }, 503);
    const a = await askCase(sample, 'Do I need my UPI PIN to receive a refund?', 'en');
    expect(a.source).toBe('faq');
  });

  it('never calls the API with the AI second opinion off, or offline', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    useAppStore.setState({ aiOptIn: false });
    expect((await askCase(sample, 'Do I need my UPI PIN to receive money?', 'en')).source).toBe(
      'faq',
    );
    useAppStore.setState({ aiOptIn: true, online: false });
    await askCase(sample, 'zebra quantum lasagna', 'en');
    expect(fetch).not.toHaveBeenCalled();
    render(<AskCase c={sample} />);
    fireEvent.change(screen.getByLabelText('Your question about this case'), {
      target: { value: 'zebra quantum lasagna' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(screen.getByText(/No answer found/)).toBeTruthy());
  });
});

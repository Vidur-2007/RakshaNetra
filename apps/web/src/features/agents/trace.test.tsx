import { templateSummary, type TraceEntry } from '@akshi/agents';
import { CaseFileSchema } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { domAnimation, LazyMotion } from 'motion/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { NextSteps } from './case/NextSteps';
import { resetRuns, seedCase } from './case/runs';
import { readTrace, saveTrace, traceKey } from './case/trace';
import CasePage from './pages/CasePage';

const sample = CaseFileSchema.parse(fixture);

const entry = (over: Partial<TraceEntry>): TraceEntry => ({
  agent: 'message',
  tool: 'analyzeText',
  startedAt: '2026-12-12T09:00:00.000Z',
  durationMs: 41.6,
  input: 'message: CBI notice: a money laundering case is registered on your Aa…',
  output: 'risk 92, 7 signals',
  ok: true,
  ...over,
});

function show() {
  const router = createMemoryRouter([{ path: '/case/:id', element: <CasePage /> }], {
    initialEntries: [`/case/${sample.id}`],
  });
  render(
    <LazyMotion features={domAnimation} strict>
      <RouterProvider router={router} />
    </LazyMotion>,
  );
}

beforeAll(() => initI18n());
beforeEach(() => {
  useAppStore.setState({ lang: 'en' });
  safeLocalStorage.removeItem(traceKey(sample.id));
});
afterEach(() => resetRuns());

describe('agent trace on the case page', () => {
  it("shows each step's tool calls in a collapsible trace", async () => {
    saveTrace(sample.id, [
      entry({}),
      entry({
        agent: 'link',
        tool: 'linkIntel',
        input: 'clear-your-name.example',
        output: 'no answer',
        ok: false,
      }),
    ]);
    seedCase(sample);
    show();
    await screen.findByText('Agent timeline', {}, { timeout: 10_000 });
    const message = document.querySelector('[data-agent="message"]')!;
    const trace = within(message as HTMLElement).getByTestId('trace');
    expect(trace.textContent).toMatch(/Trace: 1 tool call/);
    expect(trace.textContent).toMatch(/analyzeText/);
    expect(trace.textContent).toMatch(/42 ms/);
    expect(trace.textContent).toMatch(/risk 92, 7 signals/);
    const link = document.querySelector('[data-agent="link"]') as HTMLElement;
    expect(within(link).getByTestId('trace').textContent).toMatch(/failed/);
    expect(document.querySelector('[data-agent="voice"] [data-testid="trace"]')).toBeNull();
  });

  it('ignores a damaged stored trace', () => {
    safeLocalStorage.setItem(traceKey(sample.id), '{"not":"a trace"}');
    expect(readTrace(sample.id)).toEqual([]);
  });
});

describe('language switch', () => {
  it('writes the summary again in another language from the template', async () => {
    seedCase(sample);
    show();
    const picker = await screen.findByTestId('summary-lang', {}, { timeout: 10_000 });
    fireEvent.click(within(picker).getByRole('radio', { name: 'हिन्दी' }));
    expect(await screen.findByText(templateSummary(sample, 'hi'))).toBeTruthy();
    expect(within(picker).getByRole('radio', { name: 'हिन्दी' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('writes the drafts in the chosen language', () => {
    render(<NextSteps c={sample} />);
    const box = () =>
      document.querySelector<HTMLTextAreaElement>('[data-draft="chakshu"] textarea')!;
    const english = box().value;
    fireEvent.click(within(screen.getByTestId('draft-lang')).getByRole('radio', { name: 'తెలుగు' }));
    expect(box().value).not.toBe(english);
    expect(box().value).toMatch(/[\u0C00-\u0C7F]/);
    fireEvent.click(
      within(screen.getByTestId('draft-lang')).getByRole('radio', { name: 'English' }),
    );
    expect(box().value).toBe(english);
  });
});

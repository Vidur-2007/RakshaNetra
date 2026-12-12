import { anythingChecked } from '@akshi/agents';
import type * as Agents from '@akshi/agents';
import { AGENT_IDS, BRAND, CaseFileSchema, sha256Hex, type CaseFile } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { domAnimation, LazyMotion } from 'motion/react';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHandoff } from '@/features/handoff';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { resetRuns, seedCase, settle, verifyEvidence } from './case/runs';
import { caseStage, exportCase, whatsappHref } from './case/view';
import CaseListPage from './pages/CaseListPage';
import CaseNewPage from './pages/CaseNewPage';
import CasePage from './pages/CasePage';

const runCase = vi.hoisted(() => vi.fn());
vi.mock('@akshi/agents', async (original) => ({
  ...(await original<typeof Agents>()),
  runCase,
}));

const sample = CaseFileSchema.parse(fixture);
const sampleUrl = `/case/${sample.id}`;

function show(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/case', element: <CaseListPage /> },
      { path: '/case/new', element: <CaseNewPage /> },
      { path: '/case/:id', element: <CasePage /> },
    ],
    { initialEntries: [path] },
  );
  // LazyMotion as in the app shell
  render(
    <StrictMode>
      <LazyMotion features={domAnimation} strict>
        <RouterProvider router={router} />
      </LazyMotion>
    </StrictMode>,
  );
  return router;
}

beforeAll(() => initI18n());
beforeEach(() => {
  useAppStore.setState({ lang: 'en', trustedContact: null });
  runCase.mockReset();
});
afterEach(() => resetRuns());

describe('case timeline', () => {
  it('shows every agent of the sample case in working order', async () => {
    seedCase(sample);
    show(sampleUrl);
    await screen.findByText('Agent timeline');
    const rows = [...document.querySelectorAll('[data-agent]')];
    const started = sample.steps.filter((s) => s.status !== 'queued').map((s) => s.agent);
    expect(rows.map((r) => r.getAttribute('data-agent'))).toEqual(
      AGENT_IDS.filter((a) => started.includes(a)),
    );
    for (const row of rows) {
      const step = sample.steps.find((s) => s.agent === row.getAttribute('data-agent'));
      expect(row.getAttribute('data-status')).toBe(step?.status);
      expect(row.textContent).toContain(step?.summary ?? '?');
    }
    expect(screen.getAllByText('Sample data').length).toBeGreaterThan(0);
  });

  it('opens the findings of a step', async () => {
    seedCase(sample);
    show(sampleUrl);
    await screen.findByText('Agent timeline');
    const row = document.querySelector<HTMLElement>('[data-agent="voice"]')!;
    const title = sample.steps.find((s) => s.agent === 'voice')!.findings[0]!.title;
    expect(within(row).queryByText(title)).toBeNull();
    fireEvent.click(within(row).getByRole('button'));
    expect(within(row).getByText(title)).toBeTruthy();
  });

  it('shows no verdict and no queued step while the agents work', async () => {
    const running: CaseFile = {
      ...sample,
      id: 'live',
      verdict: 'no_signs',
      riskScore: 0,
      summary: '',
      steps: sample.steps.map((s, i) => ({
        ...s,
        status: i === 0 ? 'done' : i === 1 ? 'running' : 'queued',
      })),
    };
    seedCase(running, { running: true });
    show('/case/live');
    const verdict = await screen.findByTestId('case-verdict');
    expect(verdict.textContent).toContain('Checking…');
    expect(document.body.textContent).not.toContain('No warning signs found');
    expect(document.querySelectorAll('[data-agent]')).toHaveLength(2);
  });

  it('never reads an unfinished or uncheckable case as "no signs"', () => {
    const open: CaseFile = {
      ...sample,
      steps: sample.steps.map((s) => ({ ...s, status: 'running' })),
    };
    expect(caseStage(open, true)).toBe('checking');
    expect(caseStage(settle(open), false)).toBe('stopped');
    const nothing: CaseFile = {
      ...sample,
      steps: sample.steps.map((s) => ({
        ...s,
        status: ['planner', 'reconciler', 'summary'].includes(s.agent) ? 'done' : 'skipped',
      })),
    };
    expect(caseStage(nothing, false)).toBe('unchecked');
    expect(caseStage(sample, false)).toBe('decided');
  });
});

describe('case stage', () => {
  it.each(AGENT_IDS)('agrees with the agents package on what counts as a check: %s', (agent) => {
    const c: CaseFile = {
      ...sample,
      steps: sample.steps.map((s) => ({
        ...s,
        status: s.agent === agent || s.agent === 'reconciler' ? 'done' : 'skipped',
      })),
    };
    expect(caseStage(c, false)).toBe(anythingChecked(c) ? 'decided' : 'unchecked');
  });
});

describe('case evidence', () => {
  const evidence = sample.inputs[0]!;

  it('tells an unchanged original from a modified one', async () => {
    const text = 'send the fee now';
    const e = { id: evidence.id, sha256: await sha256Hex(text) };
    expect(await verifyEvidence(e)).toBe('missing');
    seedCase(sample, { blobs: { [e.id]: new Blob([text]) } });
    expect(await verifyEvidence(e)).toBe('match');
    seedCase(sample, { blobs: { [e.id]: new Blob([`${text}!`]) } });
    expect(await verifyEvidence(e)).toBe('mismatch');
  });

  it('says so on the page when the stored file was modified', async () => {
    seedCase(sample, { blobs: { [evidence.id]: new Blob(['something else']) } });
    show(sampleUrl);
    fireEvent.click(await screen.findByRole('button', { name: `Verify ${evidence.label}` }));
    expect(await screen.findByText(/Changed\. The stored file/)).toBeTruthy();
  });

  it('prints the full hash of every input', async () => {
    seedCase(sample);
    show(`${sampleUrl}?print=1`);
    await screen.findByText(`${BRAND.name} case report`);
    const sheet = document.querySelector('.print-sheet')!;
    expect(sample.inputs.length).toBeGreaterThan(1);
    for (const e of sample.inputs) expect(sheet.textContent).toContain(e.sha256);
    expect(sheet.textContent).toContain('Sample data. This is not a real case.');
    expect(sheet.querySelector('.no-print')).toBeNull();
  });

  it('opens the print dialog from the report button', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    seedCase(sample);
    show(`${sampleUrl}?print=1`);
    const button = await screen.findByRole('button', { name: 'Download report' });
    expect(print).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });

  it('exports a valid case with every hash', () => {
    const out = JSON.parse(JSON.stringify(exportCase(sample, new Date(0)))) as {
      case: unknown;
      evidenceHashes: { sha256: string }[];
    };
    expect(CaseFileSchema.parse(out.case)).toEqual(sample);
    expect(out.evidenceHashes.map((e) => e.sha256)).toEqual(sample.inputs.map((e) => e.sha256));
  });
});

describe('case details', () => {
  it('credits Google and says its check is not perfect wherever Safe Browsing data is shown', async () => {
    const link = sample.links[0]!;
    const checked = { checked: true, threats: ['SOCIAL_ENGINEERING'] };
    seedCase({
      ...sample,
      links: [
        { ...link, safeBrowsing: checked },
        { ...link, url: 'https://other.example/', safeBrowsing: { checked: false, threats: [] } },
      ],
    });
    show(sampleUrl);
    const tab = await screen.findByRole('tab', { name: 'Link' });
    fireEvent.mouseDown(tab, { button: 0 });
    const credit = await screen.findByRole('link', { name: 'Advisory provided by Google' });
    expect(credit.getAttribute('href')).toBe(
      'https://developers.google.com/safe-browsing/v4/advisory',
    );
    expect(screen.getByText(/Its protection is not perfect/)).toBeTruthy();
    expect(screen.getByText(/phishing or another trick/)).toBeTruthy();
    expect(screen.getByText('This link was not checked with Google Safe Browsing.')).toBeTruthy();
  });

  it('opens the first agent in order, whichever reports first', async () => {
    const early: CaseFile = {
      ...sample,
      links: [],
      steps: sample.steps.map((s) =>
        ['message', 'link'].includes(s.agent)
          ? { ...s, status: 'queued', startedAt: null, findings: [] }
          : s,
      ),
    };
    seedCase(early, { running: true });
    show(sampleUrl);
    const selected = () => screen.getByRole('tab', { selected: true }).textContent;
    await waitFor(() => expect(selected()).toBe('Photo and video'));
    act(() => seedCase(sample));
    await waitFor(() => expect(selected()).toBe('Message'));
  });

  it('asks the trusted contact without quoting the sender', async () => {
    useAppStore.setState({ trustedContact: { name: 'Asha', phone: '90000 00001' } });
    seedCase(sample);
    show(sampleUrl);
    const href = (await screen.findByRole('link', { name: 'Ask Asha on WhatsApp' })).getAttribute(
      'href',
    )!;
    expect(href).toMatch(/^https:\/\/wa\.me\/919000000001\?text=/);
    const text = decodeURIComponent(href);
    expect(text).toContain(`risk ${Math.round(sample.riskScore)} out of 100`);
    expect(text).not.toContain(sample.title);
    expect(whatsappHref(null, 'a b')).toBe('https://wa.me/?text=a%20b');
  });
});

describe('/case/new', () => {
  /** The agents, mocked: one finished case at once. */
  const answer = (id: string) =>
    runCase.mockImplementation(
      async (_input: Agents.CaseInput, _tools: Agents.Toolbox, onUpdate: (c: CaseFile) => void) => {
        const c: CaseFile = { ...sample, id, title: 'From the handoff', sample: false };
        await Promise.resolve();
        onUpdate(c);
        return c;
      },
    );

  it('starts one case with what was handed over and opens it', async () => {
    answer('from-handoff');
    const file = new File(['x'], 'shot.png', { type: 'image/png' });
    const h = createHandoff({ text: 'Pay now', files: [file], source: 'intake' });
    const router = show(`/case/new?h=${h}`);
    await waitFor(() => expect(router.state.location.pathname).toBe('/case/from-handoff'));
    expect(await screen.findByText('From the handoff')).toBeTruthy();
    expect(runCase).toHaveBeenCalledOnce();
    expect(runCase.mock.calls[0]![0]).toMatchObject({ text: 'Pay now', files: [file], lang: 'en' });
  });

  it('shows the form when the handoff is gone', async () => {
    show('/case/new?h=gone');
    expect((await screen.findByRole('alert')).textContent).toMatch(/no longer here/);
    expect(screen.getByRole('button', { name: 'Start checking' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(runCase).not.toHaveBeenCalled();
  });

  it('starts from its own form', async () => {
    answer('from-form');
    const router = show('/case/new');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Is this real?' } });
    const file = new File(['x'], 'call.ogg', { type: 'audio/ogg' });
    fireEvent.change(screen.getByTestId('case-files'), { target: { files: [file] } });
    expect(screen.getByText('call.ogg')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start checking' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/case/from-form'));
    expect(runCase.mock.calls[0]![0]).toMatchObject({ text: 'Is this real?', files: [file] });
  });

  it('keeps what was typed when the agents cannot start', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    runCase.mockRejectedValue(new Error('chunk failed'));
    show('/case/new');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Is this real?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start checking' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not start/);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('Is this real?');
    warn.mockRestore();
  });
});

describe('/case', () => {
  it('links to /check when empty, and opens the labelled sample case', async () => {
    const router = show('/case');
    expect(
      (await screen.findByRole('link', { name: 'Check something' })).getAttribute('href'),
    ).toBe('/check');
    fireEvent.click(screen.getByRole('button', { name: 'Try the sample case' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(sampleUrl));
    expect((await screen.findAllByText('Sample data')).length).toBeGreaterThan(0);
  });

  it('lists stored cases', async () => {
    seedCase(sample);
    show('/case');
    const row = await screen.findByRole('link', { name: new RegExp(`Risk ${sample.riskScore}`) });
    expect(row.getAttribute('href')).toBe(sampleUrl);
    expect(row.textContent).toContain('Sample data');
  });
});

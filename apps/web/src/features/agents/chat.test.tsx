import { loadChat } from '@akshi/agents';
import { CaseFileSchema, sha256Hex, type CaseFile } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/case-kyc-link.json';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { ChatTimelines, chatEvidence } from './case/ChatTimeline';
import { resetRuns, seedCase } from './case/runs';

const base = CaseFileSchema.parse(fixture);

async function chatCase(): Promise<{ c: CaseFile; blob: Blob }> {
  const text = await (await loadChat()).loadChatSample();
  const blob = new Blob([text], { type: 'text/plain' });
  const evidence = {
    id: 'chat-1',
    kind: 'text' as const,
    label: 'Sample WhatsApp chat.txt',
    sha256: await sha256Hex(blob),
    capturedAt: base.createdAt,
    sizeBytes: blob.size,
  };
  const c: CaseFile = {
    ...base,
    id: 'chat-case',
    inputs: [evidence],
    steps: base.steps.map((s) =>
      s.agent === 'planner'
        ? {
            ...s,
            findings: [
              {
                id: 'plan.chat_export',
                level: 'info',
                title: 'WhatsApp chat export',
                evidenceIds: ['chat-1'],
              },
            ],
          }
        : s,
    ),
  };
  return { c, blob };
}

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en' }));
afterEach(() => resetRuns());

describe('chat timeline', () => {
  it('finds the exports the planner marked', async () => {
    const { c } = await chatCase();
    expect(chatEvidence(c).map((e) => e.id)).toEqual(['chat-1']);
    expect(chatEvidence(base)).toEqual([]);
  });

  it('checks every message on the device and marks the turning point', async () => {
    const { c, blob } = await chatCase();
    seedCase(c, { blobs: { 'chat-1': blob } });
    render(<ChatTimelines c={c} />);
    const box = await screen.findByTestId('chat-timeline', {}, { timeout: 20_000 });
    const rows = box.querySelectorAll('ol > li');
    expect(rows).toHaveLength(15);
    const turning = box.querySelector('[data-turning]');
    expect(turning).not.toBeNull();
    // the greetings stay below the line; the job pitch crosses it
    expect(rows[0]?.hasAttribute('data-turning')).toBe(false);
    expect(turning?.textContent).toContain('Star Media Placements');
    expect(screen.getByText(/^Turning point: message 4 of 15/)).toBeTruthy();
  }, 30_000);

  it('says so when the original is not on this device', async () => {
    const { c: found } = await chatCase();
    const c = { ...found, inputs: found.inputs.map((e) => ({ ...e, sha256: '0'.repeat(64) })) };
    seedCase(c);
    render(<ChatTimelines c={c} />);
    expect(await screen.findByText(/not stored on this device/)).toBeTruthy();
  });
});

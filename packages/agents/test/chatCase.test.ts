import { CaseFileSchema, sha256Hex, type CaseFile } from '@akshi/contracts';
import { analyze } from '@akshi/engine';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WHATSAPP_SAMPLE } from '../fixtures/whatsapp-sample';
import { fileKind } from '../src/classify';
import { loadAgents, runCase, type Toolbox } from '../src/index';

function tools(): Toolbox {
  let tick = 0;
  return {
    analyzeText: vi.fn(({ text, kind, lang }) =>
      analyze({
        kind,
        text,
        lang,
        options: { cloudAI: false, expandLinks: false, domainAge: false },
      }),
    ),
    ocrImage: () => Promise.reject(new Error('no images here')),
    decodeQr: () => Promise.resolve(null),
    analyzeImage: () => Promise.reject(new Error('no images here')),
    analyzeVoice: () => Promise.reject(new Error('no audio here')),
    quickImageSignals: () => Promise.resolve([]),
    elaHotspots: () => Promise.resolve([]),
    linkIntel: vi.fn(() => Promise.resolve(null)),
    checkPayment: () => Promise.reject(new Error('no payments here')),
    similar: () => Promise.resolve([]),
    summarize: () => Promise.resolve(null),
    now: () => new Date(Date.UTC(2026, 11, 12) + tick++),
  };
}

const run = async (file: File, t = tools()) => ({
  c: CaseFileSchema.parse(
    await runCase({ files: [file], lang: 'en' }, t, () => undefined),
  ) as CaseFile,
  t,
});

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => vi.restoreAllMocks());
beforeAll(() => loadAgents(), 30_000);

describe('a WhatsApp export in a case', () => {
  it('knows .zip exports', () => {
    expect(fileKind({ name: 'WhatsApp Chat - Priya.zip', type: 'application/zip' })).toBe(
      'archive',
    );
    expect(fileKind({ name: 'chat.zip', type: '' })).toBe('archive');
    expect(fileKind({ name: 'x.zip', type: 'application/x-zip-compressed' })).toBe('archive');
  });

  it('hashes the .txt as given, reads every message and sends its link to the link agent', async () => {
    const file = new File([WHATSAPP_SAMPLE], 'WhatsApp Chat with Priya HR.txt', {
      type: 'text/plain',
    });
    const { c, t } = await run(file);
    expect(c.inputs).toHaveLength(1);
    expect(c.inputs[0]).toMatchObject({
      kind: 'text',
      label: 'WhatsApp Chat with Priya HR.txt',
      sha256: await sha256Hex(file),
    });
    const plan = c.steps.find((s) => s.agent === 'planner')!;
    expect(plan.findings[0]).toMatchObject({
      id: 'plan.chat_export',
      detail: '15 messages from 2 people.',
    });
    expect(vi.mocked(t.analyzeText).mock.calls[0]?.[0].kind).toBe('chat');
    expect(c.entities.upiIds).toContain('task.reward.desk@paytm');
    expect(c.entities.phones.some((p) => p.endsWith('9876500063'))).toBe(true);
    expect(c.entities.domains).toContain('task-reward-desk.example');
    expect(
      vi
        .mocked(t.linkIntel)
        .mock.calls.map(([u]) => u)
        .join(),
    ).toContain('task-reward-desk.example');
    expect(c.verdict).not.toBe('no_signs');
  });

  it('opens a .zip export and hashes the zip', async () => {
    const zip = zipSync({
      'WhatsApp Chat with Priya HR.txt': strToU8(WHATSAPP_SAMPLE),
      'IMG-20261210-WA0001.jpg': new Uint8Array([0xff, 0xd8, 0xff]),
    });
    const file = new File([zip], 'WhatsApp Chat with Priya HR.zip', { type: 'application/zip' });
    const { c } = await run(file);
    expect(c.inputs[0]?.sha256).toBe(await sha256Hex(file));
    expect(c.entities.upiIds).toContain('task.reward.desk@paytm');
  });

  it('leaves out a zip without a chat', async () => {
    const zip = zipSync({ 'a.jpg': new Uint8Array([1, 2, 3]) });
    const { c } = await run(new File([zip], 'photos.zip', { type: 'application/zip' }));
    expect(c.inputs).toHaveLength(0);
    expect(c.steps.find((s) => s.agent === 'planner')?.findings[0]?.id).toBe(
      'plan.unreadable_input',
    );
  });
});

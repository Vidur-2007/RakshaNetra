import { CaseFileSchema, LinkIntelSchema, type CaseFile } from '@akshi/contracts';
import linkJson from '@akshi/contracts/fixtures/snow/link-young-domain.json';
import { analyze } from '@akshi/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createTrace,
  loadAgents,
  runCase,
  traceFor,
  traceTools,
  TraceSchema,
  type Toolbox,
  type TraceEntry,
} from '../src/index';

const LINK = LinkIntelSchema.parse(linkJson);
const TEXT =
  'Your SBI account will be blocked today. Update KYC at http://sbi-kyc-update.example/login or call 98765 43210.';

function tools(over: Partial<Toolbox> = {}): Toolbox {
  let tick = 0;
  return {
    analyzeText: ({ text, kind, lang }) =>
      analyze({
        kind,
        text,
        lang,
        options: { cloudAI: false, expandLinks: false, domainAge: false },
      }),
    ocrImage: () => Promise.reject(new Error('unused')),
    decodeQr: () => Promise.resolve(null),
    analyzeImage: () => Promise.reject(new Error('unused')),
    analyzeVoice: () => Promise.reject(new Error('unused')),
    quickImageSignals: () => Promise.resolve([]),
    elaHotspots: () => Promise.resolve([]),
    linkIntel: () => Promise.resolve(LINK),
    checkPayment: () => Promise.reject(new Error('unused')),
    similar: () => Promise.resolve([]),
    summarize: () => Promise.resolve(null),
    now: () => new Date(Date.UTC(2026, 11, 12) + tick++),
    ...over,
  };
}

beforeAll(() => loadAgents(), 30_000);

describe('agent trace', () => {
  it('records each tool call under the step that made it, without changing the case', async () => {
    const trace = createTrace();
    const plain = await runCase({ text: TEXT, files: [], lang: 'en' }, tools(), () => undefined);
    const c = await runCase(
      { text: TEXT, files: [], lang: 'en' },
      tools(),
      () => undefined,
      undefined,
      {
        trace: trace.sink,
      },
    );
    expect(TraceSchema.parse(trace.entries)).toEqual(trace.entries);
    const message = traceFor(trace.entries, 'message');
    expect(message.map((e) => e.tool)).toEqual(['analyzeText']);
    expect(message[0]).toMatchObject({ ok: true });
    expect(message[0]!.output).toMatch(/^risk \d+, \d+ signals$/);
    expect(traceFor(trace.entries, 'link').map((e) => [e.tool, e.input])).toEqual([
      ['linkIntel', 'sbi-kyc-update.example'],
    ]);
    expect(traceFor(trace.entries, 'summary').map((e) => [e.tool, e.output])).toEqual([
      ['summarize', 'no answer'],
    ]);
    // the case has the same shape and verdict as without a trace
    const strip = (x: CaseFile) => ({
      verdict: x.verdict,
      risk: x.riskScore,
      steps: x.steps.map((s) => [s.agent, s.status, s.findings.map((f) => f.id)]),
    });
    expect(strip(CaseFileSchema.parse(c))).toEqual(strip(plain));
  }, 30_000);

  it('masks the input and cuts it to 80 characters', async () => {
    const entries: TraceEntry[] = [];
    const t = traceTools(tools(), 'message', (e) => entries.push(e));
    await t.analyzeText({
      text: `${TEXT} ${'more text '.repeat(20)}`,
      kind: 'message',
      lang: 'en',
    });
    expect(entries[0]!.input.length).toBeLessThanOrEqual(80);
    expect(entries[0]!.input).not.toContain('98765 43210');
    expect(entries[0]!.input.startsWith('message: ')).toBe(true);
  });

  it('records a failing tool and still throws', async () => {
    const entries: TraceEntry[] = [];
    const t = traceTools(
      tools({ linkIntel: () => Promise.reject(new TypeError('down')) }),
      'link',
      (e) => entries.push(e),
    );
    await expect(t.linkIntel('https://x.example/a?token=secret')).rejects.toThrow('down');
    expect(entries).toEqual([
      expect.objectContaining({
        tool: 'linkIntel',
        ok: false,
        output: 'TypeError',
        input: 'x.example',
      }),
    ]);
  });

  it('summarises files by type and size, never by name', async () => {
    const entries: TraceEntry[] = [];
    const t = traceTools(tools(), 'planner', (e) => entries.push(e));
    await t.decodeQr(
      new File([new Uint8Array(2048)], 'aadhaar-card-photo.png', { type: 'image/png' }),
    );
    expect(entries[0]).toMatchObject({ input: 'image/png, 2 KB', output: 'no answer' });
  });
});

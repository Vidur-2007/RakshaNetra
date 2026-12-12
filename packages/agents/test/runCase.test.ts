import {
  AGENT_IDS,
  CaseFileSchema,
  CaseSummaryRequestSchema,
  LinkIntelSchema,
  MediaReportSchema,
  PaymentScreenshotReportSchema,
  VoiceReportSchema,
  sha256Hex,
  type AgentId,
  type CaseFile,
  type OcrResult,
} from '@akshi/contracts';
import arrestJson from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import linkJson from '@akshi/contracts/fixtures/snow/link-young-domain.json';
import mediaJson from '@akshi/contracts/fixtures/snow/media-ai-portrait.json';
import paymentJson from '@akshi/contracts/fixtures/snow/payment-edited.json';
import voiceJson from '@akshi/contracts/fixtures/snow/voice-authority-demand.json';
import { analyze } from '@akshi/engine';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAgents, runCase, type CaseInput, type Toolbox } from '../src/index';

const arrest = CaseFileSchema.parse(arrestJson);
const LINK = LinkIntelSchema.parse(linkJson);
const MEDIA = MediaReportSchema.parse(mediaJson);
const VOICE = VoiceReportSchema.parse(voiceJson);
const PAYMENT = PaymentScreenshotReportSchema.parse(paymentJson);

const preview = (kind: string) => arrest.inputs.find((i) => i.kind === kind)?.preview ?? '';
const ARREST_TEXT = preview('text');
const QR_PAYLOAD = preview('qr');

const ocr = (text: string): OcrResult => ({
  text,
  boxes: [],
  width: 100,
  height: 100,
  confidence: 90,
  langs: ['en'],
});

/** Text checks run the real engine, offline; every other tool is a fake. */
function fakeTools(over: Partial<Toolbox> = {}) {
  let tick = 0;
  const tools = {
    analyzeText: ({ text, kind, lang, qrPayload }) =>
      analyze({
        kind,
        text,
        lang,
        ...(kind === 'url' ? { url: text } : {}),
        ...(qrPayload ? { qrPayload } : {}),
        options: { cloudAI: false, expandLinks: false, domainAge: false },
      }),
    ocrImage: () => Promise.resolve(ocr('')),
    decodeQr: () => Promise.resolve(null),
    analyzeImage: () => Promise.resolve(MEDIA),
    analyzeVideo: () => Promise.resolve({ ...MEDIA, kind: 'video' }),
    analyzeVoice: () => Promise.resolve(VOICE),
    quickImageSignals: () => Promise.resolve([]),
    elaHotspots: () => Promise.resolve([]),
    linkIntel: () => Promise.resolve(LINK),
    checkPayment: () => Promise.resolve(PAYMENT),
    similar: () => Promise.resolve([]),
    summarize: () => Promise.resolve(null),
    now: () => new Date(Date.UTC(2026, 11, 12) + tick++),
    ...over,
  } satisfies Toolbox;
  for (const name of Object.keys(tools) as (keyof typeof tools)[]) vi.spyOn(tools, name);
  return tools;
}

const file = (name: string, type: string) => new File([`sample ${name}`], name, { type });
const input = (over: Partial<CaseInput>): CaseInput => ({ files: [], lang: 'en', ...over });
const step = (c: CaseFile, agent: AgentId) => c.steps.find((s) => s.agent === agent)!;
const statuses = (c: CaseFile) => Object.fromEntries(c.steps.map((s) => [s.agent, s.status]));
const ids = (c: CaseFile, agent: AgentId) => step(c, agent).findings.map((f) => f.id);

async function run(over: Partial<CaseInput>, tools: Toolbox) {
  const updates: CaseFile[] = [];
  const c = CaseFileSchema.parse(await runCase(input(over), tools, (u) => updates.push(u)));
  return { c, updates };
}

// a failing tool logs a warning for developers; keep the test output readable
beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => vi.restoreAllMocks());

// LangGraph's first import takes seconds when the whole suite runs at once; pay it here, not in a test
beforeAll(() => loadAgents(), 30_000);

describe('a text-only case', () => {
  it('runs the message agent and skips the rest', async () => {
    const tools = fakeTools();
    const { c } = await run({ text: 'Lunch at one tomorrow? Bring the books.' }, tools);
    expect(statuses(c)).toEqual({
      planner: 'done',
      message: 'done',
      link: 'skipped',
      payment: 'skipped',
      media: 'skipped',
      voice: 'skipped',
      intel: 'done',
      reconciler: 'done',
      summary: 'done',
    });
    expect(c.verdict).toBe('no_signs');
    expect(step(c, 'planner').summary).toBe('1 agent: Message.');
    expect(step(c, 'link').summary).toBe('No links found.');
    expect(c.inputs).toHaveLength(1);
    expect(c.inputs[0]?.sha256).toBe(await sha256Hex('Lunch at one tomorrow? Bring the books.'));
    expect(c.scanIds).toHaveLength(1);
    expect(c.aiSummaryUsed).toBe(false);
    expect(c.summary).toMatch(/^No warning signs found/);
    expect(tools.linkIntel).not.toHaveBeenCalled();
    expect(tools.ocrImage).not.toHaveBeenCalled();
  });

  it('needs no browser page', () => {
    expect('document' in globalThis).toBe(false);
  });
});

describe('a text with a link', () => {
  it('runs the link agent on a link only the message agent found', async () => {
    const tools = fakeTools();
    // no scheme: the planner does not see it, the engine does
    const text = 'Your KYC is pending. Update at kyc-update-portal.cyou today';
    const { c, updates } = await run({ text }, tools);
    expect(step(c, 'planner').summary).toBe('1 agent: Message.');
    expect(tools.linkIntel).toHaveBeenCalledTimes(1);
    expect(tools.linkIntel).toHaveBeenCalledWith(expect.stringContaining('kyc-update-portal.cyou'));
    expect(step(c, 'link').status).toBe('done');
    expect(c.links).toEqual([LINK]);
    expect(c.entities.domains).toEqual(['kyc-update-portal.cyou']);
    // the finding points at the message that held the link
    for (const f of step(c, 'link').findings) expect(f.evidenceIds).toEqual([c.inputs[0]?.id]);
    // link starts after message is done
    const started = updates.find((u) => step(u, 'link').status === 'running')!;
    expect(step(started, 'message').status).toBe('done');
  });

  it('looks up each address once and at most five', async () => {
    const tools = fakeTools();
    const many = Array.from({ length: 7 }, (_, i) => `https://kyc-update-${i}.cyou/a`);
    const { c } = await run({ text: `Verify: ${many.join(' ')} ${many[0]}` }, tools);
    expect(tools.linkIntel).toHaveBeenCalledTimes(5);
    expect(step(c, 'link').summary).toContain('2 links could not be checked');
  });

  it('still looks up the link when the text check fails', async () => {
    const tools = fakeTools({ analyzeText: () => Promise.reject(new Error('engine')) });
    const { c } = await run({ text: 'see https://kyc-update-portal.cyou/login' }, tools);
    expect(step(c, 'message').status).toBe('failed');
    expect(step(c, 'message').summary).not.toContain('engine');
    expect(step(c, 'link').status).toBe('done');
  });

  it('gives up on a slow lookup after six seconds', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const tools = fakeTools({ linkIntel: () => new Promise(() => undefined) });
      const done = run({ text: 'see https://kyc-update-portal.cyou/login' }, tools);
      await vi.waitFor(async () => {
        await vi.advanceTimersByTimeAsync(1000);
        expect(vi.getTimerCount()).toBe(0);
        expect(tools.summarize).toHaveBeenCalled();
      });
      expect(step((await done).c, 'link').status).toBe('skipped');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the digital-arrest inputs', () => {
  const files = [
    file('officer-id-card.jpg', 'image/jpeg'),
    file('voice-note-officer.ogg', 'audio/ogg'),
    file('qr-clear-your-name.png', 'image/png'),
  ];
  const arrestTools = (over: Partial<Toolbox> = {}) =>
    fakeTools({
      decodeQr: (f) => Promise.resolve((f as File).name.startsWith('qr-') ? QR_PAYLOAD : null),
      similar: () => Promise.resolve(arrest.similar),
      ...over,
    });

  it('joins every input into one scam case', async () => {
    const tools = arrestTools();
    const { c } = await run({ text: ARREST_TEXT, files }, tools);

    expect(c.inputs.map((i) => i.kind)).toEqual(['text', 'image', 'audio', 'qr']);
    expect(step(c, 'planner').summary).toBe('4 agents: Message, Link, Media, Voice.');
    expect(statuses(c)).toEqual({ ...statuses(arrest), payment: 'skipped' });
    expect(c.verdict).toBe(arrest.verdict);
    expect(c.riskScore).toBe(arrest.riskScore);
    expect(c.confidence).toBe(arrest.confidence);
    expect(c.entities).toEqual(arrest.entities);
    expect(c.similar).toEqual(arrest.similar);
    expect(c.sample).toBe(false);

    for (const agent of ['link', 'media', 'voice'] as const) {
      expect(new Set(ids(c, agent)), agent).toEqual(new Set(ids(arrest, agent)));
      expect(step(c, agent).riskScore, agent).toBe(step(arrest, agent).riskScore);
    }
    expect(ids(c, 'message')).toEqual(
      expect.arrayContaining(['msg.THREAT_LEGAL', 'msg.SECRECY', 'msg.AUTHORITY_CLAIM']),
    );
    expect(tools.ocrImage).toHaveBeenCalledTimes(1); // the QR image needs no OCR
  });

  it('every finding and report points at an input of this case', async () => {
    const { c } = await run({ text: ARREST_TEXT, files }, arrestTools());
    const known = new Set(c.inputs.map((i) => i.id));
    const findings = c.steps.flatMap((s) => s.findings);
    expect(findings.length).toBeGreaterThan(10);
    for (const f of findings) {
      expect(f.evidenceIds.length, f.id).toBeGreaterThan(0);
      for (const id of f.evidenceIds) expect(known.has(id), f.id).toBe(true);
    }
    for (const r of [...c.media, ...c.voice]) expect(c.inputs).toContainEqual(r.evidence);
    // hashed from the file itself, not from the report
    const photo = c.inputs.find((i) => i.kind === 'image');
    expect(photo?.sha256).toBe(await sha256Hex(files[0]!));
  });

  it('keeps titles in English when the person uses another language', async () => {
    const { c } = await run({ text: ARREST_TEXT, files, lang: 'hi' }, arrestTools());
    for (const f of c.steps.flatMap((s) => s.findings)) expect(f.title).toMatch(/^[\p{ASCII}’]+$/u);
    expect(c.summary).toMatch(/\p{Script=Devanagari}/u);
  });

  it('the link agent does not wait for a slow voice note', async () => {
    let finishVoice: (() => void) | undefined;
    const tools = arrestTools({
      analyzeVoice: () => new Promise((resolve) => (finishVoice = () => resolve(VOICE))),
    });
    let latest: CaseFile | undefined;
    const done = runCase(input({ text: ARREST_TEXT, files }), tools, (c) => (latest = c));
    await vi.waitFor(() => expect(step(latest!, 'link').status).toBe('done'));
    expect(step(latest!, 'voice').status).toBe('running');
    expect(step(latest!, 'intel').status).toBe('queued');
    finishVoice!();
    expect(step(await done, 'voice').status).toBe('done');
  });
});

describe('updates', () => {
  it('sends a new, valid CaseFile for every step change, in order', async () => {
    const { c, updates } = await run({ text: ARREST_TEXT }, fakeTools());
    expect(new Set(updates).size).toBe(updates.length);
    expect(updates.at(-1)).toEqual(c);
    expect(updates[0]?.steps.every((s) => s.status === 'queued')).toBe(true);
    for (const u of updates) CaseFileSchema.parse(u);
    expect(new Set(updates.map((u) => u.id)).size).toBe(1);
    // an update already handed out never changes
    expect(updates[0]?.inputs).toEqual([]);
    for (const agent of ['planner', 'message', 'link', 'reconciler', 'summary'] as const) {
      const seen = updates.map((u) => step(u, agent).status);
      expect(
        seen.filter((s, i) => s !== seen[i - 1]),
        agent,
      ).toEqual(['queued', 'running', 'done']);
    }
    for (const s of c.steps) if (s.status === 'done') expect(s.endedAt! > s.startedAt!).toBe(true);
  });
});

describe('images', () => {
  it('sends a payment screenshot to the payment agent', async () => {
    const tools = fakeTools({ ocrImage: () => Promise.resolve(ocr(PAYMENT.ocrText)) });
    const { c } = await run({ files: [file('paid.png', 'image/png')] }, tools);
    expect(c.inputs[0]?.kind).toBe('payment_screenshot');
    expect(ids(c, 'payment')).toEqual(['pay.AMOUNT_CONSISTENT', 'pay.EDITED_REGION']);
    expect(step(c, 'payment').riskScore).toBe(75);
    expect(c.payments[0]?.evidence).toEqual(c.inputs[0]);
    expect(c.summary).toMatch(/Confirm the money in your bank app, not in a screenshot\.$/);
    expect(step(c, 'message').status).toBe('skipped');
    expect(step(c, 'media').status).toBe('skipped');
  });

  it('reads a message screenshot as text and only looks at its metadata', async () => {
    const tools = fakeTools({
      ocrImage: () => Promise.resolve(ocr(ARREST_TEXT)),
      quickImageSignals: () =>
        Promise.resolve([{ id: 'EDITING_SOFTWARE_TAG', level: 'notice', note: 'Canva' }]),
    });
    const { c } = await run({ files: [file('chat.png', 'image/png')] }, tools);
    expect(tools.analyzeImage).not.toHaveBeenCalled();
    expect(step(c, 'message').riskScore).toBeGreaterThanOrEqual(70);
    expect(ids(c, 'media')).toEqual(['media.EDITING_SOFTWARE_TAG']);
    expect(step(c, 'media').riskScore).toBeNull();
    expect(c.verdict).toBe('scam');
  });

  it('a photo alone never makes the case a scam', async () => {
    const { c } = await run({ files: [file('face.jpg', 'image/jpeg')] }, fakeTools());
    expect(c.verdict).toBe('suspicious');
    expect(c.riskScore).toBe(60);
  });
});

describe('offline and failing tools', () => {
  it('finishes without the internet', async () => {
    const tools = fakeTools({
      linkIntel: () => Promise.resolve(null),
      summarize: () => Promise.resolve(null),
    });
    const { c } = await run({ text: ARREST_TEXT }, tools);
    expect(step(c, 'link')).toMatchObject({ status: 'skipped', riskScore: null, findings: [] });
    expect(step(c, 'link').summary).toContain('needs the internet');
    expect(step(c, 'summary').status).toBe('done');
    expect(c.links).toEqual([]);
    expect(c.verdict).toBe('scam');
    expect(c.aiSummaryUsed).toBe(false);
    expect(c.summary).toMatch(/^This looks like a scam\./);
  });

  it('survives every tool throwing, and says nothing could be checked', async () => {
    const fail = () => Promise.reject(new Error('secret detail'));
    const tools = fakeTools({
      analyzeText: fail,
      ocrImage: fail,
      decodeQr: fail,
      analyzeImage: fail,
      analyzeVoice: fail,
      linkIntel: fail,
      similar: fail,
      summarize: fail,
    });
    const files = [file('a.jpg', 'image/jpeg'), file('b.ogg', 'audio/ogg')];
    const { c } = await run({ text: ARREST_TEXT, files }, tools);
    expect(c.steps.every((s) => !['queued', 'running'].includes(s.status))).toBe(true);
    expect(c.summary).toMatch(/^Nothing here could be checked\./);
    expect(tools.summarize).not.toHaveBeenCalled();
    expect(JSON.stringify(c)).not.toContain('secret detail');
  });

  it('skips media and voice while @akshi/media is the stub', async () => {
    const tools = fakeTools({
      analyzeImage: () =>
        Promise.resolve({ ...MEDIA, available: false, level: 'not_checked', signals: [] }),
      analyzeVoice: () =>
        Promise.resolve({ ...VOICE, available: false, analysis: null, flags: [], transcript: '' }),
    });
    const files = [file('a.jpg', 'image/jpeg'), file('b.ogg', 'audio/ogg')];
    const { c } = await run({ files }, tools);
    expect(step(c, 'media')).toMatchObject({ status: 'skipped', riskScore: null });
    expect(step(c, 'voice')).toMatchObject({ status: 'skipped', riskScore: null });
    expect(c.media).toHaveLength(1);
    expect(c.voice).toHaveLength(1);
  });

  it('handles an empty case and an unreadable file', async () => {
    const empty = await run({ text: '  ' }, fakeTools());
    expect(step(empty.c, 'planner').summary).toBe('Nothing to check.');
    const { c } = await run(
      { files: [file('app.apk', 'application/vnd.android.package-archive')] },
      fakeTools(),
    );
    expect(c.inputs).toEqual([]);
    expect(step(c, 'planner').findings[0]).toMatchObject({ level: 'info', detail: 'app.apk' });
  });
});

describe('the summary', () => {
  it('sends masked, valid findings and uses the AI answer', async () => {
    const tools = fakeTools({
      linkIntel: () =>
        Promise.resolve({
          ...LINK,
          findings: [
            { id: 'link.x', level: 'critical', title: 'Call 98765 00021 now', evidenceIds: [] },
          ],
        }),
      summarize: () => Promise.resolve({ summary: ' From the AI. ', provider: 'groq' }),
    });
    const { c } = await run({ text: ARREST_TEXT, lang: 'te' }, tools);
    expect(c.summary).toContain(' From the AI. ');
    // the verdict and the advice around it are ours
    expect(c.summary).toMatch(/1930/);
    expect(c.aiSummaryUsed).toBe(true);
    const request = CaseSummaryRequestSchema.parse(vi.mocked(tools.summarize).mock.calls[0]?.[0]);
    expect(request).toMatchObject({ lang: 'te', verdict: c.verdict, riskScore: c.riskScore });
    expect(request.findings.length).toBeGreaterThan(3);
    expect(JSON.stringify(request)).not.toContain('98765');
    // the AI only writes the text: without it the numbers are the same
    const { c: offline } = await run(
      { text: ARREST_TEXT, lang: 'te' },
      fakeTools({ linkIntel: tools.linkIntel }),
    );
    const { verdict, riskScore, confidence } = offline;
    expect(c).toMatchObject({ verdict, riskScore, confidence });
  });
});

describe('the intel agent', () => {
  const earlier = (over: Partial<CaseFile>) => ({
    id: 'old',
    verdict: 'scam' as const,
    sample: false,
    entities: arrest.entities,
    ...over,
  });

  it('recognises an entity from an earlier scam case', async () => {
    const { c } = await run({ text: ARREST_TEXT, earlierCases: [earlier({})] }, fakeTools());
    expect(ids(c, 'intel')).toEqual(['intel.seen_before', 'intel.same_campaign']);
    expect(step(c, 'intel').riskScore).toBe(20);
    expect(step(c, 'intel').findings[0]?.detail).toContain('+919876500021');
  });

  it('ignores sample cases and cases that were not scams', async () => {
    const earlierCases = [earlier({ sample: true }), earlier({ verdict: 'no_signs' })];
    const { c } = await run({ text: ARREST_TEXT, earlierCases }, fakeTools());
    expect(ids(c, 'intel')).toEqual([]);
    expect(step(c, 'intel').riskScore).toBe(0);
  });

  it.each([['98765 00021'], ['cbi-clearance-portal.example']])(
    'recognises %s on the blocklist',
    async (blocked) => {
      const tools = fakeTools({
        analyzeText: ({ text, lang }) =>
          analyze({
            kind: 'message',
            text,
            lang,
            options: { expandLinks: false, domainAge: false, blocklist: [blocked] },
          }),
      });
      const { c } = await run({ text: ARREST_TEXT }, tools);
      expect(ids(c, 'intel')).toEqual(['intel.blocklisted']);
      expect(step(c, 'intel').findings[0]?.evidenceIds).toEqual([c.inputs[0]?.id]);
    },
  );
});

describe('aborting', () => {
  it('rejects at once, ends the open steps and sends nothing afterwards', async () => {
    const abort = new AbortController();
    let finishVoice: (() => void) | undefined;
    const tools = fakeTools({
      // ignores the signal, like a tool that cannot stop
      analyzeVoice: () => new Promise((resolve) => (finishVoice = () => resolve(VOICE))),
    });
    const updates: CaseFile[] = [];
    const done = runCase(
      input({ text: ARREST_TEXT, files: [file('b.ogg', 'audio/ogg')] }),
      tools,
      (c) => updates.push(c),
      abort.signal,
    );
    await vi.waitFor(() => expect(step(updates.at(-1)!, 'voice').status).toBe('running'));
    abort.abort();
    await expect(done).rejects.toMatchObject({ name: 'AbortError' });

    const last = CaseFileSchema.parse(updates.at(-1));
    expect(step(last, 'planner').status).toBe('done');
    expect(step(last, 'voice')).toMatchObject({ status: 'failed', summary: 'Stopped.' });
    expect(step(last, 'summary')).toMatchObject({ status: 'skipped', summary: 'Stopped.' });

    const count = updates.length;
    finishVoice!();
    await new Promise((r) => setTimeout(r, 20));
    expect(updates).toHaveLength(count);
    expect(tools.summarize).not.toHaveBeenCalled();
  });

  it('does nothing when already aborted', async () => {
    const onUpdate = vi.fn();
    await expect(
      runCase(input({ text: 'hi' }), fakeTools(), onUpdate, AbortSignal.abort()),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('passes the signal to the tools that can stop', async () => {
    const { signal } = new AbortController();
    const tools = fakeTools();
    const files = [file('a.jpg', 'image/jpeg'), file('b.ogg', 'audio/ogg')];
    await runCase(input({ files }), tools, () => undefined, signal);
    expect(tools.analyzeImage).toHaveBeenCalledWith(files[0], { signal });
    expect(tools.analyzeVoice).toHaveBeenCalledWith(files[1], { lang: 'en', signal });
  });
});

describe('loading', () => {
  it('loadAgents resolves with the same runCase', async () => {
    expect((await loadAgents()).runCase).toBe(runCase);
  });

  it('covers every agent id', async () => {
    const { c } = await run({ text: 'hello' }, fakeTools());
    expect(c.steps.map((s) => s.agent)).toEqual([...AGENT_IDS]);
  });
});

describe('scam patterns without an engine signal', () => {
  it('a money-mule offer gets its finding and at least "suspicious"', async () => {
    const { c } = await run(
      { text: 'Earn 20000 a month from home. Rent your bank account to us, we pay commission.' },
      fakeTools(),
    );
    expect(ids(c, 'message')).toContain('scam.money_mule');
    expect(step(c, 'message').riskScore).toBeGreaterThanOrEqual(55);
    expect(c.verdict).not.toBe('no_signs');
  });

  it('a sextortion threat makes the case a scam', async () => {
    const { c } = await run(
      { text: 'I have recorded your video call. Pay or I will send it to all your contacts.' },
      fakeTools(),
    );
    expect(ids(c, 'message')).toContain('scam.sextortion');
    expect(c.verdict).toBe('scam');
  });
});

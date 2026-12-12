import { runCase } from '@akshi/agents';
import { CaseFileSchema, PaymentScreenshotReportSchema } from '@akshi/contracts';
import linkFixture from '@akshi/contracts/fixtures/snow/link-young-domain.json';
import { maskPII } from '@akshi/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { peekResult } from '@/lib/scan';
import { useSession } from '@/lib/session';
import { useAppStore } from '@/lib/store';
import type { EngineModule } from '@/lib/engineLoader';
import { createToolbox, linkToSend } from './toolbox';

// the real OCR needs a browser
const ocrImage = vi.hoisted(() => vi.fn<EngineModule['ocrImage']>());
vi.mock('@/lib/engineLoader', async (original) => {
  const real = await original<{ loadEngine: () => Promise<object> }>();
  return { ...real, loadEngine: async () => ({ ...(await real.loadEngine()), ocrImage }) };
});

const fetchMock = vi.fn<typeof fetch>();
const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => Response.json(body, { status }));
const sentUrl = () =>
  new URL(String(fetchMock.mock.calls[0]![0]), 'http://app.test').searchParams.get('url');
const summaryRequest = {
  lang: 'en',
  verdict: 'scam',
  riskScore: 80,
  findings: [{ level: 'warning', title: 'Call 9876543210 now' }],
} as const;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  useAppStore.setState({ online: true, aiOptIn: false, lang: 'en' });
  useSession.setState({ aiCalls: 0 });
});
afterEach(() => vi.unstubAllGlobals());

describe('linkToSend', () => {
  const send = (url: string) => linkToSend(url, maskPII);

  it('keeps an ordinary link as it is', () => {
    expect(send('https://shop.example.com/a?id=12&x=y')).toBe(
      'https://shop.example.com/a?id=12&x=y',
    );
    expect(send('bit.ly/abc')).toBe('http://bit.ly/abc');
  });

  it('removes personal details, the fragment and the user name', () => {
    expect(send('https://a.example.com/?m=9876543210&e=ravi%40mail.com&k=1#tok')).toBe(
      'https://a.example.com/?m=&e=&k=1',
    );
    expect(send('https://a.example.com/?9876543210')).toBe('https://a.example.com/');
    expect(send('https://sbi.co.in@evil.example.com/x')).toBe('https://evil.example.com/x');
  });

  it('keeps the target of a redirect link, without its personal details', () => {
    const sent = send(
      `https://r.example.com/?to=${encodeURIComponent('https://evil.example.com/?p=9876543210')}`,
    );
    expect(new URL(sent!).searchParams.get('to')).toBe('https://evil.example.com/?p=');
  });

  it('sends nothing that is not a web address', () => {
    for (const url of ['upi://pay?pa=x@ybl', 'file:///etc/passwd', 'javascript:alert(1)', ''])
      expect(send(url), url).toBeNull();
  });
});

describe('link check', () => {
  it('returns the checked answer under the link the person gave', async () => {
    answer(linkFixture);
    const url = 'https://cbi-clearance-portal.example/verify?m=9876543210';
    const intel = await createToolbox().linkIntel(url);
    expect(intel).toEqual({ ...linkFixture, url });
    expect(sentUrl()).toBe('https://cbi-clearance-portal.example/verify?m=');
  });

  it('is null for errors, bad answers and a broken connection', async () => {
    const { linkIntel } = createToolbox();
    answer({ error: { code: 'rate_limited', message: '' } }, 429);
    expect(await linkIntel('https://a.example.com')).toBeNull();
    answer({ ...linkFixture, riskScore: 400 });
    expect(await linkIntel('https://a.example.com')).toBeNull();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await linkIntel('https://a.example.com')).toBeNull();
  });

  it('makes no request offline or after the person left', async () => {
    answer(linkFixture);
    const left = new AbortController();
    left.abort();
    expect(await createToolbox({ signal: left.signal }).linkIntel('https://a.example')).toBeNull();
    useAppStore.setState({ online: false });
    expect(await createToolbox().linkIntel('https://a.example')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('AI summary', () => {
  it('asks only when the AI second opinion is on, with masked titles', async () => {
    answer({ summary: 'Do not call them back.', provider: 'groq' });
    const { summarize } = createToolbox();
    const req = { ...summaryRequest, findings: [...summaryRequest.findings] };
    expect(await summarize(req)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    useAppStore.setState({ aiOptIn: true });
    expect(await summarize(req)).toEqual({
      summary: 'Do not call them back.',
      provider: 'groq',
    });
    const [path, init] = fetchMock.mock.calls[0]!;
    expect(path).toBe('/api/case/summary');
    expect(String(init?.body)).not.toContain('9876543210');
    expect(useSession.getState().aiCalls).toBe(1);
  });

  it('is null when the server has no summary or the person is offline', async () => {
    useAppStore.setState({ aiOptIn: true });
    const req = { ...summaryRequest, findings: [...summaryRequest.findings] };
    answer({ error: { code: 'upstream_unavailable', message: '' } }, 503);
    expect(await createToolbox().summarize(req)).toBeNull();
    useAppStore.setState({ online: false });
    expect(await createToolbox().summarize(req)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('on-device tools', () => {
  it('checks text without any request and saves the scan', async () => {
    const result = await createToolbox().analyzeText({
      text: 'Your SBI account will be blocked. Update KYC at http://sbi-kyc.xyz and share OTP',
      kind: 'message',
      lang: 'en',
    });
    expect(result.riskScore).toBeGreaterThan(40);
    expect(fetchMock).not.toHaveBeenCalled();
    // jsdom has no IndexedDB, so this is the copy the kit keeps for this tab
    expect(peekResult(result.id)).toBe(result);
  });

  it('uses the AI-image model only when the person allowed it', async () => {
    const media = await import('@akshi/media');
    const spy = vi.spyOn(media, 'analyzeImage').mockRejectedValue(new Error('stop'));
    const file = new Blob(['x'], { type: 'image/png' });
    await createToolbox()
      .analyzeImage(file)
      .catch(() => undefined);
    await createToolbox({ useModel: true })
      .analyzeImage(file)
      .catch(() => undefined);
    expect(spy.mock.calls.map(([, opts]) => opts?.useModel)).toEqual([false, true]);
    spy.mockRestore();
  });

  it('checks a payment screenshot with the text the planner already read', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('no pictures here')));
    ocrImage.mockResolvedValue({
      text: 'Payment failed\n₹500\nPaid to\nAsha General Store\n10 Dec 2026\nUTR 000012345678',
      confidence: 90,
      langs: ['en'],
      width: 780,
      height: 1520,
      boxes: [],
    });
    const tools = createToolbox();
    const file = new File(['x'], 'receipt.png', { type: 'image/png' });
    await tools.ocrImage(file, 'en');
    const report = PaymentScreenshotReportSchema.parse(await tools.checkPayment(file, 'en'));
    expect(ocrImage).toHaveBeenCalledTimes(1);
    expect(report).toMatchObject({ outcome: 'issues_found', fields: { amount: 500 } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('finds no similar sample scam for one ordinary word', async () => {
    expect(await createToolbox().similar('text')).toEqual([]);
  });
});

describe('a whole case', () => {
  const input = {
    text: 'Your parcel is held. Pay the fee at https://cbi-clearance-portal.example/verify today',
    files: [],
    lang: 'en' as const,
  };

  it('uses the link check and finishes', async () => {
    answer(linkFixture);
    const done = CaseFileSchema.parse(await runCase(input, createToolbox(), () => undefined));
    expect(done.links).toHaveLength(1);
    expect(done.steps.find((s) => s.agent === 'link')?.status).toBe('done');
    expect(done.summary?.trim()).toBeTruthy();
    // a whole case runs every agent: seconds under a loaded full suite
  }, 30_000);

  it('finishes offline with a summary made on the device', async () => {
    useAppStore.setState({ online: false });
    const done = CaseFileSchema.parse(await runCase(input, createToolbox(), () => undefined));
    expect(done.links).toEqual([]);
    expect(done.steps.find((s) => s.agent === 'link')?.status).toBe('skipped');
    expect(done.summary?.trim()).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30_000);
});

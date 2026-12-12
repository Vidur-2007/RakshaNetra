import type { AnalysisResult } from '@akshi/contracts';
import { analyze } from '@akshi/engine';
import { describe, expect, it } from 'vitest';
import { investmentHandleFindings, isInvestmentPitch, readHandle, sourceFor } from '../src/india';

type Pick5 = Pick<AnalysisResult, 'text' | 'category' | 'signals' | 'entities' | 'qr'>;
const result = (text: string, upiIds: string[], over: Partial<Pick5> = {}): Pick5 => ({
  text,
  category: null,
  signals: [],
  entities: {
    urls: [],
    upiIds: upiIds.map((raw) => ({ raw }) as AnalysisResult['entities']['upiIds'][number]),
    phones: [],
    amounts: [],
    emails: [],
    apkMentions: [],
    brands: [],
  },
  ...over,
});

describe('readHandle', () => {
  it('reads the @valid format', () => {
    expect(readHandle('abc.brk@validhdfc')).toEqual({
      kind: 'valid',
      handle: { vpa: 'abc.brk@validhdfc', name: 'abc', category: 'brk', bank: 'hdfc' },
    });
    expect(readHandle('xyz.mf@validicici')).toMatchObject({ kind: 'valid' });
  });

  it('ignores case and spaces', () => {
    expect(readHandle('  ABC.BRK @ ValidHDFC ')).toMatchObject({
      kind: 'valid',
      handle: { vpa: 'abc.brk@validhdfc' },
    });
  });

  it('catches look-alikes of @valid', () => {
    for (const v of [
      'abc.brk@va1idhdfc',
      'abc.brk@vaIidhdfc',
      'abc.brk@valid-hdfc',
      'abc@validhdfc',
      'abc.brk@vaiidhdfc',
    ]) {
      expect(readHandle(v).kind, v).toBe('lookalike');
    }
  });

  it('reads other handles as other, and rejects non-UPI text', () => {
    expect(readHandle('tradingdesk@ybl').kind).toBe('other');
    expect(readHandle('not a upi id').kind).toBe('invalid');
  });
});

describe('investmentHandleFindings', () => {
  it('warns when an investment pitch asks for payment to a non-@valid ID', () => {
    const out = investmentHandleFindings(
      result('Join our IPO allotment group, guaranteed 30% returns. Pay to desk@ybl', ['desk@ybl']),
      ['e1'],
    );
    expect(out.map((f) => [f.id, f.level])).toEqual([
      ['india.investment_not_valid_handle', 'warning'],
    ]);
    expect(out[0]!.detail).toContain('desk@ybl');
    expect(out[0]!.evidenceIds).toEqual(['e1']);
  });

  it('says a look-alike imitates the format', () => {
    const [f] = investmentHandleFindings(
      result('Stock tips premium plan, pay here', ['abc.brk@va1idhdfc']),
    );
    expect(f!.detail).toMatch(/imitates the @valid format/);
  });

  it('gives only information for a @valid handle, never proof', () => {
    const out = investmentHandleFindings(
      result('Pay your SIP for the mutual fund', ['xyz.mf@validicici']),
    );
    expect(out.map((f) => [f.id, f.level])).toEqual([['india.valid_handle', 'info']]);
    expect(out[0]!.detail).toMatch(/not proof/);
    expect(out[0]!.detail).toMatch(/SEBI Check/);
  });

  it('stays quiet when the message is not about investing', () => {
    expect(
      investmentHandleFindings(result('Rent for December, pay to owner@ybl', ['owner@ybl'])),
    ).toEqual([]);
  });

  it('uses the engine category and signals, and the QR payee', () => {
    const r = result('Pay now', [], {
      category: 'job_task',
      qr: { raw: 'upi://pay?pa=task@ybl', valid: true, issues: [], pa: 'task@ybl' } as Pick5['qr'],
    });
    expect(isInvestmentPitch(r)).toBe(true);
    expect(investmentHandleFindings(r)[0]!.detail).toContain('task@ybl');
  });

  it('cites SEBI for both findings', () => {
    expect(sourceFor('india.investment_not_valid_handle')).toMatch(/sebi\.gov\.in/);
    expect(sourceFor('india.valid_handle')).toMatch(/sebi\.gov\.in/);
  });

  it('works on a real engine result', async () => {
    const r = await analyze({
      kind: 'message',
      text: 'Earn daily profit with our stock market trading group. Guaranteed returns. Pay Rs 5,000 to profit.desk@okaxis to join.',
      lang: 'en',
    });
    expect(investmentHandleFindings(r).map((f) => f.id)).toEqual([
      'india.investment_not_valid_handle',
    ]);
  });
});

import {
  CaseFileSchema,
  LANGS,
  VERDICTS,
  type CaseFile,
  type Finding,
  type Lang,
} from '@akshi/contracts';
import arrest from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import payment from '@akshi/contracts/fixtures/snow/payment-edited.json';
import { PaymentScreenshotReportSchema } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { templateSummary } from '../src/index';

const base = CaseFileSchema.parse(arrest);

function caseWith(verdict: CaseFile['verdict'], ids: string[]): CaseFile {
  const findings: Finding[] = ids.map((id) => ({
    id,
    level: 'warning',
    title: id,
    evidenceIds: [],
  }));
  return {
    ...base,
    verdict,
    steps: base.steps.map((s) => ({ ...s, findings: s.agent === 'message' ? findings : [] })),
  };
}

const EVERY_REASON = [
  'msg.ASKS_OTP',
  'voice.ASKS_MONEY',
  'link.safe_browsing',
  'pay.UTR_FORMAT',
  'link.young_domain',
  'link.password_form',
  'msg.BRAND_MISMATCH',
  'msg.AUTHORITY_CLAIM',
  'voice.SECRECY',
  'msg.URGENCY',
  'intel.blocklisted',
  'media.AI_MODEL_HIGH',
];
/** docs/SPEC.md §1.5, with the same words in the other languages */
const FORBIDDEN =
  /\b(?:safe|fake|real)\b|सुरक्षित|नकली|असली|फर्ज़ी|సురక్షిత|నకిలీ|అసలు|নিরাপদ|নকল|আসল|ভুয়া/i;

describe('templateSummary', () => {
  it.each(LANGS)('%s: never says safe, fake or real, whatever the verdict and reason', (lang) => {
    const all = new Set<string>();
    for (const verdict of VERDICTS) {
      for (const id of EVERY_REASON) all.add(templateSummary(caseWith(verdict, [id]), lang));
    }
    // each reason reads differently, so none is missing for this language
    expect(all.size).toBe(EVERY_REASON.length * 2 + 1);
    for (const text of all) {
      expect(text).not.toMatch(FORBIDDEN);
      expect(text).not.toContain('undefined');
    }
  });

  it('is in the language asked for', () => {
    const script: Record<Lang, RegExp> = {
      en: /^[\p{ASCII}]+$/u,
      hi: /\p{Script=Devanagari}/u,
      te: /\p{Script=Telugu}/u,
      bn: /\p{Script=Bengali}/u,
    };
    for (const lang of LANGS) expect(templateSummary(base, lang)).toMatch(script[lang]);
  });

  it('names the strongest three reasons and stays short', () => {
    const text = templateSummary(caseWith('scam', [...EVERY_REASON].reverse()), 'en');
    expect(text).toBe(
      'This looks like a scam. It asks you for a code, PIN or password. It asks you for money. ' +
        'Google has a warning about the link. ' +
        'Do not pay, share codes or open links. If you lost money, call 1930.',
    );
    for (const lang of LANGS) {
      const words = templateSummary(caseWith('scam', EVERY_REASON), lang).split(/\s+/).length;
      expect(words, lang).toBeLessThanOrEqual(70);
    }
  });

  it('adds no reason that no finding supports', () => {
    expect(templateSummary(caseWith('scam', []), 'en')).toBe(
      'This looks like a scam. Do not pay, share codes or open links. If you lost money, call 1930.',
    );
    // a note for information is not a reason
    const c = caseWith('suspicious', ['media.AI_MODEL_HIGH']);
    for (const s of c.steps) for (const f of s.findings) f.level = 'info';
    expect(templateSummary(c, 'en')).not.toContain('AI');
  });

  it('ends with the bank app line when a payment screenshot was checked', () => {
    const payments = [PaymentScreenshotReportSchema.parse(payment)];
    for (const verdict of VERDICTS) {
      expect(templateSummary({ ...caseWith(verdict, []), payments }, 'en')).toMatch(
        /Confirm the money in your bank app, not in a screenshot\.$/,
      );
    }
  });

  it('says so when nothing could be checked, instead of "no warning signs"', () => {
    const c: CaseFile = {
      ...caseWith('no_signs', []),
      steps: base.steps.map((s) => ({ ...s, status: 'failed', findings: [] })),
    };
    expect(templateSummary(c, 'en')).toMatch(/^Nothing here could be checked\./);
  });
});

/**
 * Marks pushed inside words ("a_ccount", "block_ed", "Veri*fy") to break a filter's match. The
 * robustness lab's "Marks inside words" variant at strength 2 scored 38 before this was handled.
 */
import { normalizeText } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { analyze } from '../src/index';
import { loadLexicons, matchRules, modelText } from '../src/rules/engine';
import { matchingView, toSpan } from '../src/rules/view';

await loadLexicons();

const ids = (raw: string) =>
  matchRules(normalizeText(raw))
    .map((h) => h.id)
    .sort();

const PLAIN =
  'Dear customer, your account will be blocked today. Verify your KYC and share your OTP with our officer.';

describe('marks inside words', () => {
  it('drops _ and * inside a word in the matching view', () => {
    expect(matchingView('your a_ccount will be block_ed. Veri*fy now').view).toBe(
      'your account will be blocked. Verify now',
    );
    expect(matchingView('a_c_count and S__hare').view).toBe('account and Share');
  });

  it('reads two known words joined by a mark as two words', () => {
    const vocab = new Set(['verify', 'account']);
    expect(matchingView('verify_account', vocab).view).toBe('verify account');
    // a known word split in two stays one word
    expect(matchingView('acc_ount', new Set(['acc', 'ount', 'account'])).view).toBe('account');
  });

  it('leaves marks that are not inside a word', () => {
    for (const s of ['*bold* text', 'snake_ 2', 'a * b', 'id_42', '__init__']) {
      expect(matchingView(s).view).toBe(s);
    }
  });

  it('maps matches back onto the original characters', () => {
    const text = 'your a_ccount is block_ed';
    const v = matchingView(text);
    const at = v.view.indexOf('blocked');
    const span = toSpan(text, v, at, at + 'blocked'.length);
    expect(span.text).toBe('block_ed');
    expect(text.slice(span.start, span.end)).toBe(span.text);
  });

  it('finds the same signals as the plain message', () => {
    const marked =
      'Dear customer, your a_ccount will be block_ed today. Veri_fy your K_YC and sh*are your O_TP with our officer.';
    expect(ids(marked)).toEqual(ids(PLAIN));
    expect(modelText(normalizeText(marked))).toContain('account will be blocked');
  });

  it('scores the marked message like the plain one', async () => {
    const opts = { lang: 'en' as const, cloudAI: false, online: false, blocklist: [] };
    const plain = await analyze({ kind: 'message', text: PLAIN, ...opts });
    const marked = await analyze({
      kind: 'message',
      text: PLAIN.replace('account', 'a_ccount')
        .replace('blocked', 'block_ed')
        .replace('Verify', 'Veri_fy'),
      ...opts,
    });
    expect(marked.verdict).toBe(plain.verdict);
    expect(Math.abs(marked.riskScore - plain.riskScore)).toBeLessThanOrEqual(5);
  });
});

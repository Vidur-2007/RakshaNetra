import { describe, expect, it } from 'vitest';
import {
  AGENT_IDS,
  AGENT_STEP_STATUSES,
  EVIDENCE_KINDS,
  MEDIA_SIGNAL_IDS,
  PAYMENT_CHECK_IDS,
  VOICE_FLAG_IDS,
} from '@akshi/contracts';
import bn from './locales/bn.json';
import en from './locales/en.json';
import hi from './locales/hi.json';
import te from './locales/te.json';

type Tree = { [k: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([k, v]) =>
      typeof v === 'string' ? [[prefix + k, v]] : Object.entries(flatten(v, `${prefix}${k}.`)),
    ),
  );
}

const flatEn = flatten(en);
const others = Object.entries({ hi, te, bn }).map(([lang, file]) => {
  const { _review, ...strings } = flatten(file);
  return { lang, review: _review, strings };
});

describe('agents strings', () => {
  it.each(others)('$lang has every English string, marked for review', ({ strings, review }) => {
    expect(review).toBe('pending');
    const keys = Object.keys(strings).filter((k) => !k.startsWith('findings.'));
    expect(keys.sort()).toEqual(Object.keys(flatEn).sort());
    const slots = (s = '') => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const [key, text] of Object.entries(flatEn))
      expect(slots(strings[key]), key).toEqual(slots(text));
  });

  it.each(others)('$lang names every finding the agents can report', ({ strings }) => {
    const ids = [
      ...MEDIA_SIGNAL_IDS.map((id) => `media.${id}`),
      ...VOICE_FLAG_IDS.map((id) => `voice.${id}`),
      ...PAYMENT_CHECK_IDS.map((id) => `pay.${id}`),
      'plan.unreadable_input',
      'intel.blocklisted',
      'intel.seen_before',
      'link.risky_destination',
      'link.young_domain',
      'link.new_certificate',
      'link.password_form',
      'link.brand_mismatch',
      'link.safe_browsing',
    ];
    for (const id of ids) expect(strings[`findings.${id}`], id).toBeTruthy();
  });

  it('covers every agent, status and kind of evidence', () => {
    for (const id of AGENT_IDS) expect(flatEn[`agent.${id}`]).toBeTruthy();
    for (const id of AGENT_STEP_STATUSES) expect(flatEn[`status.${id}`]).toBeTruthy();
    for (const id of EVIDENCE_KINDS) expect(flatEn[`kind.${id}`]).toBeTruthy();
    for (const id of PAYMENT_CHECK_IDS) expect(flatEn[`paymentCheck.${id}`]).toBeTruthy();
  });

  it('keeps the truth rules: nothing is safe, fake or genuine', () => {
    for (const [key, text] of Object.entries(flatEn)) {
      // the product Google Safe Browsing, and a family's safe word
      const rest = text.replace(/Safe Browsing|safe word/g, '');
      expect(rest, key).not.toMatch(/\b(?:safe|fake|genuine|authentic|deepfake)\b/i);
    }
  });
});

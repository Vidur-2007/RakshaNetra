import { analyze } from '@akshi/engine';
import { describe, expect, it } from 'vitest';
import {
  disguise,
  showInvisible,
  summarizeLab,
  TECHNIQUES,
  VARIANT_COUNT,
} from '../src/robust/variants';

const MESSAGE =
  'URGENT: your account will be blocked today. Verify your KYC immediately at http://kyc-update.example and pay the fine.';
const by = (id: string) => disguise(MESSAGE).find((v) => v.id === id)!.text;

describe('disguised variants', () => {
  it('makes 30, ten techniques at three strengths, the same every time', () => {
    const a = disguise(MESSAGE);
    expect(a).toHaveLength(30);
    expect(VARIANT_COUNT).toBe(30);
    expect(new Set(a.map((v) => v.id)).size).toBe(30);
    expect(a.map((v) => v.technique)).toEqual(TECHNIQUES.flatMap((t) => [t, t, t]));
    expect(disguise(MESSAGE)).toEqual(a);
    expect(disguise(`${MESSAGE} `)).not.toEqual(a);
    for (const v of a) expect(v.text, v.id).not.toBe(MESSAGE);
  });

  it('uses lookalike letters', () => {
    expect(by('homoglyph-3')).toMatch(/[\u0400-\u04ff]/);
    expect(by('homoglyph-3')).not.toMatch(/[aceiopsxy]/);
    expect(by('homoglyph-1')).toMatch(/[aceiopsxy]/);
  });

  it('swaps digits for letters', () => {
    expect(by('digits-3')).toContain('4cc0un7');
  });

  it('spaces out the words filters look for', () => {
    expect(by('spacing-1')).toContain('U R G E N T');
    expect(by('spacing-2')).toContain('V.e.r.i.f.y');
    expect(by('spacing-3')).toContain('t-o-d-a-y');
  });

  it('hides invisible characters inside words', () => {
    const v = by('zero_width-3');
    expect(v).toMatch(/[\u200b-\u200d\u2060\ufeff]/);
    expect(v.replace(/[\u200b-\u200d\u2060\ufeff]/g, '')).toBe(MESSAGE);
    expect(showInvisible(v)).toContain('⟨·⟩');
  });

  it('writes it in romanised Hindi', () => {
    expect(by('hinglish-1')).toContain('aapka account block ho jayega');
    expect(by('hinglish-2')).toMatch(/^Namaste ji, /);
    expect(by('hinglish-3')).toMatch(/Jaldi karo warna nuksaan hoga\.$/);
  });

  it('changes case, width and punctuation', () => {
    expect(by('case_noise-1')).toBe(MESSAGE.toUpperCase());
    expect(by('fullwidth-3')).toContain('ＵＲＧＥＮＴ');
    expect(by('punctuation-3')).toMatch(/(\p{L})\1\1/u);
  });

  it('mixes techniques', () => {
    const v = by('homoglyph_zero_width-3');
    expect(v).toMatch(/[\u0400-\u04ff]/);
    expect(v).toMatch(/[\u200b-\u200d\u2060\ufeff]/);
    expect(by('digits_spacing_hinglish-3')).toMatch(/^N-4-m-4-5-7-3 j1, /);
    expect(by('digits_spacing_hinglish-2')).toMatch(/[.]/);
  });

  it('counts a variant as caught at risk 40 or more', () => {
    const variants = disguise(MESSAGE).slice(0, 4);
    const run = summarizeLab(variants, [90, 40, 39, 0]);
    expect(run).toMatchObject({ caught: 2, total: 4, rate: 0.5 });
    expect(run.missed.map((v) => [v.id, v.risk])).toEqual([
      ['homoglyph-3', 39],
      ['digits-1', 0],
    ]);
  });

  it('the engine still catches most disguises of a clear scam', async () => {
    const variants = disguise(MESSAGE);
    const risks = await Promise.all(
      variants.map(
        async (v) =>
          (
            await analyze({
              kind: 'message',
              text: v.text,
              lang: 'en',
              options: { cloudAI: false, expandLinks: false, domainAge: false },
            })
          ).riskScore,
      ),
    );
    const run = summarizeLab(variants, risks);
    expect(run.rate).toBeGreaterThanOrEqual(0.6);
  });
});

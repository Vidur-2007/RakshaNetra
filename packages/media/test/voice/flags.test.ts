import type { Lang } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { deriveEngineFlags, deriveFlags, derivePhraseFlags } from '../../src/voice/flags';

const LANGS: Lang[] = ['en', 'hi', 'te', 'bn'];
const SAMPLE = {
  en: { money: 'Please send money right now', family: "It's me, your son, I'm in the hospital", newNumber: 'This is my new number, save it' },
  hi: { money: 'जल्दी पैसे भेज दो', family: 'मम्मी मैं अस्पताल में हूं', newNumber: 'यह मेरा नया नंबर है' },
  te: { money: 'డబ్బు పంపండి వెంటనే', family: 'అమ్మ నేను ఆసుపత్రిలో ఉన్నాను', newNumber: 'ఇది నా కొత్త నంబర్' },
  bn: { money: 'এখনই টাকা পাঠাও', family: 'মা আমি হাসপাতালে আছি', newNumber: 'এটা আমার নতুন নম্বর' },
};

describe('derivePhraseFlags', () => {
  for (const lang of LANGS) {
    it(`finds ASKS_MONEY in ${lang}`, () => {
      expect(derivePhraseFlags(SAMPLE[lang].money, lang)).toContain('ASKS_MONEY');
    });
    it(`finds CLAIMS_FAMILY in ${lang}`, () => {
      expect(derivePhraseFlags(SAMPLE[lang].family, lang)).toContain('CLAIMS_FAMILY');
    });
    it(`finds NEW_NUMBER_STORY in ${lang}`, () => {
      expect(derivePhraseFlags(SAMPLE[lang].newNumber, lang)).toContain('NEW_NUMBER_STORY');
    });
  }

  it('matches romanised Hindi (Latin script)', () => {
    expect(derivePhraseFlags('paise bhej do abhi', 'hi')).toContain('ASKS_MONEY');
  });

  it('is case-insensitive for Latin-script phrases', () => {
    expect(derivePhraseFlags('SEND MONEY NOW', 'en')).toContain('ASKS_MONEY');
  });

  it('finds nothing in an ordinary message', () => {
    expect(derivePhraseFlags('See you at the meeting tomorrow', 'en')).toEqual([]);
  });
});

describe('deriveEngineFlags', () => {
  it('maps ASKS_OTP and ASKS_PIN to the one ASKS_OTP_OR_PIN flag', () => {
    expect(deriveEngineFlags(['ASKS_OTP'])).toEqual(['ASKS_OTP_OR_PIN']);
    expect(deriveEngineFlags(['ASKS_PIN'])).toEqual(['ASKS_OTP_OR_PIN']);
    expect(deriveEngineFlags(['ASKS_OTP', 'ASKS_PIN'])).toEqual(['ASKS_OTP_OR_PIN']);
  });

  it('maps the rest 1:1', () => {
    expect(deriveEngineFlags(['AUTHORITY_CLAIM'])).toEqual(['CLAIMS_AUTHORITY']);
    expect(deriveEngineFlags(['URGENCY'])).toEqual(['URGENT']);
    expect(deriveEngineFlags(['SECRECY'])).toEqual(['SECRECY']);
    expect(deriveEngineFlags(['ASKS_REMOTE_APP'])).toEqual(['REMOTE_APP']);
  });

  it('ignores signals with no voice-flag mapping', () => {
    expect(deriveEngineFlags(['SUSPICIOUS_LINK', 'BRAND_MISMATCH'])).toEqual([]);
  });
});

describe('deriveFlags', () => {
  it('combines and de-duplicates engine and phrase flags', () => {
    const flags = deriveFlags(['AUTHORITY_CLAIM'], 'Please send money right now', 'en');
    expect(new Set(flags)).toEqual(new Set(['CLAIMS_AUTHORITY', 'ASKS_MONEY']));
  });
});

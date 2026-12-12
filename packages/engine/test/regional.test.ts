/**
 * Regional lexicons: Marathi, Tamil, Kannada, Malayalam and Gujarati (own scripts or Devanagari),
 * plus Telugu and Bengali typed in Latin letters. The app languages stay en, hi, te and bn; these
 * packs only add rules. Every message below is made up.
 */
import { normalizeText, SIGNAL_IDS, type SignalId } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { analyze } from '../src/index';
import { countScripts, detectLang, regionalLang, scriptsPresent } from '../src/detect/lang';
import {
  loadLexicons,
  loadRegionalLexicons,
  matchRules,
  REGIONAL_PACKS,
  scriptOfString,
} from '../src/rules/engine';

const REGIONAL = await loadRegionalLexicons();
const LEXICONS = await loadLexicons();
const OFF = { expandLinks: false, domainAge: false, layers: { indicators: false } } as const;

const ids = (raw: string): SignalId[] =>
  matchRules(normalizeText(raw))
    .map((h) => h.id)
    .sort();

const ASKS: SignalId[] = ['ASKS_OTP', 'ASKS_PIN', 'ASKS_CVV_PASSWORD', 'ASKS_REMOTE_APP'];

interface Case {
  name: string;
  scam: string;
  scamIds: SignalId[];
  genuine: string;
}

const CASES: Case[] = [
  {
    name: 'Tamil',
    scam: 'அன்புள்ள SBI வாடிக்கையாளர், உங்கள் கணக்கு முடக்கப்படும். உடனடியாக உங்களுக்கு வந்த OTP சொல்லுங்கள், யாரிடமும் சொல்ல வேண்டாம்.',
    scamIds: ['THREAT_BLOCK', 'URGENCY', 'ASKS_OTP', 'SECRECY', 'BANK_IMPERSONATION'],
    genuine: 'உங்கள் OTP 482913. இதை யாருடனும் பகிர வேண்டாம். வங்கி ஒருபோதும் OTP கேட்காது.',
  },
  {
    name: 'Kannada',
    scam: 'ಆತ್ಮೀಯ SBI ಗ್ರಾಹಕರೇ, ನಿಮ್ಮ ಖಾತೆ ಬ್ಲಾಕ್ ಆಗುತ್ತದೆ. ತಕ್ಷಣ ಬಂದ OTP ಹೇಳಿ, ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.',
    scamIds: ['THREAT_BLOCK', 'URGENCY', 'ASKS_OTP', 'SECRECY', 'BANK_IMPERSONATION'],
    genuine: 'ನಿಮ್ಮ OTP 482913. ಇದನ್ನು ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ಬ್ಯಾಂಕ್ ಎಂದಿಗೂ OTP ಕೇಳುವುದಿಲ್ಲ.',
  },
  {
    name: 'Malayalam',
    scam: 'പ്രിയപ്പെട്ട SBI ഉപഭോക്താവേ, നിങ്ങളുടെ അക്കൗണ്ട് ബ്ലോക്ക് ചെയ്യും. ഉടൻ ലഭിച്ച OTP പറയൂ, ആരോടും പറയരുത്.',
    scamIds: ['THREAT_BLOCK', 'URGENCY', 'ASKS_OTP', 'SECRECY', 'BANK_IMPERSONATION'],
    genuine: 'നിങ്ങളുടെ OTP 482913 ആണ്. ഇത് ആരുമായും പങ്കിടരുത്. ബാങ്ക് ഒരിക്കലും OTP ആവശ്യപ്പെടില്ല.',
  },
  {
    name: 'Marathi',
    scam: 'प्रिय SBI ग्राहक, तुमचे खाते ब्लॉक केले जाईल. ताबडतोब आलेला OTP सांगा, कोणालाही सांगू नका.',
    scamIds: ['THREAT_BLOCK', 'URGENCY', 'ASKS_OTP', 'SECRECY', 'BANK_IMPERSONATION'],
    genuine: 'तुमचा OTP 482913 आहे. तो कोणाशीही शेअर करू नका. बँक कधीही OTP विचारत नाही.',
  },
  {
    name: 'Gujarati',
    scam: 'પ્રિય SBI ગ્રાહક, તમારું ખાતું બ્લોક થઈ જશે. તાત્કાલિક આવેલો OTP જણાવો, કોઈને કહેશો નહીં.',
    scamIds: ['THREAT_BLOCK', 'URGENCY', 'ASKS_OTP', 'SECRECY', 'BANK_IMPERSONATION'],
    genuine: 'તમારો OTP 482913 છે. તેને કોઈની સાથે શેર કરશો નહીં. બેંક ક્યારેય OTP પૂછતી નથી.',
  },
  {
    name: 'Telugu in Latin letters',
    scam: 'Mee account block avtundi, ventane kyc update cheyandi. Vachina otp cheppandi, evariki cheppakandi.',
    scamIds: ['THREAT_BLOCK', 'URGENCY', 'ASKS_OTP', 'SECRECY', 'BANK_IMPERSONATION'],
    genuine: 'Mee otp 482913. Ee otp evaritho share cheyakandi. Bank eppudu adagadu.',
  },
  {
    name: 'Bengali in Latin letters',
    scam: 'Apnar account block hoye jabe. Ekhuni korun, kyc update korun. Otp ta bolun, kauke bolben na.',
    scamIds: ['THREAT_BLOCK', 'URGENCY', 'ASKS_OTP', 'SECRECY', 'BANK_IMPERSONATION'],
    genuine: 'Apnar otp 482913. Ei otp karo sathe share korben na. Bank kokhono chay na.',
  },
];

describe('regional packs', () => {
  it('cover every word-based signal, with valid ids and regexes', () => {
    const lexical = Object.keys(LEXICONS.en.signals);
    for (const pack of REGIONAL_PACKS) {
      const lex = REGIONAL[pack];
      for (const id of lexical) expect(lex.signals[id as SignalId], `${pack} ${id}`).toBeDefined();
      for (const [id, e] of Object.entries(lex.signals)) {
        expect(SIGNAL_IDS).toContain(id);
        for (const r of e.regex) {
          expect(() => new RegExp(r, 'gi')).not.toThrow();
          expect(r, `${pack}: no \\p{…} in lexicon regexes`).not.toMatch(/\\[pP]\{/);
        }
      }
    }
  });

  it('put each phrase in its own script', () => {
    const want = { mr: 'deva', ta: 'taml', kn: 'knda', ml: 'mlym', gu: 'gujr' } as const;
    for (const pack of REGIONAL_PACKS)
      for (const e of Object.values(REGIONAL[pack].signals))
        for (const p of e.phrases)
          if (/[^\x20-\x7e₹]/.test(p)) expect(scriptOfString(p), `${pack}: ${p}`).toBe(want[pack]);
  });

  it('keep Latin regexes Latin, so they run on Latin text', () => {
    for (const lang of ['te', 'bn'] as const)
      for (const e of Object.values(LEXICONS[lang].signals))
        for (const r of e.regex)
          if (!/\p{Script=Bengali}|\p{Script=Telugu}/u.test(r))
            expect(scriptOfString(r), r).toBe('latn');
  });

  it('merge romanised Telugu and Bengali into te and bn', () => {
    expect(LEXICONS.te.scripts).toEqual(expect.arrayContaining(['telu', 'latn']));
    expect(LEXICONS.bn.scripts).toEqual(expect.arrayContaining(['beng', 'latn']));
  });

  it('keep language detection as it was: these scripts are not app languages', () => {
    const counts = countScripts(normalizeText(CASES[0]!.scam));
    expect(counts.taml).toBeGreaterThan(0);
    expect(scriptsPresent(counts).has('taml')).toBe(true);
    expect(detectLang(normalizeText(CASES[0]!.scam), counts)).toBe('other');
  });
});

describe('regionalLang', () => {
  const read = (raw: string) => regionalLang(normalizeText(raw));
  it('names the regional language of each sample', () => {
    expect(CASES.map((c) => read(c.scam))).toEqual([
      'ta',
      'kn',
      'ml',
      'mr',
      'gu',
      'te-latn',
      'bn-latn',
    ]);
    expect(CASES.map((c) => read(c.genuine))).toEqual([
      'ta',
      'kn',
      'ml',
      'mr',
      'gu',
      'te-latn',
      'bn-latn',
    ]);
  });
  it('leaves the app languages to the model', () => {
    for (const text of [
      'Your account will be blocked today, share the OTP now.',
      'aapka khata band ho jayega, turant otp bhejo',
      'आपका खाता आज बंद हो जाएगा, तुरंत OTP बताएं',
      'మీ ఖాతా బ్లాక్ అవుతుంది, వెంటనే OTP చెప్పండి',
      'আপনার অ্যাকাউন্ট বন্ধ হয়ে যাবে, এখনই OTP বলুন',
      '',
    ])
      expect(read(text), text).toBeNull();
  });
});

describe.each(CASES)('$name', ({ scam, scamIds, genuine }) => {
  it('finds the scam signals', () => {
    expect(ids(scam)).toEqual(expect.arrayContaining(scamIds));
  });

  it('reads a genuine OTP message as advice, not as a request', () => {
    const found = ids(genuine);
    expect(found).toContain('SAFETY_ADVICE');
    for (const id of ASKS) expect(found, id).not.toContain(id);
    expect(found).not.toContain('SECRECY');
  });

  it('scores the scam well above the genuine message', async () => {
    const [bad, good] = await Promise.all(
      [scam, genuine].map((text) => analyze({ kind: 'message', text, lang: 'en', options: OFF })),
    );
    expect(bad!.riskScore).toBeGreaterThanOrEqual(70);
    expect(good!.riskScore).toBeLessThan(40);
  });
});

describe('no harm to English', () => {
  it('romanised packs stay quiet on ordinary English', () => {
    for (const text of [
      'Your parcel will be delivered today between 2 and 5 pm.',
      'Team lunch is at 1 pm on Friday, please reply with your order.',
      'The meeting has moved to Monday. Bring the printed report.',
    ])
      expect(ids(text), text).toEqual([]);
  });
});

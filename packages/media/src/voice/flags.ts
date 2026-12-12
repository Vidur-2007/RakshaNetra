import { normalizeText, type Lang, type SignalId, type VoiceFlagId } from '@akshi/contracts';

// SPEC_C_MEDIA.md §4.1. The engine already finds these; map its ids onto our own flag ids.
const ENGINE_FLAG_MAP: Partial<Record<SignalId, VoiceFlagId>> = {
  ASKS_OTP: 'ASKS_OTP_OR_PIN',
  ASKS_PIN: 'ASKS_OTP_OR_PIN',
  AUTHORITY_CLAIM: 'CLAIMS_AUTHORITY',
  URGENCY: 'URGENT',
  SECRECY: 'SECRECY',
  ASKS_REMOTE_APP: 'REMOTE_APP',
};

// Our own phrase lists: the engine has no rules for these three. Matched case-insensitively (Latin)
// against normalizeText's output, so disguised spacing/zero-width tricks still match; Indic scripts
// have no case to fold. Not exhaustive — refine from the Phase 4 sample set.
const ASKS_MONEY_PHRASES: Record<Lang, string[]> = {
  en: [
    'send money',
    'send the money',
    'send rupees',
    'send the amount',
    'transfer the amount',
    'transfer money',
    'transfer the money',
    'transfer rupees',
    'rupees immediately',
    'rupees right now',
    'rupees to the account',
    'rupees to this account',
    'pay now',
    'make the payment',
    'pay the amount',
  ],
  hi: [
    'पैसे भेजो',
    'पैसे भेज दो',
    'पैसे ट्रांसफर करो',
    'रुपए भेजो',
    'रुपए ट्रांसफर करो',
    'paise bhej do',
    'paise bhejo',
    'transfer kar do',
    'rupaye bhejo',
    'rupaye transfer karo',
  ],
  te: ['డబ్బు పంపండి', 'డబ్బు పంపు', 'పేమెంట్ చేయండి', 'రూపాయలు పంపండి', 'డబ్బు ట్రాన్స్ఫర్ చేయండి', 'dabbu pampu', 'dabbu pampandi'],
  bn: ['টাকা পাঠাও', 'টাকা পাঠান', 'টাকা পাঠিয়ে দাও', 'টাকা ট্রান্সফার করুন', 'taka pathao', 'taka pathiye dao'],
};
const CLAIMS_FAMILY_PHRASES: Record<Lang, string[]> = {
  en: ["it's me", 'your son', 'your daughter', 'mummy', 'papa', 'accident', 'hospital', "i'm in trouble"],
  hi: ['मैं हूं', 'बेटा बोल रहा हूं', 'मम्मी', 'पापा', 'एक्सीडेंट', 'अस्पताल', 'beta bol raha hoon', 'mummy', 'papa', 'accident', 'hospital'],
  te: ['నేనే', 'మీ అబ్బాయిని', 'అమ్మ', 'నాన్న', 'ప్రమాదం', 'ఆసుపత్రి', 'amma', 'nanna', 'accident', 'hospital'],
  bn: ['আমি', 'তোমার ছেলে', 'মা', 'বাবা', 'দুর্ঘটনা', 'হাসপাতাল', 'ami', 'maa', 'baba', 'accident', 'hospital'],
};
const NEW_NUMBER_STORY_PHRASES: Record<Lang, string[]> = {
  en: ['this is my new number', 'new number', 'lost my phone', 'changed my number'],
  hi: ['यह मेरा नया नंबर है', 'नया नंबर', 'फोन खो गया', 'phone kho gaya', 'naya number'],
  te: ['ఇది నా కొత్త నంబర్', 'కొత్త నంబర్', 'ఫోన్ పోయింది', 'kotha number', 'phone poyindi'],
  bn: ['এটা আমার নতুন নম্বর', 'নতুন নম্বর', 'ফোন হারিয়ে গেছে', 'notun number', 'phone hariye gechhe'],
};

function matchesAny(normalizedLower: string, phrases: string[]): boolean {
  return phrases.some((p) => normalizedLower.includes(p.toLowerCase()));
}

/** Pure: our own phrase lists only (no engine signals). */
export function derivePhraseFlags(transcript: string, lang: Lang): VoiceFlagId[] {
  const normalizedLower = normalizeText(transcript).toLowerCase();
  const flags: VoiceFlagId[] = [];
  if (matchesAny(normalizedLower, ASKS_MONEY_PHRASES[lang])) flags.push('ASKS_MONEY');
  if (matchesAny(normalizedLower, CLAIMS_FAMILY_PHRASES[lang])) flags.push('CLAIMS_FAMILY');
  if (matchesAny(normalizedLower, NEW_NUMBER_STORY_PHRASES[lang])) flags.push('NEW_NUMBER_STORY');
  return flags;
}

/** Pure: the engine's own signal ids only. */
export function deriveEngineFlags(signalIds: readonly SignalId[]): VoiceFlagId[] {
  const flags = new Set<VoiceFlagId>();
  for (const id of signalIds) {
    const mapped = ENGINE_FLAG_MAP[id];
    if (mapped) flags.add(mapped);
  }
  return [...flags];
}

/** Pure: the full §4.1 step 6, combined and de-duplicated. */
export function deriveFlags(signalIds: readonly SignalId[], transcript: string, lang: Lang): VoiceFlagId[] {
  return [...new Set([...deriveEngineFlags(signalIds), ...derivePhraseFlags(transcript, lang)])];
}

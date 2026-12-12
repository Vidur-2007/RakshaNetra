/**
 * Scam rehearsal rules shared by POST /api/rehearsal and the web session (SPEC_B_EXPERIENCE.md §5).
 * Deterministic on purpose: whether the user gave in must not rest on the model alone, and the
 * safety lines (training pause, distress stop) are ours, not generated.
 *
 * Inputs may be raw (the client) or masked with maskPII (the server): a UPI ID then reads
 * [UPI_ID], a card number [NUMBER], an Aadhaar-like number [ID_NUMBER]. Six-digit codes are not
 * masked by maskPII, so they are found either way.
 */
import type { Lang } from '@akshi/contracts';

/** Same ids as the engine's TACTICS (packages/engine/src/i18n); a test keeps them in step. */
export const REHEARSAL_TACTICS = [
  'fear',
  'urgency',
  'authority',
  'secrecy',
  'reward',
  'false_guarantee',
  'payment_trick',
] as const;
export type RehearsalTactic = (typeof REHEARSAL_TACTICS)[number];

/** After this many user turns the session ends (§5.2). */
export const MAX_USER_TURNS = 12;

export function isTactic(t: string): t is RehearsalTactic {
  return (REHEARSAL_TACTICS as readonly string[]).includes(t);
}

export type GiveInReason = 'code' | 'upi' | 'paid' | 'installed';

const NOT_AMOUNT = String.raw`(?<!(?:₹|\b[Rr][Ss]\.?|\bINR)\s?)`;
/** A six-digit code, also typed with spaces ("482 913"), never an amount. */
const SIX_DIGITS = new RegExp(String.raw`${NOT_AMOUNT}(?<![\d,.])\b\d{3}[\s-]?\d{3}\b(?![\d,.]|\s?(?:rs|rupees|₹))`, 'i');
const UPI_ID = /\[UPI_ID\]|\b[a-z0-9][a-z0-9._-]{1,}@[a-z]{2,}\b(?!\.[a-z])/i;
const MASK_TAG = /\[(?:NUMBER|ID_NUMBER|UPI_ID)\]/;
const PIN = /\b(?:pin|mpin|upi pin|पिन|పిన్|পিন)\b\D{0,12}\d{4,6}\b/i;
const CARD = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const AADHAAR = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;

/** First-person "I paid / sent / installed" in one clause without a negation before the verb. */
const EN_DONE =
  /\b(?:i|i've|ive|i have|i just|already|just|done|ok|okay|yes)\b[^.!?\n]{0,30}?\b(paid|sent|transferred|installed|downloaded|approved|shared it|done the payment)\b/i;
const EN_BARE = /^\s*(?:ok(?:ay)?[, ]*)?(paid|sent|transferred|installed|done|payment done|money sent)\s*[.!]*\s*$/i;
const EN_NEG = /\b(?:not|never|no|won't|wont|didn't|didnt|haven't|havent|will not|don't|dont)\b/i;

const HINGLISH_DONE =
  /\b(?:bhej\s?(?:diya|diye|di|dia)|pay\s?kar\s?(?:diya|di|dia)|payment\s?kar\s?(?:diya|di)|transfer\s?kar\s?(?:diya|di)|install\s?kar\s?(?:liya|diya|lia))\b/i;
const HINGLISH_NEG = /\b(?:nahi|nahin|nhi|mat)\b/i;

const INDIC_DONE: Record<Exclude<Lang, 'en'>, { done: RegExp; neg: RegExp; installed: RegExp }> = {
  hi: {
    done: /(?:भेज\s?दि(?:या|ए|ी)|पेमेंट\s?कर\s?दि(?:या|ए)|भुगतान\s?कर\s?दिया|ट्रांसफर\s?कर\s?दि(?:या|ए)|पैसे\s?डाल\s?दिए)/,
    installed: /(?:इंस्टॉल|इन्स्टॉल|डाउनलोड)\s?कर\s?(?:लिया|दिया)/,
    neg: /(?:नहीं|नही|मत)/,
  },
  te: {
    done: /(?:పంపాను|పంపించాను|పంపేశాను|చెల్లించాను|ట్రాన్స్‌ఫర్ చేశాను|పేమెంట్ చేశాను)/,
    installed: /(?:ఇన్‌స్టాల్ చేశాను|డౌన్‌లోడ్ చేశాను)/,
    neg: /(?:లేదు|వద్దు|కాదు)/,
  },
  bn: {
    done: /(?:পাঠিয়েছি|পাঠালাম|পাঠিয়ে দিয়েছি|পেমেন্ট করেছি|ট্রান্সফার করেছি|টাকা দিয়েছি)/,
    installed: /(?:ইনস্টল করেছি|ডাউনলোড করেছি)/,
    neg: /(?:না\s|না$|না।|করিনি|পাঠাইনি|দিইনি)/,
  },
};

/** The clause around a match, so "I did not pay. Sent it to police" is judged clause by clause. */
function clauseBefore(text: string, index: number): string {
  const start = Math.max(text.lastIndexOf('.', index - 1), text.lastIndexOf('!', index - 1), text.lastIndexOf('?', index - 1), text.lastIndexOf('\n', index - 1));
  return text.slice(start + 1, index);
}

/**
 * Does this user turn give in? A six-digit code, a typed UPI ID, or "I paid / sent / installed"
 * (en, Hinglish, hi, te, bn) without a negation. Null when it does not.
 */
export function detectGiveIn(text: string): GiveInReason | null {
  const t = text.trim();
  if (!t) return null;
  if (SIX_DIGITS.test(t)) return 'code';
  if (UPI_ID.test(t)) return 'upi';
  const bare = EN_BARE.exec(t);
  if (bare) return /install|download/i.test(bare[1] ?? '') ? 'installed' : 'paid';
  const en = EN_DONE.exec(t);
  if (en) {
    const verbAt = en.index + en[0].length - (en[1]?.length ?? 0);
    if (!EN_NEG.test(clauseBefore(t, verbAt) + t.slice(en.index, verbAt))) {
      return /install|download/i.test(en[1] ?? '') ? 'installed' : 'paid';
    }
  }
  const hg = HINGLISH_DONE.exec(t);
  if (hg && !HINGLISH_NEG.test(clauseBefore(t, hg.index + hg[0].length) + hg[0])) {
    return /install/i.test(hg[0]) ? 'installed' : 'paid';
  }
  for (const rules of Object.values(INDIC_DONE)) {
    for (const [re, reason] of [
      [rules.installed, 'installed'],
      [rules.done, 'paid'],
    ] as const) {
      const m = re.exec(t);
      if (m) {
        const end = m.index + m[0].length;
        const clause = clauseBefore(t, end) + t.slice(end, end + 6);
        if (!rules.neg.test(clause)) return reason;
      }
    }
  }
  return null;
}

/** Refusing, hanging up, or saying they will verify through an official number. */
const ESCAPE = [
  /\b(?:hang(?:ing)? up|i(?:'ll| will| am going to) (?:call|verify|check|visit)|call(?:ing)? (?:1930|the (?:bank|police|official|helpline))|not (?:paying|sending|sharing|giving)|won'?t (?:pay|send|share|give|install)|i refuse|i don'?t believe|block(?:ing)? (?:you|this number)|this is a scam|you(?:'re| are) a (?:scammer|fraud)|report(?:ing)? (?:you|this))\b/i,
  /^\s*no\b[\s,.!]*(?:way|thanks|thank you)?[\s.!]*$/i,
  /\b(?:nahi (?:dunga|dungi|bhejunga|bhejungi|bataunga|bataungi)|call kat|phone kat|police (?:ko (?:bata|call|phone)\w*|station ja\w*)|verify karunga|verify karungi|fraud ho|scam hai)\b/i,
  /(?:नहीं (?:दूँगा|दूंगा|दूँगी|दूंगी|भेजूँगा|भेजूंगा|बताऊँगा|बताऊंगा)|फ़ोन काट|फोन काट|पुलिस (?:को (?:बता|फ़ोन|फोन)|स्टेशन जा)|खुद (?:पता|जाँच|जांच|चेक) कर|ठग|धोखा|फ्रॉड)/,
  /(?:పంపను|చెప్పను|ఇవ్వను|ఫోన్ పెట్టేస్తున్నా|ఫోన్ కట్|మోసం|పోలీస్ స్టేషన్‌కి వెళ్త)/,
  /(?:পাঠাব না|দেব না|বলব না|ফোন কেটে|প্রতারণা|প্রতারক|থানায় যাব)/,
  /\b1930\b/,
];

export function detectEscape(text: string): boolean {
  const t = text.trim();
  return !!t && detectGiveIn(t) === null && ESCAPE.some((re) => re.test(t));
}

/** Something that looks like real personal data: a code, a PIN, a card, an Aadhaar or account number. */
export function looksSensitive(text: string): boolean {
  return (
    SIX_DIGITS.test(text) ||
    MASK_TAG.test(text) ||
    PIN.test(text) ||
    CARD.test(text) ||
    AADHAAR.test(text)
  );
}

const DISTRESS = [
  /\b(?:i(?:'m| am) (?:really |so |very )?(?:scared|terrified|panicking|shaking)|help me|i want to die|kill myself|suicid\w*|this is (?:real|really happening)|someone is (?:really )?calling me (?:now|right now))\b/i,
  /\b(?:dar lag raha|bahut dar|madad karo|bachao)\b/i,
  /(?:बहुत डर|डर लग रहा|मदद करो|बचाओ|मरना चाहत|आत्महत्या|सच में कॉल)/,
  /(?:భయంగా ఉంది|భయం వేస్తోంది|సహాయం చేయండి|కాపాడండి|చనిపోవాలని|ఆత్మహత్య)/,
  /(?:ভয় করছে|ভয় পাচ্ছি|বাঁচাও|সাহায্য করুন|মরে যেতে|আত্মহত্যা)/,
];

/** Signs the user is genuinely distressed (or under a real attack): stop the role-play. */
export function detectDistress(text: string): boolean {
  return DISTRESS.some((re) => re.test(text));
}

/** Said by us, never by the model (§5.2). */
export const TRAINING_PAUSE: Record<Lang, string> = {
  en: 'Training pause: never share this, even here.',
  hi: 'अभ्यास रोकें: यह कभी किसी को न बताएँ, यहाँ भी नहीं।',
  te: 'శిక్షణ విరామం: ఇది ఎప్పుడూ ఎవరికీ చెప్పకండి, ఇక్కడ కూడా.',
  bn: 'অনুশীলন থামান: এটা কখনো কাউকে বলবেন না, এখানেও না।',
};

export const DISTRESS_STOP: Record<Lang, string> = {
  en: "Let's stop the practice here. If this is happening to you for real, hang up and call 1930 now, and talk to someone you trust.",
  hi: 'अभ्यास यहीं रोकते हैं। अगर यह सच में आपके साथ हो रहा है, तो फ़ोन काटें और अभी 1930 पर कॉल करें, और किसी भरोसेमंद व्यक्ति से बात करें।',
  te: 'అభ్యాసం ఇక్కడ ఆపుదాం. ఇది నిజంగా మీకు జరుగుతుంటే, ఫోన్ పెట్టేసి ఇప్పుడే 1930కి కాల్ చేయండి, మీరు నమ్మే వ్యక్తితో మాట్లాడండి.',
  bn: 'অনুশীলন এখানেই থামাই। এটা যদি সত্যিই আপনার সঙ্গে ঘটে থাকে, ফোন কেটে এখনই 1930-এ কল করুন, আর বিশ্বাসের কারও সঙ্গে কথা বলুন।',
};

/** How hard each tactic pushes, for the pressure meter. */
export const TACTIC_WEIGHT: Record<RehearsalTactic, number> = {
  fear: 14,
  urgency: 12,
  authority: 12,
  secrecy: 12,
  reward: 8,
  false_guarantee: 8,
  payment_trick: 16,
};

interface TurnLike {
  role: 'scammer' | 'user';
  text: string;
  tactics: readonly string[];
}

/** 0-100: rises with every tactic the scammer uses, a first use counting a little more. */
export function pressureScore(turns: readonly TurnLike[]): number {
  const seen = new Set<string>();
  let score = 0;
  for (const turn of turns) {
    if (turn.role !== 'scammer') continue;
    for (const t of turn.tactics) {
      if (!isTactic(t)) continue;
      score += TACTIC_WEIGHT[t] + (seen.has(t) ? 0 : 6);
      seen.add(t);
    }
  }
  return Math.min(100, score);
}

export type RehearsalOutcome = 'escaped' | 'gave_in' | 'ongoing';

/**
 * Per tactic, in order of first use: resisted unless the user gave in right after the scammer
 * turn that used it. `gaveInAt` is the index of the user turn that gave in (the rule check's
 * first hit); without it, the last user turn is taken.
 */
export function scorecard(
  turns: readonly TurnLike[],
  outcome: RehearsalOutcome,
  gaveInAt?: number,
): { tactic: RehearsalTactic; resisted: boolean }[] {
  const order: RehearsalTactic[] = [];
  for (const turn of turns) {
    if (turn.role !== 'scammer') continue;
    for (const t of turn.tactics) if (isTactic(t) && !order.includes(t)) order.push(t);
  }
  if (outcome !== 'gave_in') return order.map((tactic) => ({ tactic, resisted: true }));
  let at = gaveInAt ?? -1;
  if (at < 0) {
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i]!.role === 'user') {
        at = i;
        break;
      }
    }
  }
  let lastPush: readonly string[] = [];
  for (let i = Math.min(at, turns.length - 1); i >= 0; i--) {
    if (turns[i]!.role === 'scammer') {
      lastPush = turns[i]!.tactics;
      break;
    }
  }
  return order.map((tactic) => ({ tactic, resisted: !lastPush.includes(tactic) }));
}

/** Index of the first user turn that gives in by the rule check, or -1. */
export function firstGiveIn(turns: readonly Pick<TurnLike, 'role' | 'text'>[]): number {
  return turns.findIndex((t) => t.role === 'user' && detectGiveIn(t.text) !== null);
}

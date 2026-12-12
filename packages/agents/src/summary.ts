/**
 * The on-device case summary, used when the AI summary is off, offline or rejected. Every sentence
 * comes from the verdict or from a finding, so it adds no facts. It never says safe, fake or real
 * (docs/SPEC.md §1.5). hi, te and bn need a native reader.
 */
import type { CaseFile, Finding, Lang, Verdict } from '@akshi/contracts';
import { CHECKING_AGENTS } from './reconcile';

type Reason =
  | 'codes'
  | 'money'
  | 'googleWarning'
  | 'payment'
  | 'newSite'
  | 'password'
  | 'mismatch'
  | 'authority'
  | 'secrecy'
  | 'pressure'
  | 'known'
  | 'media';

/** Strongest first: the summary names the first three that apply. */
const REASONS: [Reason, RegExp][] = [
  ['codes', /^(?:msg\.ASKS_(?:OTP|PIN|CVV_PASSWORD)|voice\.ASKS_OTP_OR_PIN)$/],
  ['money', /^(?:msg\.(?:ADVANCE_FEE|WRONG_TRANSFER_RETURN|RECEIVE_WITH_PIN)|voice\.ASKS_MONEY)$/],
  ['googleWarning', /^link\.safe_browsing$/],
  ['payment', /^pay\./],
  ['newSite', /^(?:link\.young_domain|msg\.NEW_DOMAIN)$/],
  ['password', /^link\.password_form$/],
  [
    'mismatch',
    /^(?:link\.brand_mismatch|msg\.(?:BRAND_MISMATCH|BANK_IMPERSONATION|LOOKALIKE_DOMAIN|UPI_NAME_MISMATCH))$/,
  ],
  ['authority', /^(?:msg\.AUTHORITY_CLAIM|voice\.CLAIMS_AUTHORITY)$/],
  ['secrecy', /^(?:msg|voice)\.SECRECY$/],
  ['pressure', /^(?:msg\.(?:URGENCY|THREAT_BLOCK|THREAT_LEGAL|STAY_ON_CALL)|voice\.URGENT)$/],
  ['known', /^(?:intel\.(?:blocklisted|seen_before)|msg\.(?:BLOCKLISTED|KNOWN_INDICATOR))$/],
  ['media', /^media\./],
];
const MAX_REASONS = 3;

interface Strings {
  lead: Record<Verdict | 'unchecked', string>;
  reason: Record<Reason, string>;
  advice: Record<Verdict | 'unchecked', string>;
  confirmPayment: string;
}

const STRINGS: Record<Lang, Strings> = {
  en: {
    lead: {
      scam: 'This looks like a scam.',
      suspicious: 'Be careful: some things here do not add up.',
      no_signs: 'No warning signs found in what you shared.',
      unchecked: 'Nothing here could be checked.',
    },
    reason: {
      codes: 'It asks you for a code, PIN or password.',
      money: 'It asks you for money.',
      googleWarning: 'Google has a warning about the link.',
      payment: 'The payment screenshot has problems.',
      newSite: 'The website is very new.',
      password: 'The website asks for your password.',
      mismatch: 'The name or link does not match who it claims to be.',
      authority: 'It claims to come from an authority.',
      secrecy: 'It tells you to keep this secret.',
      pressure: 'It tries to scare or rush you.',
      known: 'It matches something reported or blocked before.',
      media: 'The photo or video shows signs of editing or AI. This is a signal, not proof.',
    },
    advice: {
      scam: 'Do not pay, share codes or open links. If you lost money, call 1930.',
      suspicious: 'Before you act, ask the person or company on a number you already have.',
      no_signs: 'This is not a guarantee. If someone asks you for money or a code, check first.',
      unchecked: 'Do not pay or share codes until you have asked someone you trust.',
    },
    confirmPayment: 'Confirm the money in your bank app, not in a screenshot.',
  },
  hi: {
    lead: {
      scam: 'यह धोखाधड़ी लगती है।',
      suspicious: 'सावधान रहें: यहाँ कुछ बातें मेल नहीं खातीं।',
      no_signs: 'आपने जो भेजा उसमें कोई चेतावनी का संकेत नहीं मिला।',
      unchecked: 'यहाँ कुछ भी जाँचा नहीं जा सका।',
    },
    reason: {
      codes: 'इसमें आपसे कोड, PIN या पासवर्ड माँगा गया है।',
      money: 'इसमें आपसे पैसे माँगे गए हैं।',
      googleWarning: 'Google ने इस लिंक के बारे में चेतावनी दी है।',
      payment: 'पेमेंट के स्क्रीनशॉट में गड़बड़ी है।',
      newSite: 'यह वेबसाइट बहुत नई है।',
      password: 'यह वेबसाइट आपका पासवर्ड माँगती है।',
      mismatch: 'नाम या लिंक उससे मेल नहीं खाता जो होने का दावा किया गया है।',
      authority: 'भेजने वाला खुद को अधिकारी बताता है।',
      secrecy: 'आपसे यह बात छिपाने को कहा गया है।',
      pressure: 'आपको डराने या जल्दी करवाने की कोशिश है।',
      known: 'यह पहले रिपोर्ट या ब्लॉक की गई चीज़ से मेल खाता है।',
      media: 'फोटो या वीडियो में एडिटिंग या AI के संकेत हैं। यह संकेत है, सबूत नहीं।',
    },
    advice: {
      scam: 'पैसे न भेजें, कोड न बताएँ, लिंक न खोलें। पैसे चले गए हों तो 1930 पर कॉल करें।',
      suspicious: 'कुछ करने से पहले उस व्यक्ति या कंपनी से अपने पास पहले से मौजूद नंबर पर पूछें।',
      no_signs: 'यह गारंटी नहीं है। कोई आपसे पैसे या कोड माँगे तो पहले जाँच लें।',
      unchecked: 'किसी भरोसेमंद व्यक्ति से पूछे बिना पैसे या कोड न दें।',
    },
    confirmPayment: 'पैसे आए या नहीं, यह अपने बैंक ऐप में देखें, स्क्रीनशॉट में नहीं।',
  },
  te: {
    lead: {
      scam: 'ఇది మోసంలా కనిపిస్తోంది.',
      suspicious: 'జాగ్రత్త: ఇక్కడ కొన్ని విషయాలు సరిపోలడం లేదు.',
      no_signs: 'మీరు పంపిన దానిలో హెచ్చరిక సంకేతాలు కనిపించలేదు.',
      unchecked: 'ఇక్కడ ఏదీ చెక్ చేయలేకపోయాం.',
    },
    reason: {
      codes: 'ఇది మిమ్మల్ని కోడ్, PIN లేదా పాస్‌వర్డ్ అడుగుతోంది.',
      money: 'ఇది మిమ్మల్ని డబ్బు అడుగుతోంది.',
      googleWarning: 'ఈ లింక్ గురించి Google హెచ్చరిక ఇచ్చింది.',
      payment: 'పేమెంట్ స్క్రీన్‌షాట్‌లో తేడాలు ఉన్నాయి.',
      newSite: 'ఈ వెబ్‌సైట్ చాలా కొత్తది.',
      password: 'ఈ వెబ్‌సైట్ మీ పాస్‌వర్డ్ అడుగుతోంది.',
      mismatch: 'పేరు లేదా లింక్, వాళ్లు చెప్పుకుంటున్న దానితో సరిపోలడం లేదు.',
      authority: 'పంపినవారు తాము అధికారి అని చెప్తున్నారు.',
      secrecy: 'దీన్ని ఎవరికీ చెప్పవద్దని మీకు చెప్తున్నారు.',
      pressure: 'మిమ్మల్ని భయపెట్టడానికి లేదా తొందరపెట్టడానికి ప్రయత్నిస్తున్నారు.',
      known: 'ఇది ఇంతకు ముందు రిపోర్ట్ లేదా బ్లాక్ చేసిన దానితో సరిపోలుతోంది.',
      media: 'ఫోటో లేదా వీడియోలో ఎడిటింగ్ లేదా AI సంకేతాలు ఉన్నాయి. ఇది సంకేతం మాత్రమే, రుజువు కాదు.',
    },
    advice: {
      scam: 'డబ్బు పంపవద్దు, కోడ్‌లు చెప్పవద్దు, లింక్‌లు తెరవవద్దు. డబ్బు పోతే 1930కి కాల్ చేయండి.',
      suspicious: 'ఏదైనా చేసే ముందు, మీ దగ్గర ముందే ఉన్న నంబర్‌లో ఆ వ్యక్తిని లేదా కంపెనీని అడగండి.',
      no_signs: 'ఇది హామీ కాదు. ఎవరైనా మిమ్మల్ని డబ్బు లేదా కోడ్ అడిగితే ముందు చెక్ చేయండి.',
      unchecked: 'మీరు నమ్మే వ్యక్తిని అడిగే వరకు డబ్బు పంపవద్దు, కోడ్‌లు చెప్పవద్దు.',
    },
    confirmPayment: 'డబ్బు వచ్చిందో లేదో మీ బ్యాంక్ యాప్‌లో చూడండి, స్క్రీన్‌షాట్‌లో కాదు.',
  },
  bn: {
    lead: {
      scam: 'এটা প্রতারণা বলে মনে হচ্ছে।',
      suspicious: 'সাবধান: এখানে কিছু জিনিস মিলছে না।',
      no_signs: 'আপনি যা পাঠিয়েছেন তাতে কোনো সতর্কতার চিহ্ন পাওয়া যায়নি।',
      unchecked: 'এখানে কিছুই যাচাই করা যায়নি।',
    },
    reason: {
      codes: 'এতে আপনার কাছে কোড, PIN বা পাসওয়ার্ড চাওয়া হয়েছে।',
      money: 'এতে আপনার কাছে টাকা চাওয়া হয়েছে।',
      googleWarning: 'এই লিংক নিয়ে Google সতর্ক করেছে।',
      payment: 'পেমেন্টের স্ক্রিনশটে গোলমাল আছে।',
      newSite: 'এই ওয়েবসাইট খুবই নতুন।',
      password: 'এই ওয়েবসাইট আপনার পাসওয়ার্ড চায়।',
      mismatch: 'যে পরিচয় দেওয়া হয়েছে, নাম বা লিংক তার সঙ্গে মেলে না।',
      authority: 'প্রেরক নিজেকে সরকারি কর্তা বলে দাবি করছে।',
      secrecy: 'আপনাকে ব্যাপারটা গোপন রাখতে বলা হয়েছে।',
      pressure: 'আপনাকে ভয় দেখানো বা তাড়া দেওয়ার চেষ্টা হচ্ছে।',
      known: 'এটা আগে রিপোর্ট বা ব্লক করা কিছুর সঙ্গে মেলে।',
      media: 'ছবি বা ভিডিওতে এডিটিং বা AI-এর চিহ্ন আছে। এটা ইঙ্গিত, প্রমাণ নয়।',
    },
    advice: {
      scam: 'টাকা পাঠাবেন না, কোড বলবেন না, লিংক খুলবেন না। টাকা চলে গেলে 1930 নম্বরে কল করুন।',
      suspicious: 'কিছু করার আগে আপনার কাছে আগে থেকে থাকা নম্বরে সেই ব্যক্তি বা কোম্পানিকে জিজ্ঞেস করুন।',
      no_signs: 'এটা গ্যারান্টি নয়। কেউ আপনার কাছে টাকা বা কোড চাইলে আগে যাচাই করুন।',
      unchecked: 'বিশ্বস্ত কাউকে জিজ্ঞেস না করে টাকা বা কোড দেবেন না।',
    },
    confirmPayment: 'টাকা এসেছে কি না আপনার ব্যাংক অ্যাপে দেখুন, স্ক্রিনশটে নয়।',
  },
};

function reasonsFor(findings: readonly Finding[]): Reason[] {
  const ids = findings.filter((f) => f.level !== 'info').map((f) => f.id);
  return REASONS.filter(([, re]) => ids.some((id) => re.test(id)))
    .slice(0, MAX_REASONS)
    .map(([reason]) => reason);
}

/** True when at least one agent finished a check. */
export function anythingChecked(c: Pick<CaseFile, 'steps'>): boolean {
  return c.steps.some(
    (s) => s.status === 'done' && s.agent !== 'intel' && CHECKING_AGENTS.some((a) => a === s.agent),
  );
}

/**
 * The AI's description between our own verdict and advice. The AI writes neither: a small model
 * once turned the finding "tells you not to talk to anyone" into that very advice.
 */
export function withOurAdvice(description: string, c: CaseFile, lang: Lang): string {
  const s = STRINGS[lang];
  return [
    s.lead[c.verdict],
    description,
    s.advice[c.verdict],
    ...(c.payments.length ? [s.confirmPayment] : []),
  ].join(' ');
}

export function templateSummary(c: CaseFile, lang: Lang): string {
  const s = STRINGS[lang];
  const outcome = anythingChecked(c) ? c.verdict : 'unchecked';
  const reasons =
    outcome === 'scam' || outcome === 'suspicious'
      ? reasonsFor(c.steps.flatMap((step) => step.findings))
      : [];
  return [
    s.lead[outcome],
    ...reasons.map((r) => s.reason[r]),
    s.advice[outcome],
    ...(c.payments.length ? [s.confirmPayment] : []),
  ].join(' ');
}

/**
 * Scam patterns the engine has no signal for (its SIGNAL_IDS are frozen in contracts): money-mule
 * recruitment, "family on a new number" asking for money, sextortion, loan-recovery threats and
 * requests to pay in crypto or to a wallet address.
 * Each is a combination of concepts in one message, never a single word, and each is a warning
 * sign, not proof. Phrases cover English, Hindi, Hinglish, Telugu and Bengali, and Telugu and
 * Bengali typed in Latin letters. The hi, te and bn phrases were written by AI and need a native
 * reader (docs/progress/a.md).
 *
 * Awareness messages ("beware…", "report at 1930", "never rent your account") describe these
 * scams; they are skipped.
 */
import { normalizeText, type AnalysisResult, type Finding } from '@akshi/contracts';

export type PatternId =
  | 'scam.money_mule'
  | 'scam.family_new_number'
  | 'scam.sextortion'
  | 'scam.loan_harassment'
  | 'scam.crypto_payment'
  | 'scam.group_invite'
  | 'scam.bank_details_change'
  | 'scam.loan_app';

/**
 * The message step's score is at least this when the pattern is found (SPEC_A §3.4 thresholds:
 * 40 suspicious, 70 scam). A family message without a money request has no floor.
 */
export const PATTERN_FLOOR: Readonly<Record<PatternId, number>> = {
  'scam.money_mule': 55,
  'scam.family_new_number': 55,
  'scam.sextortion': 70,
  'scam.loan_harassment': 70,
  'scam.crypto_payment': 55,
  'scam.group_invite': 55,
  'scam.bank_details_change': 55,
  /** suspicious, not scam: real lenders advertise too; the warning needs a risky sign as well */
  'scam.loan_app': 45,
};

// ───────────── concepts ─────────────

const MULE_DIRECT = [
  'rent your bank account',
  'rent your account',
  'account on rent',
  'accounts on rent',
  'current account on rent',
  'sell your bank account',
  'sell your account',
  'lend your bank account',
  'buy your bank account',
  'bank account kit',
  'rent your sim',
  'sell your sim',
  'use your bank account for',
  'account kiraye par',
  'account kiraye pe',
  'khata kiraye par',
  'account rent par',
  'account rent pe',
  'apna account bech',
  'bank account bech',
  'खाता किराये पर',
  'खाता किराए पर',
  'अकाउंट किराए पर',
  'अकाउंट किराये पर',
  'बैंक खाता बेच',
  'अपना खाता बेच',
  'ఖాతా అద్దెకు',
  'అకౌంట్ అద్దెకు',
  'బ్యాంక్ ఖాతా అమ్మ',
  'অ্যাকাউন্ট ভাড়া',
  'ব্যাংক অ্যাকাউন্ট বিক্রি',
  'account adde ki',
  'account addeki',
  'account bhara',
];

const RECEIVE_FORWARD = [
  'receive payments in your account',
  'receive money in your account',
  'receive payments on your upi',
  'payments will come to your account',
  'money will come in your account',
  'money will come to your account',
  'forward the money',
  'transfer it to the account we',
  'transfer the amount to our',
  'withdraw the cash and',
  'withdraw and send',
  'send it back to us',
  'aapke account me paise aayenge',
  'aapke account mein paise aayenge',
  'account me payment aayega',
  'paise aage bhej',
  'आपके खाते में पैसे आएंगे',
  'आपके अकाउंट में पैसे आएंगे',
  'खाते में पैसे आएंगे',
  'पैसे आगे भेज',
  'మీ ఖాతాలో డబ్బు వస్తుంది',
  'మీ అకౌంట్ లో డబ్బు వస్తుంది',
  'ముందుకు పంపండి',
  'আপনার অ্যাকাউন্টে টাকা আসবে',
  'টাকা অন্য অ্যাকাউন্টে পাঠিয়ে দিন',
  'mee account lo dabbulu vastayi',
  'apnar account e taka asbe',
];

const COMMISSION = ['commission', 'per transaction', 'kamishan', 'कमीशन', 'కమీషన్', 'కమిషన్', 'কমিশন'];
const COMMISSION_RE = /keep\s+\d{1,2}\s?%|\d{1,2}\s?%\s+(?:of every|per|on each)/iu;

const NEW_NUMBER = [
  'my new number',
  'this is my new number',
  'new number',
  'changed my number',
  'my phone is broken',
  'my phone broke',
  'lost my phone',
  'phone got damaged',
  "using a friend's phone",
  'using my friend’s phone',
  'save this number',
  'delete the old number',
  'mera naya number',
  'naya number',
  'number badal gaya',
  'phone kharab ho gaya',
  'phone toot gaya',
  'phone gum ho gaya',
  'dost ka phone',
  'मेरा नया नंबर',
  'नया नंबर',
  'नंबर बदल',
  'फोन खराब हो गया',
  'फोन टूट गया',
  'फोन खो गया',
  'दोस्त का फोन',
  'నా కొత్త నంబర్',
  'కొత్త నంబర్',
  'ఫోన్ పాడైంది',
  'ఫోన్ పోయింది',
  'ఫ్రెండ్ ఫోన్',
  'আমার নতুন নম্বর',
  'নতুন নম্বর',
  'ফোন খারাপ হয়ে গেছে',
  'ফোন হারিয়ে গেছে',
  'বন্ধুর ফোন',
  'na kotha number',
  'kotha number',
  'amar notun number',
  'notun number',
];

const FAMILY = [
  'mum',
  'mom',
  'mummy',
  'mother',
  'dad',
  'daddy',
  'papa',
  'father',
  'son',
  'daughter',
  'beta',
  'bhai',
  'bhaiya',
  'brother',
  'sister',
  'didi',
  'uncle',
  'aunty',
  "it's me",
  'its me',
  'मम्मी',
  'माँ',
  'मां',
  'पापा',
  'बेटा',
  'बेटी',
  'भाई',
  'भैया',
  'दीदी',
  'बहन',
  'అమ్మ',
  'అమ్మా',
  'నాన్న',
  'అన్నయ్య',
  'అక్క',
  'తమ్ముడు',
  'చెల్లి',
  'মা',
  'বাবা',
  'দাদা',
  'দিদি',
  'ভাই',
  'বোন',
  'amma',
  'nanna',
  'annayya',
  'akka',
  'baba',
  'dada',
];

const MONEY_ASK = [
  'send money',
  'send me',
  'need money',
  'can you send',
  'can you pay',
  'pay this',
  'transfer',
  'gpay me',
  'phonepe me',
  'paytm me',
  'urgent',
  'paise bhejo',
  'paise bhej do',
  'paise chahiye',
  'transfer kar do',
  'gpay kar do',
  'पैसे भेज',
  'पैसे चाहिए',
  'ट्रांसफर कर',
  'డబ్బు పంపు',
  'డబ్బులు పంపు',
  'డబ్బు కావాలి',
  'ట్రాన్స్ఫర్ చెయ్యి',
  'টাকা পাঠাও',
  'টাকা পাঠান',
  'টাকা লাগবে',
  'ট্রান্সফার করো',
  'dabbulu pampu',
  'dabbu kavali',
  'taka pathao',
  'taka lagbe',
];
const AMOUNT_RE = /(?:₹|\brs\.?|\binr)\s?\d/iu;

const INTIMATE = [
  'nude',
  'naked',
  'private video',
  'private photo',
  'intimate',
  'obscene',
  'sex video',
  'adult video',
  'morphed',
  'morph',
  'edited photo',
  'recorded your video call',
  'video call recording',
  'nangi',
  'ashleel',
  'gandi video',
  'अश्लील',
  'न्यूड',
  'नग्न',
  'गंदी वीडियो',
  'प्राइवेट वीडियो',
  'मॉर्फ',
  'అశ్లీల',
  'న్యూడ్',
  'నగ్న',
  'ప్రైవేట్ వీడియో',
  'మార్ఫ్',
  'অশ্লীল',
  'ন্যুড',
  'নগ্ন',
  'প্রাইভেট ভিডিও',
  'মর্ফ',
];

const SHARE_THREAT = [
  'send it to your contacts',
  'send to your contacts',
  'send to all your contacts',
  'send it to all your contacts',
  'share it with your family',
  'send it to your family',
  'send to your family',
  'send it to your friends',
  'your contacts will see',
  'everyone will see',
  'make it viral',
  'will go viral',
  'leak your',
  'viral kar denge',
  'viral kar dunga',
  'contacts ko bhej',
  'family ko bhej',
  'sabko bhej denge',
  'upload kar denge',
  'वायरल कर',
  'कॉन्टैक्ट्स को भेज',
  'परिवार को भेज',
  'सबको भेज',
  'अपलोड कर देंगे',
  'వైరల్ చేస్తా',
  'కాంటాక్ట్స్ కి పంపుతా',
  'కుటుంబానికి పంపుతా',
  'అందరికీ పంపుతా',
  'ভাইরাল করে দেব',
  'কন্টাক্টে পাঠিয়ে দেব',
  'পরিবারকে পাঠিয়ে দেব',
  'সবাইকে পাঠিয়ে দেব',
  'viral chestam',
  'viral kore debo',
];

const LOAN = [
  'loan',
  'emi',
  'repay',
  'repayment',
  'overdue',
  'due amount',
  'outstanding amount',
  'karz',
  'karza',
  'kist',
  'लोन',
  'कर्ज',
  'क़र्ज़',
  'किस्त',
  'ईएमआई',
  'లోన్',
  'అప్పు',
  'ఈఎంఐ',
  'লোন',
  'ঋণ',
  'কিস্তি',
  'ইএমআই',
  'appu',
];

const DEFAME = [
  'call your contacts',
  'message your contacts',
  'message all your contacts',
  'call all your contacts',
  'call your family',
  'call your relatives',
  'call your office',
  'your photo will be sent',
  'send your photo to',
  'declare you a fraud',
  'label you a fraud',
  'tell everyone you',
  'sabko call',
  'contacts ko call',
  'rishtedaron ko call',
  'badnaam kar',
  'सबको कॉल',
  'रिश्तेदारों को कॉल',
  'बदनाम कर',
  'धोखेबाज घोषित',
  'అందరికీ కాల్',
  'పరువు తీస్తా',
  'সবাইকে ফোন',
  'বদনাম করে দেব',
];

/** Awareness and genuine-advice wording: such messages describe the scam, they are not one. */
const ADVISORY = [
  'beware',
  'be aware',
  'be alert',
  'scammers',
  'fraudsters',
  'awareness',
  'report it at',
  '1930',
  'cybercrime.gov.in',
  'sanchar saathi',
  'chakshu',
  'सावधान',
  'जागरूक',
  'ठगों',
  'జాగ్రత్త',
  'మోసగాళ్ల',
  'সাবধান',
  'প্রতারকদের',
];

/** Telegram and WhatsApp group invites (private invite links, not public channel names). */
const INVITE_RE =
  /(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:\+|joinchat\/)[\w-]{6,}|(?:https?:\/\/)?chat\.whatsapp\.com\/(?:invite\/)?[A-Za-z0-9]{10,}/i;
/** The bait that task, trading and "VIP tips" groups open with. */
const GROUP_BAIT = [
  'earn',
  'earning',
  'income',
  'profit',
  'returns',
  'part time',
  'part-time',
  'work from home',
  'daily task',
  'tasks',
  'like and earn',
  'rating task',
  'invest',
  'investment',
  'trading',
  'stock tips',
  'share tips',
  'ipo',
  'vip group',
  'signals',
  'guaranteed',
  'double your',
  'kamai',
  'kamaye',
  'munafa',
  'nivesh',
  'कमाई',
  'कमाएं',
  'मुनाफा',
  'निवेश',
  'ట్రేడింగ్',
  'సంపాదన',
  'పెట్టుబడి',
  'లాభం',
  'আয় করুন',
  'বিনিয়োগ',
  'লাভ',
];
/** "Our bank account has changed, pay to the new one": invoice and rent fraud. */
const BANK_CHANGE = [
  'bank details have changed',
  'bank details have been changed',
  'bank details changed',
  'changed our bank',
  'changed my bank',
  'updated bank details',
  'new bank details',
  'new bank account',
  'new account details',
  'to our new account',
  'to the new account',
  'to this new account',
  'to my new account',
  'update the beneficiary',
  'old account is frozen',
  'old account is blocked',
  'old account is closed',
  'account is under audit',
  'naye account me',
  'naye account mein',
  'account change ho gaya',
  'नए खाते में',
  'नया खाता',
  'बैंक डिटेल बदल',
  'खाता बदल',
  'కొత్త ఖాతా',
  'కొత్త అకౌంట్',
  'নতুন অ্যাকাউন্ট',
  'নতুন একাউন্ট',
  'নতুন ব্যাংক অ্যাকাউন্ট',
];
/** what the new account is for: an invoice, rent, fees, a payment */
const BANK_CHANGE_PAY = [
  'invoice',
  'payment',
  'pay',
  'transfer',
  'remit',
  'rent',
  'fees',
  'dues',
  'bill',
  'outstanding',
  'bhejo',
  'भुगतान',
  'किराया',
  'चालान',
  'చెల్లింపు',
  'అద్దె',
  'পেমেন্ট',
  'ভাড়া',
];
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/;

/** Crypto words. With a payment ask or a wallet address, a message asking to pay this way. */
const CRYPTO = [
  'usdt',
  'tether',
  'bitcoin',
  'btc',
  'ethereum',
  'eth',
  'crypto',
  'cryptocurrency',
  'binance',
  'trc20',
  'trc-20',
  'erc20',
  'erc-20',
  'bep20',
  'wallet address',
  'क्रिप्टो',
  'बिटकॉइन',
  'క్రిప్టో',
  'బిట్‌కాయిన్',
  'బిట్ కాయిన్',
  'ক্রিপ্টো',
  'বিটকয়েন',
];
/** Asking to pay in crypto, or to a wallet. */
const CRYPTO_ASK = [
  'pay in usdt',
  'pay in crypto',
  'pay in bitcoin',
  'pay via usdt',
  'pay via crypto',
  'payment in usdt',
  'payment in crypto',
  'send usdt',
  'send bitcoin',
  'send btc',
  'send crypto',
  'deposit usdt',
  'deposit crypto',
  'transfer usdt',
  'buy usdt and send',
  'to this wallet',
  'to the wallet',
  'to my wallet',
  'usdt only',
  'only usdt',
  'usdt bhejo',
  'usdt bhej do',
  'usdt me pay',
  'crypto me pay',
  'usdt में',
  'क्रिप्टो में',
  'वॉलेट में भेज',
  'usdt పంపండి',
  'usdt లో',
  'క్రిప్టోలో',
  'usdt পাঠান',
  'ক্রিপ্টোতে',
];
/** An offer of a quick loan: what fake loan apps lead with. */
const LOAN_OFFER = [
  'instant loan',
  'instant cash loan',
  'quick loan',
  'loan approved',
  'loan sanctioned',
  'pre-approved loan',
  'pre approved loan',
  'preapproved loan',
  'loan in 5 minutes',
  'loan in 10 minutes',
  'loan in minutes',
  'get a loan',
  'get loan',
  'loan app',
  'turant loan',
  'loan milega',
  'तुरंत लोन',
  'इंस्टेंट लोन',
  'लोन मंजूर',
  'लोन स्वीकृत',
  'తక్షణ రుణం',
  'ఇన్‌స్టంట్ లోన్',
  'లోన్ మంజూరు',
  'তাৎক্ষণিক ঋণ',
  'ইনস্ট্যান্ট লোন',
  'লোন মঞ্জুর',
];
/** What makes a loan offer risky: no credit check, no papers, or a fee first. */
const LOAN_RISKY = [
  'no cibil',
  'without cibil',
  'low cibil',
  'bad cibil',
  'any cibil',
  'no credit check',
  'no documents',
  'no document',
  'without documents',
  'zero documents',
  'no paperwork',
  'processing fee',
  'file charge',
  'file charges',
  'advance fee',
  'registration fee',
  'pay first',
  'बिना सिबिल',
  'बिना दस्तावेज',
  'बिना कागज',
  'प्रोसेसिंग फीस',
  'సిబిల్ లేకుండా',
  'పత్రాలు లేకుండా',
  'প্রসেসিং ফি',
  'সিবিল ছাড়া',
  'কাগজ ছাড়া',
];
/** A plain ask for payment, to pair with a wallet address. */
const PAY_ASK = [
  'pay',
  'send',
  'deposit',
  'transfer',
  'invest',
  'fee',
  'fine',
  'bhejo',
  'jama karo',
  'भेजें',
  'भेजो',
  'जमा कर',
  'పంపండి',
  'చెల్లించండి',
  'পাঠান',
  'জমা দিন',
];
/**
 * Wallet addresses, read from the text as typed (case matters): Bitcoin (1…, 3…, bc1…),
 * Ethereum and BSC (0x + 40 hex), and TRON (T + 33), where USDT is most often sent.
 */
const WALLET_RE =
  /(?<![A-Za-z0-9])(?:bc1[ac-hj-np-z02-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|0x[a-fA-F0-9]{40}|T[1-9A-HJ-NP-Za-km-z]{33})(?![A-Za-z0-9])/g;

/** The wallet addresses in a message, at most five, in order. */
export function walletAddresses(raw: string): string[] {
  const out: string[] = [];
  for (const m of raw.matchAll(WALLET_RE)) {
    // a legacy Bitcoin address mixes letters and digits; a long run of one kind is something else
    if (/^[13]/.test(m[0]) && !(/[A-Za-z]/.test(m[0]) && /\d.*\d.*\d/.test(m[0].slice(1))))
      continue;
    if (!out.includes(m[0])) out.push(m[0]);
    if (out.length === 5) break;
  }
  return out;
}

/** "never / do not / don't" just before a phrase: "never rent your bank account". */
const NEGATED_BEFORE =
  /(?:\b(?:never|not|don'?t|dont|avoid|nobody should)\b|(?:^|\s)(?:mat|na|मत|न|ना|వద్దు|না))[\s\S]{0,12}$/iu;
/** Hindi, Telugu and Bengali put the "do not" after the verb: "खाता किराए पर मत दें". */
const NEGATED_AFTER =
  /^[\s\S]{0,15}(?:\bmat\b|मत|न दें|ना दें|न दे|వద్దు|ఇవ్వకండి|ఇవ్వొద్దు|দেবেন না|করবেন না)/iu;

// ───────────── matching ─────────────

const ASCII = /^[\x20-\x7e’]+$/;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * One regex per concept. A phrase starts at a word start. Latin phrases, and short Indic ones
 * (four code points or fewer, such as মা or भाई), also end at a word end; longer Indic phrases may
 * take a suffix (కొత్త నంబర్ → కొత్త నంబర్‌తో).
 */
function concept(phrases: readonly string[]): RegExp {
  const parts = [...new Set(phrases.map((p) => normalizeText(p).toLowerCase()))]
    .sort((a, b) => b.length - a.length)
    .map((p) => {
      const bounded = ASCII.test(p) || [...p].length <= 4;
      return `(?<![\\p{L}\\p{M}\\p{N}])${escapeRe(p)}${bounded ? '(?![\\p{L}\\p{M}\\p{N}])' : ''}`;
    });
  return new RegExp(parts.join('|'), 'giu');
}

/** An Android app file, or a link to one, sent in a message. */
const APK_RE = /(?<![\p{L}\p{N}])apk(?![\p{L}\p{N}])/iu;
/** Advice against loan apps ("never download instant loan apps"), not an offer. */
const LOAN_WARNING_RE =
  /\b(?:never|don'?t|do not|avoid|beware of)\b[^.!?\n]{0,30}\b(?:instant|quick|loan)\b/iu;
/** A link or a download ask, to pair with a plain loan offer. */
const DOWNLOAD_RE =
  /https?:\/\/|\bwww\.|\b(?:download|install|play store)\b|डाउनलोड|డౌన్‌లోడ్|ডাউনলোড/iu;

const RE = {
  loanOffer: concept(LOAN_OFFER),
  loanRisky: concept(LOAN_RISKY),
  muleDirect: concept(MULE_DIRECT),
  receiveForward: concept(RECEIVE_FORWARD),
  commission: concept(COMMISSION),
  newNumber: concept(NEW_NUMBER),
  family: concept(FAMILY),
  moneyAsk: concept(MONEY_ASK),
  intimate: concept(INTIMATE),
  shareThreat: concept(SHARE_THREAT),
  loan: concept(LOAN),
  defame: concept(DEFAME),
  advisory: concept(ADVISORY),
  crypto: concept(CRYPTO),
  groupBait: concept(GROUP_BAIT),
  bankChange: concept(BANK_CHANGE),
  bankChangePay: concept(BANK_CHANGE_PAY),
  cryptoAsk: concept(CRYPTO_ASK),
  payAsk: concept(PAY_ASK),
};

function has(re: RegExp, text: string, skipNegated = false): boolean {
  re.lastIndex = 0;
  for (const m of text.matchAll(re)) {
    if (!skipNegated) return true;
    const before = text.slice(Math.max(0, m.index - 30), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 30);
    if (!NEGATED_BEFORE.test(before) && !NEGATED_AFTER.test(after)) return true;
  }
  return false;
}

export interface PatternFacts {
  /** at least one money-related entity (amount or UPI ID) in the message */
  moneyEntity: boolean;
  /** the engine found genuine safety advice */
  safetyAdvice: boolean;
}

export interface PatternHit {
  id: PatternId;
  /** family pattern without a money request, or a loan offer with no risky sign: a notice, no floor */
  withMoney: boolean;
  /** crypto pattern: the wallet addresses in the message */
  wallets?: string[];
}

/** The patterns in one message. Pure; the text is normalised here. */
export function findPatterns(raw: string, facts: Partial<PatternFacts> = {}): PatternHit[] {
  const text = normalizeText(raw).toLowerCase();
  if (!text || facts.safetyAdvice || has(RE.advisory, text)) return [];
  const out: PatternHit[] = [];

  const mule =
    has(RE.muleDirect, text, true) ||
    (has(RE.receiveForward, text, true) && (has(RE.commission, text) || COMMISSION_RE.test(text)));
  if (mule) out.push({ id: 'scam.money_mule', withMoney: true });

  if (has(RE.newNumber, text) && has(RE.family, text)) {
    const withMoney = !!facts.moneyEntity || has(RE.moneyAsk, text) || AMOUNT_RE.test(text);
    out.push({ id: 'scam.family_new_number', withMoney });
  }

  const threat = has(RE.shareThreat, text);
  const intimate = has(RE.intimate, text);
  if (has(RE.loan, text) && (threat || intimate || has(RE.defame, text)))
    out.push({ id: 'scam.loan_harassment', withMoney: true });
  else if (intimate && threat) out.push({ id: 'scam.sextortion', withMoney: true });

  if (INVITE_RE.test(raw) && has(RE.groupBait, text, true))
    out.push({ id: 'scam.group_invite', withMoney: true });

  if (
    has(RE.bankChange, text, true) &&
    (has(RE.bankChangePay, text) || IFSC_RE.test(normalizeText(raw)) || AMOUNT_RE.test(text))
  )
    out.push({ id: 'scam.bank_details_change', withMoney: true });

  const wallets = walletAddresses(normalizeText(raw));
  const crypto =
    has(RE.cryptoAsk, text, true) ||
    (wallets.length > 0 && (has(RE.crypto, text) || has(RE.payAsk, text, true)));
  if (crypto) out.push({ id: 'scam.crypto_payment', withMoney: true, wallets });

  // a recovery threat is the loan-harassment pattern; this is the offer that comes before it
  if (
    !out.some((h) => h.id === 'scam.loan_harassment') &&
    !LOAN_WARNING_RE.test(text) &&
    has(RE.loanOffer, text, true)
  ) {
    const risky = has(RE.loanRisky, text) || APK_RE.test(raw);
    if (risky || DOWNLOAD_RE.test(raw)) out.push({ id: 'scam.loan_app', withMoney: risky });
  }

  return out;
}

// ───────────── findings ─────────────

function toFinding(hit: PatternHit, evidenceIds: string[]): Finding {
  switch (hit.id) {
    case 'scam.money_mule':
      return {
        id: hit.id,
        level: 'warning',
        title: "Asks to use your bank account or SIM for other people's money",
        detail:
          "Letting others move money through your account (a 'money mule') can get the account frozen and your name into a police case, even if you keep nothing. Do not agree.",
        evidenceIds,
      };
    case 'scam.family_new_number':
      return hit.withMoney
        ? {
            id: hit.id,
            level: 'warning',
            title: 'Says it is family or a friend on a new number, and asks for money',
            detail:
              'Call the person on the number you already have, or ask something only they would know, before you pay anything.',
            evidenceIds,
          }
        : {
            id: hit.id,
            level: 'notice',
            title: 'Says it is family or a friend on a new number',
            detail: 'Check on the old number before you trust the new one.',
            evidenceIds,
          };
    case 'scam.sextortion':
      return {
        id: hit.id,
        level: 'critical',
        title: 'Threatens to share private or edited photos or videos',
        detail:
          'Do not pay: paying usually brings more demands. Keep the messages, block the sender and report at 1930 or cybercrime.gov.in. Edited (morphed) pictures are a common trick.',
        evidenceIds,
      };
    case 'scam.loan_harassment':
      return {
        id: hit.id,
        level: 'critical',
        title: 'Loan recovery message that threatens to shame you or contact your family',
        detail:
          'Lenders and their agents are not allowed to threaten you, shame you or call your contacts. Keep the messages and report at 1930 or cybercrime.gov.in.',
        evidenceIds,
      };
    case 'scam.group_invite':
      return {
        id: hit.id,
        level: 'warning',
        title: 'Invites you to a Telegram or WhatsApp group with earnings or investment bait',
        detail:
          'Fake "task", trading and "VIP stock tips" groups start like this: small payouts first, then larger deposits that cannot be withdrawn. Do not join or pay to "unlock" earnings.',
        evidenceIds,
      };
    case 'scam.bank_details_change':
      return {
        id: hit.id,
        level: 'warning',
        title: 'Says the bank account for a payment has changed',
        detail:
          'Before you pay, call the company or person on a number you already have (not one in this message) and confirm the new account. Fraudsters send fake "new bank details" for invoices, rent and fees.',
        evidenceIds,
      };
    case 'scam.loan_app': {
      const check =
        "Check that the app is on RBI's list of digital lending apps (linked from rbi.org.in) and that the lender is a bank or NBFC registered with RBI. Install apps only from the Play Store or App Store, never an APK from a link.";
      return hit.withMoney
        ? {
            id: hit.id,
            level: 'warning',
            title: 'A quick-loan offer with a fee first, no credit check or an app file',
            detail: `Fake loan apps promise money without a CIBIL check or documents, ask for a "processing fee" first, then copy your contacts and photos to harass you. ${check}`,
            evidenceIds,
          }
        : {
            id: hit.id,
            level: 'notice',
            title: 'A loan offer with an app or a link',
            detail: check,
            evidenceIds,
          };
    }
    case 'scam.crypto_payment': {
      const w = hit.wallets ?? [];
      return {
        id: hit.id,
        level: 'warning',
        title: 'Asks you to pay in crypto (USDT, Bitcoin) or to a wallet address',
        detail:
          'Crypto payments cannot be reversed, and no bank, police, court or employer in India collects fees in crypto. Fake investment and task scams ask for USDT.' +
          (w.length
            ? ` If you report it at 1930 or cybercrime.gov.in, include the wallet address: ${w.join(', ')}.`
            : ' If you report it at 1930 or cybercrime.gov.in, include any wallet address they gave.'),
        evidenceIds,
      };
    }
  }
}

export function patternFindings(
  r: Pick<AnalysisResult, 'text' | 'signals' | 'entities'>,
  evidenceIds: string[] = [],
): Finding[] {
  const hits = findPatterns(r.text, {
    moneyEntity: r.entities.amounts.length + r.entities.upiIds.length > 0,
    safetyAdvice: r.signals.some((s) => s.id === 'SAFETY_ADVICE'),
  });
  return hits.map((h) => toFinding(h, evidenceIds));
}

/** The lowest score these findings allow for the message step, or null when none applies. */
export function patternFloor(findings: readonly Pick<Finding, 'id' | 'level'>[]): number | null {
  let floor: number | null = null;
  for (const f of findings) {
    const v = PATTERN_FLOOR[f.id as PatternId];
    if (v === undefined || f.level === 'notice' || f.level === 'info') continue;
    floor = Math.max(floor ?? 0, v);
  }
  return floor;
}

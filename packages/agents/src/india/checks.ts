/**
 * Caller and SMS sender checks for India: who a message or call claims to be against the kind of
 * number or header it comes from. Every finding is a warning sign, never proof, and cites its rule
 * (sources.ts). Pure: the Message agent and the Tools page both call `callerFindings`.
 */
import type { AnalysisResult, Finding } from '@akshi/contracts';
import { headerBrands, headerIn, parseHeader, type SenderHeader } from './header';
import { classifyNumber, numbersIn, type IndianNumber } from './phone';

export type Channel = 'sms' | 'call' | 'whatsapp' | 'unknown';

/** What the checks need from a message and its engine result. */
export interface CallerFacts {
  text: string;
  /** the caller's number or the SMS header, as the person typed it; else read from the text */
  sender?: string;
  channel?: Channel;
  /** engine signal ids */
  signals: readonly string[];
  category: string | null;
  /** brands the message claims to be (engine `entities.brands`) */
  brands: readonly { brand: string; kind: string }[];
  /** phones the engine found, with what they claim to be */
  phones: readonly { raw: string; claimedAs?: string }[];
}

export function factsFrom(
  r: Pick<AnalysisResult, 'text' | 'signals' | 'category' | 'entities'>,
  extra: { sender?: string; channel?: Channel } = {},
): CallerFacts {
  return {
    text: r.text,
    signals: r.signals.filter((s) => s.weight > 0).map((s) => s.id),
    category: r.category,
    brands: r.entities.brands.map((b) => ({ brand: b.brand, kind: b.kind })),
    phones: r.entities.phones.map((p) => ({
      raw: p.raw,
      ...(p.claimedAs ? { claimedAs: p.claimedAs } : {}),
    })),
    ...extra,
  };
}

const AUTHORITY_SIGNALS = new Set([
  'BANK_IMPERSONATION',
  'AUTHORITY_CLAIM',
  'THREAT_LEGAL',
  'CUSTOMER_CARE_NUMBER',
]);
const AUTHORITY_CATEGORIES = new Set([
  'fake_kyc',
  'digital_arrest',
  'courier_customs',
  'impersonation_govt',
  'fake_customer_care',
]);
const AUTHORITY_KINDS = new Set(['bank', 'govt', 'courier']);
const AUTHORITY_WORDS =
  /\b(?:bank|rbi|reserve bank|police|cbi|customs|cyber ?cell|income tax|trai|courier|kyc)\b|बैंक|पुलिस|आरबीआई|कस्टम|బ్యాంక్|పోలీస్|ব্যাংক|পুলিশ/iu;

const SENSITIVE_SIGNALS = new Set([
  'ASKS_OTP',
  'ASKS_PIN',
  'ASKS_CVV_PASSWORD',
  'ASKS_REMOTE_APP',
  'THREAT_BLOCK',
  'COLLECT_REQUEST',
  'ADVANCE_FEE',
  'RECEIVE_WITH_PIN',
  'QR_TO_RECEIVE',
]);
const OTP_KYC_SIGNALS = new Set(['ASKS_OTP', 'ASKS_PIN', 'ASKS_CVV_PASSWORD']);
const OTP_KYC_WORDS = /\b(?:otp|kyc|pin)\b|ओटीपी|केवाईसी|ఓటీపీ|ওটিপি/iu;
const SENSITIVE_WORDS =
  /\b(?:otp|kyc|pin|cvv|blocked?|suspend(?:ed)?|pay(?:ment)?|transfer)\b|ओटीपी|केवाईसी|ब्लॉक/iu;

/** Who the message claims to be, in a few words; null when it claims no bank or authority. */
export function claimedAuthority(f: CallerFacts): string | null {
  const brand = f.brands.find((b) => AUTHORITY_KINDS.has(b.kind));
  if (brand) return brand.brand;
  const phone = f.phones.find((p) => p.claimedAs && p.claimedAs !== 'unknown');
  if (phone?.claimedAs === 'bank' || phone?.claimedAs === 'customer_care') return 'a bank';
  if (phone?.claimedAs === 'police') return 'the police';
  if (phone?.claimedAs === 'courier') return 'a courier';
  if (f.signals.some((s) => AUTHORITY_SIGNALS.has(s))) return 'a bank or an authority';
  if (f.category && AUTHORITY_CATEGORIES.has(f.category)) return 'a bank or an authority';
  return AUTHORITY_WORDS.test(f.text) ? 'a bank or an authority' : null;
}

function asksSensitive(f: CallerFacts): boolean {
  return f.signals.some((s) => SENSITIVE_SIGNALS.has(s)) || SENSITIVE_WORDS.test(f.text);
}

function asksOtpOrKyc(f: CallerFacts): boolean {
  return (
    f.signals.some((s) => OTP_KYC_SIGNALS.has(s)) ||
    f.category === 'fake_kyc' ||
    f.category === 'otp_theft' ||
    OTP_KYC_WORDS.test(f.text)
  );
}

export interface SenderReading {
  header: SenderHeader | null;
  /** the sender's own number, when given or read from a "From:" line */
  number: IndianNumber | null;
  /** numbers in the message text, including the sender's */
  numbers: IndianNumber[];
}

/** The sender (header or number) and every number in the message. */
export function readSender(f: Pick<CallerFacts, 'text' | 'sender' | 'phones'>): SenderReading {
  const given = f.sender?.trim() ?? '';
  const header = given ? parseHeader(given) : headerIn(f.text);
  let number = given && !header ? classifyNumber(given) : null;
  if (!given && !header) {
    const from = /^(?:from|sender|call(?:er)? from)\s*[:-]\s*([+\d][\d\s().-]{6,18}\d)/im.exec(
      f.text,
    );
    if (from) number = classifyNumber(from[1]!);
  }
  const seen = new Set<string>();
  const numbers: IndianNumber[] = [];
  for (const n of [
    ...(number ? [number] : []),
    ...numbersIn(f.text),
    ...f.phones.map((p) => classifyNumber(p.raw)),
  ]) {
    if (n && !seen.has(n.national)) {
      seen.add(n.national);
      numbers.push(n);
    }
  }
  return { header, number, numbers };
}

/** Caller and SMS sender findings (ids `india.*`). */
export function callerFindings(f: CallerFacts, evidenceIds: string[] = []): Finding[] {
  const out: Finding[] = [];
  const add = (id: string, level: Finding['level'], title: string, detail: string) =>
    out.push({ id: `india.${id}`, level, title, detail, evidenceIds });
  const { header, number, numbers } = readSender(f);
  const who = claimedAuthority(f);

  const mobiles = number
    ? number.kind === 'mobile'
      ? [number]
      : []
    : numbers.filter((n) => n.kind === 'mobile');
  if (who && mobiles.length) {
    add(
      'bank_from_mobile',
      'warning',
      'Claims to be a bank or authority, but uses an ordinary mobile number',
      `It claims to be ${who}, but ${number ? 'comes from' : 'gives'} the mobile number ${mobiles[0]!.raw}. Banks, insurers and government services are to call from 1600-series numbers. Call back only on the number printed on your card or the official website.`,
    );
  }

  const foreign = number
    ? number.kind === 'foreign'
      ? [number]
      : []
    : numbers.filter((n) => n.kind === 'foreign');
  if (who && foreign.length) {
    add(
      'foreign_number',
      'warning',
      'An Indian bank or authority would not use a foreign number',
      `It claims to be ${who}, but the number ${foreign[0]!.raw} has a foreign country code. Indian banks, police and government offices do not call or message from abroad.`,
    );
  }

  const telemarketing = numbers.filter((n) => n.kind === 'telemarketing');
  if (telemarketing.length && asksOtpOrKyc(f)) {
    add(
      'telemarketing_otp',
      'warning',
      'A telemarketing number asks for an OTP, PIN or KYC',
      `${telemarketing[0]!.raw} is a 140-series number, which is for telemarketing. Service calls from banks do not come from 140 numbers, and no one should ask for your OTP or PIN.`,
    );
  }

  const service = numbers.filter((n) => n.kind === 'service');
  if (service.length) {
    add(
      'service_number',
      'info',
      'A registered service-call number (1600 series)',
      `${service[0]!.raw} is in the 1600 series, which is reserved for regulated service and transactional calls. That is a good sign, not proof: still never share an OTP or PIN on a call.`,
    );
  }

  if (header?.category === 'promotional' && asksSensitive(f)) {
    add(
      'promo_header_sensitive',
      'warning',
      'A promotional SMS asks about your account, OTP, KYC or a payment',
      `The sender ${header.raw} ends in -P, so it is registered for promotional messages. Banks send account, OTP and payment messages with -S or -T headers.`,
    );
  }

  if (header) {
    const named = headerBrands(header);
    const claimed = f.brands.filter((b) => b.kind !== 'govt');
    const namedNames = new Set(named.map((b) => b.name.toLowerCase()));
    if (
      named.length &&
      claimed.length &&
      !claimed.some((b) => namedNames.has(b.brand.toLowerCase()))
    ) {
      add(
        'header_brand_mismatch',
        'notice',
        'The sender header names a different brand',
        `The header ${header.raw} looks like ${named[0]!.name}, but the message claims to be ${claimed[0]!.brand}.`,
      );
    }
  } else if (number?.kind === 'mobile' && f.channel === 'sms' && who === null && asksSensitive(f)) {
    // an SMS about payments or blocking from a personal number, with no claim to check against
    add(
      'bank_from_mobile',
      'warning',
      'An account or payment SMS from an ordinary mobile number',
      `Banks send SMS from registered headers such as XX-BANKNM-S, not from a 10-digit number like ${number.raw}.`,
    );
  }

  return out;
}

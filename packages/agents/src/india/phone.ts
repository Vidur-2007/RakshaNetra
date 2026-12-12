/**
 * What kind of Indian number a caller or sender uses. These are warning signs, not proof: a
 * 1600-series number can still be misused, and a real employee can call from a mobile.
 */

export type NumberKind =
  /** 1600 or 1601 series: reserved for regulated service and transactional calls (TRAI) */
  | 'service'
  /** 140 series: telemarketing */
  | 'telemarketing'
  /** an ordinary 10-digit Indian mobile number */
  | 'mobile'
  /** 1800 or 1860 numbers */
  | 'toll_free'
  /** a country code other than +91 */
  | 'foreign'
  /** a landline or anything else */
  | 'other';

export interface IndianNumber {
  raw: string;
  /** digits as dialled, without +91 or the leading 0 */
  national: string;
  kind: NumberKind;
  /** country calling code for foreign numbers, e.g. "971" */
  countryCode?: string;
}

/** Country calling codes, longest first is not needed: we only keep the first 1–3 digits shown. */
function countryCodeOf(digits: string): string {
  // Common codes in scam calls to India; anything else falls back to the first 1–3 digits.
  for (const cc of ['971', '880', '977', '855', '856', '852', '234', '92', '94', '95', '44', '1'])
    if (digits.startsWith(cc)) return cc;
  return digits.slice(0, 2);
}

/** Reads one phone number; null when it does not look like one. */
export function classifyNumber(raw: string): IndianNumber | null {
  const trimmed = raw.trim();
  const plus = /^\+/.test(trimmed) || /^00/.test(trimmed.replace(/[\s().-]/g, ''));
  let digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (plus) {
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (!digits.startsWith('91')) {
      return {
        raw: trimmed,
        national: digits,
        kind: 'foreign',
        countryCode: countryCodeOf(digits),
      };
    }
    digits = digits.slice(2);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return { raw: trimmed, national: digits, kind: kindOf(digits) };
}

function kindOf(d: string): NumberKind {
  if (/^160[01]\d{6}$/.test(d)) return 'service';
  if (/^140\d{7}$/.test(d)) return 'telemarketing';
  if (/^[6-9]\d{9}$/.test(d)) return 'mobile';
  if (/^18(00|60)\d{6,7}$/.test(d)) return 'toll_free';
  return 'other';
}

/** Phone-like runs in free text: +91 98765 43210, 1600-123-456, 140 1234 567, +971 50 123 4567. */
const PHONE_RUN = /(?<![\w@.])(?:\+|00)?\d[\d\s().-]{5,18}\d(?![\w@])/g;

export function numbersIn(text: string): IndianNumber[] {
  const seen = new Set<string>();
  const out: IndianNumber[] = [];
  for (const m of text.matchAll(PHONE_RUN)) {
    // amounts and dates are not phone numbers
    if (/[.,]\d{2}$/.test(m[0]) && !/^\+/.test(m[0])) continue;
    if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(m[0].trim())) continue;
    const n = classifyNumber(m[0]);
    if (!n || seen.has(n.national)) continue;
    // a long run of digits that is not a known series is more likely a reference number
    if (n.kind === 'other' && n.national.length > 11) continue;
    seen.add(n.national);
    out.push(n);
  }
  return out;
}

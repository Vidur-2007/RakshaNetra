/** Rupee amounts on a receipt, in figures and in English words. Texts are normalised (ASCII digits). */
import type { Box } from '@akshi/media';
import { joinBoxes, type Line } from './lines';

export interface Amount {
  value: number;
  box: Box | null;
  /** false for a large bare number: OCR often loses the ₹ sign or reads it as another character */
  signRead: boolean;
}

const NUMBER = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?`;
const WITH_SIGN = new RegExp(
  String.raw`(?:₹|\brs\b\.?|\binr\b|रु\.?|రూ\.?|৳)\s*(${NUMBER})(?![\d,])` +
    String.raw`|(?<![\d.,])(${NUMBER})\s*(?:/-|\brupees\b|रुपये|రూపాయలు|টাকা)`,
  'gi',
);
/** a number by itself, perhaps after what OCR made of the ₹ sign */
const ALONE = new RegExp(String.raw`^[^\p{L}\d\s₹+]{0,2}\s?(${NUMBER})$`, 'u');

/** Amounts next to these words are not the payment itself. */
const OTHER_AMOUNT =
  /\b(?:balance|cashback|rewards?|won|fees?|charges?|gst|tax|discount|offers?|coupon|saved|limit|off)\b/i;

const toValue = (digits: string) => Number(digits.replace(/,/g, ''));

export function median(xs: readonly number[]): number {
  return [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
}

export function amountsIn(lines: readonly Line[]): Amount[] {
  const usual = median(lines.flatMap((l) => l.words.flatMap((w) => (w.box ? [w.box.h] : []))));
  return lines.flatMap(({ text, words }, i): Amount[] => {
    // "Convenience fee" above a lone "₹2" belongs to it
    const alone = !/\p{L}{3}/u.test(text);
    if (OTHER_AMOUNT.test(alone ? `${lines[i - 1]?.text ?? ''} ${text}` : text)) return [];
    const box = joinBoxes(words.flatMap((w) => (w.box && /[\d₹]/.test(w.text) ? [w.box] : [])));
    const signed = [...text.matchAll(WITH_SIGN)].map((m) => toValue(m[1] ?? m[2] ?? ''));
    if (signed.length)
      return signed.filter((v) => v > 0).map((value) => ({ value, box, signRead: true }));
    const digits = ALONE.exec(text)?.[1];
    if (!digits || !box || box.h < usual * 1.4) return [];
    // a longer number is a reference, not an amount
    return toValue(digits) > 0 && digits.replace(/\D/g, '').length <= 8
      ? [{ value: toValue(digits), box, signRead: false }]
      : [];
  });
}

/** The largest one, or the first when nothing tells them apart. */
export function mainAmount(amounts: readonly Amount[]): Amount | null {
  return amounts.reduce<Amount | null>(
    (best, a) => (best === null || (a.box?.h ?? 0) > (best.box?.h ?? 0) * 1.1 ? a : best),
    null,
  );
}

// ───────────────────────────── in words ─────────────────────────────

const SMALL = [
  ...['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
  ...['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen'],
  'nineteen',
];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = new Map([
  ['thousand', 1e3],
  ['lakh', 1e5],
  ['lac', 1e5],
  ['crore', 1e7],
]);

/** "Rupees five hundred only", "one lakh twenty thousand rupees and fifty paise". */
export function amountInWords(text: string): number | null {
  if (!/\brupees?\b/i.test(text)) return null;
  let total = 0;
  let part = 0;
  let paise = 0;
  let found = false;
  for (const word of text.toLowerCase().split(/[^a-z]+/)) {
    const small = SMALL.indexOf(word);
    const ten = TENS.indexOf(word);
    const scale = SCALES.get(word.replace(/s$/, ''));
    if (small >= 0) part += small;
    else if (ten >= 0) part += (ten + 2) * 10;
    else if (word === 'hundred') part = (part || 1) * 100;
    else if (scale) {
      total += (part || 1) * scale;
      part = 0;
    } else {
      // "five hundred rupees and fifty paise": what follows the rupees is paise
      if (/^rupees?$/.test(word)) {
        total += part;
        part = 0;
      } else if (/^pais[ea]$/.test(word)) {
        paise = part;
        part = 0;
      }
      continue;
    }
    found = true;
  }
  return found ? total + part + paise / 100 : null;
}

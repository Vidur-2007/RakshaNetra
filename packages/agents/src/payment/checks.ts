/**
 * The eight checks on a payment screenshot (docs/SPEC_A_AGENTS.md §7.3). Pure functions. A check
 * fails only on something the picture shows; what could not be read is "unknown".
 */
import {
  PAYMENT_CHECK_IDS,
  type MediaSignal,
  type OcrResult,
  type PaymentCheckId,
  type PaymentScreenshotReport,
} from '@akshi/contracts';
import { WEAK_OCR_CONFIDENCE } from '@akshi/engine';
import type { Box } from '@akshi/media';
import { parseReceipt, toFields, type Receipt } from './receipt';

export interface ReceiptFile {
  ocr: OcrResult;
  now: Date;
  /** when the file was last changed; null when unknown */
  lastModified: number | null;
  /** error-level hotspots in the pixels of the OCR result; [] when none or not looked for */
  hotspots: readonly Box[];
  /** from quickImageSignals; [] when none or not looked for */
  signals: readonly Pick<MediaSignal, 'id'>[];
}

export type ReceiptCheck = Pick<
  PaymentScreenshotReport,
  'ocrText' | 'fields' | 'checks' | 'outcome'
>;
type Answer = Pick<PaymentScreenshotReport['checks'][number], 'result' | 'note'>;

const pass = (note: string): Answer => ({ result: 'pass', note });
const fail = (note: string): Answer => ({ result: 'fail', note });
const unknown = (note: string): Answer => ({ result: 'unknown', note });

export const MIN_TEXT = 20;
const CLOCK_TOLERANCE_MS = 5 * 60_000;
const UPI_START_MS = Date.UTC(2016, 0, 1);

const rupees = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** In a picture that is hard to read, one wrong digit must not become an accusation. */
const failIfClear = (f: ReceiptFile, note: string) =>
  f.ocr.confidence >= WEAK_OCR_CONFIDENCE
    ? fail(note)
    : unknown(`${note} The picture is hard to read, so compare it yourself.`);

function utrFormat(r: Receipt, f: ReceiptFile): Answer {
  if (r.utr === null) return unknown('No UPI reference number was found.');
  return r.utr.length === 12
    ? pass('The reference has 12 digits, like every UPI reference.')
    : failIfClear(f, `The reference has ${r.utr.length} digits. UPI references have 12.`);
}

function amountConsistent(r: Receipt, f: ReceiptFile): Answer {
  const figures = [...new Set(r.amounts.map((a) => a.value))];
  const [first] = figures;
  if (first === undefined) return unknown('No amount was found.');
  if (figures.length > 1)
    return failIfClear(f, `Different amounts are shown: ${figures.map(rupees).join(', ')}.`);
  if (r.inWords !== null && r.inWords !== first)
    return failIfClear(
      f,
      `The figure says ${rupees(first)} but the words say ${rupees(r.inWords)}.`,
    );
  return pass(
    r.amounts.length > 1 || r.inWords !== null
      ? `Every amount shown is ${rupees(first)}.`
      : 'Only one amount is shown, and nothing contradicts it.',
  );
}

function timePlausible(r: Receipt, f: ReceiptFile): Answer {
  if (!r.when) return unknown('No date was found.');
  if (r.when.ms > f.now.getTime() + CLOCK_TOLERANCE_MS)
    return fail('The payment time is in the future.');
  if (r.when.ms < UPI_START_MS) return fail('The date is from before UPI started in 2016.');
  if (f.lastModified !== null && f.lastModified + CLOCK_TOLERANCE_MS < r.when.ms)
    return fail('The picture was saved before the payment time it shows.');
  return pass('The payment time is in the past.');
}

function statusText(r: Receipt): Answer {
  if (r.failed || r.pending) return fail('This screenshot does not show a completed payment.');
  return r.succeeded
    ? pass('The screenshot says the payment was completed.')
    : unknown('The screenshot does not say if the payment was completed.');
}

function appLayoutText(r: Receipt): Answer {
  if (r.apps.length > 1) return fail(`It names more than one payment app: ${r.apps.join(', ')}.`);
  return r.apps.length === 1
    ? pass('Only one payment app is named.')
    : unknown('No payment app is named.');
}

function payeePresent(r: Receipt): Answer {
  return r.payee || r.payeeUpi
    ? pass('It shows who was paid. Check that it is you.')
    : unknown('It does not clearly show who was paid.');
}

const overlap = (a: Box, b: Box) =>
  Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) &&
  Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);

function editedRegion(r: Receipt, f: ReceiptFile): Answer {
  const amount = r.main?.box;
  if (!amount || !f.hotspots.length)
    return unknown('The picture could not be checked for edited areas.');
  return f.hotspots.some((h) => overlap(h, amount))
    ? fail('The area around the amount looks different from the rest. This is a signal, not proof.')
    : pass('The area around the amount looks like the rest of the picture.');
}

function metadata(_r: Receipt, f: ReceiptFile): Answer {
  const has = (id: MediaSignal['id']) => f.signals.some((s) => s.id === id);
  if (has('EDITING_SOFTWARE_TAG')) return fail('The file says editing software saved it.');
  return !f.signals.length || has('METADATA_STRIPPED')
    ? unknown('The file carries no editing information.')
    : pass('The file does not name any editing software.');
}

const CHECKS: Record<PaymentCheckId, (r: Receipt, f: ReceiptFile) => Answer> = {
  UTR_FORMAT: utrFormat,
  AMOUNT_CONSISTENT: amountConsistent,
  TIME_PLAUSIBLE: timePlausible,
  STATUS_TEXT: statusText,
  APP_LAYOUT_TEXT: appLayoutText,
  PAYEE_PRESENT: payeePresent,
  EDITED_REGION: editedRegion,
  METADATA: metadata,
};

export function checkReceipt(f: ReceiptFile): ReceiptCheck {
  const receipt = parseReceipt(f.ocr);
  const fields = toFields(receipt);
  const ocrText = receipt.lines.map((l) => l.text).join('\n');
  // without an amount, a reference or a status this is no receipt we could read, and "no problems
  // found" would say too much
  const readable =
    ocrText.length >= MIN_TEXT &&
    (fields.amount !== null || fields.utr !== null || fields.status !== null);
  if (!readable) return { ocrText, fields, checks: [], outcome: 'unreadable' };
  const checks = PAYMENT_CHECK_IDS.map((id) => ({ id, ...CHECKS[id](receipt, f) }));
  return {
    ocrText,
    fields,
    checks,
    outcome: checks.some((c) => c.result === 'fail') ? 'issues_found' : 'no_issues_found',
  };
}

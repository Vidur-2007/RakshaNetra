import { PaymentScreenshotReportSchema, type OcrResult } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/payment-edited.json';
import { describe, expect, it } from 'vitest';
import {
  amountAreas,
  checkReceipt,
  digitsAfterRupee,
  parseReceipt,
  withAmount,
  type Grey,
  type ReceiptFile,
} from '../src/payment';

// Every name, reference and UPI ID here is made up.

/** Text with line breaks and no boxes. */
const plain = (text: string, confidence = 90): OcrResult => ({
  text,
  confidence,
  langs: ['en'],
  width: 780,
  height: 1520,
  boxes: [],
});

/** The same text as the app's OCR gives it: one line, and a box for every word. */
function boxed(text: string, tall: string[] = []): OcrResult {
  const boxes: OcrResult['boxes'] = [];
  let start = 0;
  text.split('\n').forEach((line, row) => {
    let x = 40;
    for (const word of line.split(' ')) {
      const h = tall.includes(word) ? 60 : 24;
      const w = word.length * 14;
      boxes.push({ text: word, x, y: 40 + row * 80, w, h, start, end: start + word.length });
      start += word.length + 1;
      x += w + 10;
    }
  });
  return { ...plain(boxes.map((b) => b.text).join(' ')), boxes };
}

const RECEIPT = `SamplePay
Payment successful
₹1,25,000
Paid to
Asha General Store
asha.store@samplepay
From
Ravi Sample
10 Dec 2026, 09:41 pm
UTR 000012345678`;

const NOW = new Date('2026-12-11T09:00:00+05:30');
const check = (ocr: OcrResult | string, rest: Partial<ReceiptFile> = {}) =>
  checkReceipt({
    ocr: typeof ocr === 'string' ? plain(ocr) : ocr,
    now: NOW,
    lastModified: null,
    hotspots: [],
    signals: [],
    ...rest,
  });
type Result = ReturnType<typeof check>;
const of = (r: Result, id: Result['checks'][number]['id']) => r.checks.find((c) => c.id === id);
const result = (r: Result, id: Result['checks'][number]['id']) => of(r, id)?.result;
const swap = (from: string, to: string) => {
  expect(RECEIPT).toContain(from);
  return RECEIPT.replace(from, to);
};
const amountOf = (text: string) => check(swap('₹1,25,000', text)).fields.amount;
const whenOf = (text: string) => check(swap('10 Dec 2026, 09:41 pm', text)).fields.datetime;

describe('receipt fields', () => {
  const fields = {
    amount: 125000,
    utr: '000012345678',
    datetime: '2026-12-10T21:41:00+05:30',
    payee: 'Asha General Store',
    payer: 'Ravi Sample',
    status: 'success',
    appGuess: 'SamplePay',
  };

  it('reads them from text with line breaks and from word boxes', () => {
    expect(check(RECEIPT).fields).toEqual(fields);
    expect(check(boxed(RECEIPT, ['₹1,25,000'])).fields).toEqual(fields);
  });

  it('reads Indian grouping, paise and the ways to write rupees', () => {
    expect(amountOf('₹12,34,567.50')).toBe(1234567.5);
    expect(amountOf('Rs. 500')).toBe(500);
    expect(amountOf('INR 2,400.00')).toBe(2400);
    expect(amountOf('500/-')).toBe(500);
  });

  it('takes the tallest amount, and not fees or balances', () => {
    const r = check(
      boxed(`${swap('₹1,25,000', '₹500\nPlatform fee ₹2')}\nBalance ₹9,000\nGet ₹50 cashback`, [
        '₹500',
      ]),
    );
    expect(r.fields.amount).toBe(500);
    expect(result(r, 'AMOUNT_CONSISTENT')).toBe('pass');
  });

  it('reads Hindi, Telugu and Bengali digits', () => {
    const hindi = check(
      'पेमेंट सफल\n₹१,२५०\nप्राप्तकर्ता\nआशा स्टोर\n१० दिसंबर २०२६, ०९:४१ pm\nUTR ००००१२३४५६७८',
    );
    expect(hindi.fields).toMatchObject({
      amount: 1250,
      utr: '000012345678',
      datetime: '2026-12-10T21:41:00+05:30',
      payee: 'आशा स्टोर',
      status: 'success',
    });
    expect(hindi.outcome).toBe('no_issues_found');
    expect(amountOf('₹౧,౨౫౦')).toBe(1250);
    expect(amountOf('₹১,২৫০')).toBe(1250);
  });

  it('reads the common date formats as Indian time, day first', () => {
    const at = '2026-12-10T21:41:00+05:30';
    for (const text of [
      '10/12/2026 21:41',
      '10-12-2026, 9:41 PM',
      'Dec 10, 2026 09:41 pm',
      '2026-12-10 21:41',
      '09:41 pm on 10 December 2026',
    ])
      expect(whenOf(text), text).toBe(at);
    expect(whenOf('10 Dec 2026')).toBe('2026-12-10');
    expect(whenOf('31 Feb 2026, 09:41 pm')).toBeNull();
  });

  it('reads a reference in groups and below its label, but not a phone number', () => {
    const utr = (text: string) => check(swap('UTR 000012345678', text)).fields.utr;
    expect(utr('UPI Ref No: 0000 1234 5678')).toBe('000012345678');
    expect(utr('UPI transaction ID\n000012345678')).toBe('000012345678');
    expect(utr('UTR\n9000000000')).toBeNull();
    // an app's own id, and a bank's, are not UPI references
    expect(utr('Transaction ID T2612102141000012345678')).toBeNull();
    expect(utr('UTR ABCDN26345000001')).toBeNull();
  });
});

describe('checks', () => {
  it('UTR_FORMAT: 12 digits pass, 11 fail, none is unknown', () => {
    expect(result(check(RECEIPT), 'UTR_FORMAT')).toBe('pass');
    const short = check(swap('000012345678', '00001234567'));
    expect(of(short, 'UTR_FORMAT')).toMatchObject({
      result: 'fail',
      note: 'The reference has 11 digits. UPI references have 12.',
    });
    expect(result(check(swap('UTR 000012345678', '')), 'UTR_FORMAT')).toBe('unknown');
  });

  it('AMOUNT_CONSISTENT: figures and words have to agree', () => {
    const words = (w: string) =>
      result(check(swap('₹1,25,000', `₹1,25,000\n${w}`)), 'AMOUNT_CONSISTENT');
    expect(words('One lakh twenty five thousand rupees only')).toBe('pass');
    expect(words('Rupees twelve thousand five hundred only')).toBe('fail');
    expect(words('Amount ₹12,500')).toBe('fail');
    expect(result(check(swap('₹1,25,000', '')), 'AMOUNT_CONSISTENT')).toBe('unknown');
  });

  it('TIME_PLAUSIBLE: not in the future, not before UPI, not after the file was saved', () => {
    const time = (text: string, rest?: Partial<ReceiptFile>) =>
      result(check(swap('10 Dec 2026, 09:41 pm', text), rest), 'TIME_PLAUSIBLE');
    expect(time('10 Dec 2026, 09:41 pm')).toBe('pass');
    expect(time('11 Dec 2026, 09:04 am')).toBe('pass'); // clocks differ by a few minutes
    expect(time('11 Dec 2026, 09:06 am')).toBe('fail');
    expect(time('10 Dec 2015, 09:41 pm')).toBe('fail');
    expect(time('')).toBe('unknown');
    const saved = (iso: string) => ({ lastModified: Date.parse(iso) });
    expect(time('10 Dec 2026, 09:41 pm', saved('2026-12-10T21:42:00+05:30'))).toBe('pass');
    expect(time('10 Dec 2026, 09:41 pm', saved('2026-12-10T20:00:00+05:30'))).toBe('fail');
  });

  it('STATUS_TEXT: pending or failed wins over a large "Paid"', () => {
    const status = (text: string) => check(swap('Payment successful', text));
    expect(result(status('Payment successful'), 'STATUS_TEXT')).toBe('pass');
    const pending = status('Paid\nStatus: Pending with the bank');
    expect(pending.fields.status).toBe('pending');
    expect(of(pending, 'STATUS_TEXT')).toMatchObject({
      result: 'fail',
      note: 'This screenshot does not show a completed payment.',
    });
    expect(status('Payment unsuccessful').fields.status).toBe('failed');
    expect(result(status('पेमेंट असफल'), 'STATUS_TEXT')).toBe('fail');
    expect(result(status('Receipt'), 'STATUS_TEXT')).toBe('unknown');
  });

  it("APP_LAYOUT_TEXT: two apps fail, but not the name of the payee's app", () => {
    expect(result(check(RECEIPT), 'APP_LAYOUT_TEXT')).toBe('pass');
    expect(result(check(`${RECEIPT}\nPowered by Paytm`), 'APP_LAYOUT_TEXT')).toBe('fail');
    const other = swap('asha.store@samplepay', 'PhonePe • asha.store@ybl');
    expect(result(check(other), 'APP_LAYOUT_TEXT')).toBe('pass');
    expect(result(check(swap('SamplePay\n', '')), 'APP_LAYOUT_TEXT')).toBe('unknown');
  });

  it('PAYEE_PRESENT: a name or a UPI ID', () => {
    expect(result(check(RECEIPT), 'PAYEE_PRESENT')).toBe('pass');
    expect(result(check(swap('Asha General Store\n', '')), 'PAYEE_PRESENT')).toBe('pass');
    const nobody = swap('Paid to\nAsha General Store\nasha.store@samplepay\n', '');
    expect(result(check(nobody), 'PAYEE_PRESENT')).toBe('unknown');
  });

  it('EDITED_REGION: only an area that touches the amount fails', () => {
    const ocr = boxed(RECEIPT, ['₹1,25,000']);
    const region = (...hotspots: ReceiptFile['hotspots']) =>
      result(check(ocr, { hotspots }), 'EDITED_REGION');
    const amount = ocr.boxes.find((b) => b.text.startsWith('₹'))!;
    expect(region()).toBe('unknown');
    expect(region({ x: amount.x + 10, y: amount.y + 10, w: 30, h: 30 })).toBe('fail');
    expect(region({ x: amount.x, y: 900, w: 30, h: 30 })).toBe('pass');
    // touching edges is not overlapping
    expect(region({ x: amount.x + amount.w, y: amount.y, w: 30, h: 30 })).toBe('pass');
    // no boxes, no place to compare
    expect(result(check(RECEIPT, { hotspots: [amount] }), 'EDITED_REGION')).toBe('unknown');
  });

  it('METADATA: only a named editor fails', () => {
    const file = (...ids: ReceiptFile['signals'][number]['id'][]) =>
      result(check(RECEIPT, { signals: ids.map((id) => ({ id })) }), 'METADATA');
    expect(file()).toBe('unknown');
    expect(file('METADATA_STRIPPED')).toBe('unknown');
    expect(file('EDITING_SOFTWARE_TAG')).toBe('fail');
    expect(file('SCREENSHOT_LIKELY')).toBe('pass');
  });
});

describe('outcome', () => {
  it('is "no issues" without a failure, and "issues" with one', () => {
    const good = check(RECEIPT);
    expect(good.checks).toHaveLength(8);
    expect(good.outcome).toBe('no_issues_found'); // two checks are unknown
    expect(check(swap('successful', 'failed')).outcome).toBe('issues_found');
  });

  it('is "unreadable" for almost no text, or text that is no receipt', () => {
    const nothing = { outcome: 'unreadable', checks: [] };
    expect(check('')).toMatchObject(nothing);
    expect(check('₹500 Paid')).toMatchObject(nothing);
    expect(check('Good morning! Have a lovely day, see you at the temple.')).toMatchObject(nothing);
  });

  it('never accuses on digits from a picture that is hard to read', () => {
    const weak = check(
      plain(
        swap('000012345678', '00001234567').replace('₹1,25,000', '₹1,25,000\nAmount ₹12,500'),
        40,
      ),
    );
    expect(result(weak, 'UTR_FORMAT')).toBe('unknown');
    expect(result(weak, 'AMOUNT_CONSISTENT')).toBe('unknown');
    expect(weak.outcome).toBe('no_issues_found');
  });

  it('finds what the contract fixture says', () => {
    const { ocrText, fields, outcome, checks } = PaymentScreenshotReportSchema.parse(fixture);
    const r = check(ocrText);
    expect(r.fields).toEqual(fields);
    expect(r.outcome).toBe(outcome);
    // the fixture also has a hotspot; text alone shows the rest
    for (const c of checks.filter(({ id }) => id !== 'EDITED_REGION'))
      expect(result(r, c.id), c.id).toBe(c.result);
  });
});

// ───────────────────────────── the ₹ sign ─────────────────────────────

/** Pixel art, each cell 6 × 6 pixels, black on white. */
function draw(rows: string[], inverted = false): Grey {
  const cell = 6;
  const [w, h] = [rows[0]!.length * cell, rows.length * cell];
  const ink = (x: number, y: number) =>
    rows[Math.floor(y / cell)]?.[Math.floor(x / cell)] === '#' ? 0 : 255;
  return {
    width: w,
    height: h,
    data: Array.from({ length: w * h }, (_, i) => {
      const v = ink(i % w, Math.floor(i / w));
      return inverted ? 255 - v : v;
    }),
  };
}
const side = (a: string[], b: string[]) => a.map((row, i) => `..${row}..${b[i]}..`);
const EMPTY = '.'.repeat(18);
const art = (a: string[], b: string[]) => [EMPTY, ...side(a, b), EMPTY];
const RUPEE = [
  '######',
  '...#..',
  '######',
  '...#..',
  '####..',
  '.##...',
  '..##..',
  '...##.',
  '....#.',
  '....##',
];
const TWO = [
  '.####.',
  '##..##',
  '....##',
  '...##.',
  '...##.',
  '..##..',
  '.##...',
  '.##...',
  '##....',
  '######',
];
const SEVEN = [
  '######',
  '....##',
  '....#.',
  '...##.',
  '...#..',
  '..##..',
  '..#...',
  '.##...',
  '.#....',
  '.#....',
];
const all = (g: Grey) => ({ x: 0, y: 0, w: g.width, h: g.height });

describe('the ₹ sign, which the OCR does not know', () => {
  it('is found by its shape, on light and on dark screens', () => {
    for (const inverted of [false, true]) {
      const g = draw(art(RUPEE, TWO), inverted);
      const digits = digitsAfterRupee(g, all(g));
      expect(digits).not.toBeNull();
      expect(digits!.x).toBe(8 * 6); // right after the sign
      expect(digits!.x + digits!.w).toBe(16 * 6); // to the end of the last digit
    }
  });

  it('is not seen in digits', () => {
    for (const first of [TWO, SEVEN]) {
      const g = draw(art(first, TWO));
      expect(digitsAfterRupee(g, all(g))).toBeNull();
    }
  });

  it('puts the amount back in its place, and only an amount', () => {
    // "₹1,250" as the OCR reads it
    const ocr = boxed(swap('₹1,25,000', '21,250'), ['21,250']);
    const read = parseReceipt(ocr);
    expect(read.main).toMatchObject({ value: 21250, signRead: false });
    const g: Grey = { width: 780, height: 1520, data: new Uint8Array(780 * 1520).fill(255) };
    const [area] = amountAreas(g, ocr, read);
    const fixed = withAmount(ocr, area!, '1,250');
    expect(check(fixed).fields.amount).toBe(1250);
    expect(check(fixed).fields.payee).toBe('Asha General Store');
    for (const b of fixed.boxes) expect(fixed.text.slice(b.start, b.end)).toBe(b.text);
    for (const text of ['', 'abc', '12 34 x 5', '123456789012'])
      expect(withAmount(ocr, area!, text)).toBe(ocr);
  });

  it('leaves an amount alone when its sign was read', () => {
    const ocr = boxed(RECEIPT);
    expect(amountAreas(draw(art(RUPEE, TWO)), ocr, parseReceipt(ocr))).toEqual([]);
  });
});

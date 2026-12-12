/**
 * checkPayment in the browser (docs/SPEC_A_AGENTS.md §7): reads the picture on this device and
 * hands the result to the pure checks in @akshi/agents. Nothing is sent anywhere.
 */
import {
  amountAreas,
  checkReceipt,
  digitsAfterRupee,
  fieldsRead,
  parseReceipt,
  withAmount,
  type Grey,
} from '@akshi/agents';
import {
  sha256Hex,
  type Lang,
  type OcrResult,
  type PaymentScreenshotReport,
} from '@akshi/contracts';
import type { Box } from '@akshi/media';
import { loadEngine } from '@/lib/engineLoader';

export type ReadText = (
  image: Blob,
  langs: Lang[],
  onProgress?: (p: number) => void,
) => Promise<OcrResult>;

export interface PaymentOptions {
  signal?: AbortSignal;
  /** 0 to 1 */
  onProgress?: (p: number) => void;
  /** the kit's OCR, or a copy of it that remembers what it has read */
  readText?: ReadText;
}

const kitOcr: ReadText = async (...args) => (await loadEngine()).ocrImage(...args);

/** The main read takes most of the time; the amount and a second language come after it. */
const MAIN_READ = 0.85;
/** amount, reference, date, payee and status */
const ALL_FIELDS = 5;
/** Larger digits are misread: "500" at twice this height comes back as "900". */
const DIGITS_HEIGHT = 40;
/** A second read that is less sure than this is left out: no amount is better than a wrong one. */
const SURE = 80;

type Canvas = HTMLCanvasElement | OffscreenCanvas;

function canvasOf(width: number, height: number) {
  const canvas: Canvas =
    typeof OffscreenCanvas === 'undefined'
      ? Object.assign(document.createElement('canvas'), { width, height })
      : new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('no canvas');
  return { canvas, ctx };
}

const toBlob = (canvas: Canvas): Promise<Blob> =>
  'convertToBlob' in canvas
    ? canvas.convertToBlob({ type: 'image/png' })
    : new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'),
      );

/** Only the digits, at the size the OCR reads best, with an even margin in the colour next to them. */
async function cutOut(image: ImageBitmap, ocr: OcrResult, digits: Box): Promise<Blob> {
  const size = DIGITS_HEIGHT / digits.h;
  const [w, h] = [Math.round(digits.w * size), DIGITS_HEIGHT];
  const margin = h / 2;
  const { canvas, ctx } = canvasOf(w + margin * 2, h + margin * 2);
  ctx.imageSmoothingQuality = 'high';
  const k = image.width / ocr.width;
  // one pixel after the last digit, stretched over everything, is the background
  const [bx, by] = [(digits.x + digits.w) * k, (digits.y + digits.h / 2) * k];
  ctx.drawImage(image, bx, by, 1, 1, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    image,
    digits.x * k,
    digits.y * k,
    digits.w * k,
    digits.h * k,
    margin,
    margin,
    w,
    h,
  );
  return toBlob(canvas);
}

/** Reads the amount again without its ₹ sign, which the OCR does not know (see rupee.ts). */
async function fixAmount(image: ImageBitmap, ocr: OcrResult, read: ReadText): Promise<OcrResult> {
  const receipt = parseReceipt(ocr);
  if (receipt.main?.signRead) return ocr;
  const { ctx } = canvasOf(ocr.width, ocr.height);
  ctx.drawImage(image, 0, 0, ocr.width, ocr.height);
  const { data } = ctx.getImageData(0, 0, ocr.width, ocr.height);
  const grey: Grey = {
    width: ocr.width,
    height: ocr.height,
    data: Uint8Array.from({ length: ocr.width * ocr.height }, (_, i) => {
      const at = i * 4;
      return (data[at]! * 299 + data[at + 1]! * 587 + data[at + 2]! * 114) / 1000;
    }),
  };
  for (const area of amountAreas(grey, ocr, receipt)) {
    const digits = digitsAfterRupee(grey, area);
    if (!digits) continue;
    const again = await read(await cutOut(image, ocr, digits), ['en']);
    if (again.confidence < SURE) continue;
    const fixed = withAmount(ocr, area, again.text);
    if (fixed !== ocr) return fixed;
  }
  return ocr;
}

/**
 * English first: receipts print references in Latin digits, and the Hindi model drops some of them.
 * The person's language follows only when English left something out, and wins only if it reads more.
 */
async function readReceipt(file: Blob, lang: Lang, opts: PaymentOptions): Promise<OcrResult> {
  const { signal, onProgress } = opts;
  const read = opts.readText ?? kitOcr;
  let ocr = await read(file, ['en'], (p) => onProgress?.(p * MAIN_READ));
  signal?.throwIfAborted();
  if (lang !== 'en' && fieldsRead(parseReceipt(ocr)) < ALL_FIELDS - 1) {
    const other = await read(file, [lang, 'en']).catch(() => null);
    signal?.throwIfAborted();
    if (other && fieldsRead(parseReceipt(other)) > fieldsRead(parseReceipt(ocr))) ocr = other;
  }
  return ocr;
}

async function evidenceOf(file: Blob): Promise<PaymentScreenshotReport['evidence']> {
  return {
    id: crypto.randomUUID(),
    kind: 'payment_screenshot',
    label: file instanceof File && file.name ? file.name : 'payment_screenshot',
    sha256: await sha256Hex(file),
    capturedAt: new Date().toISOString(),
    sizeBytes: file.size,
    ...(file.type ? { mime: file.type } : {}),
  };
}

/** Rejects when the file is not a picture this browser can open. */
export async function checkPayment(
  file: Blob,
  lang: Lang,
  opts: PaymentOptions = {},
): Promise<PaymentScreenshotReport> {
  const started = performance.now();
  const { signal } = opts;
  const abort = signal ? { signal } : {};
  const evidence = await evidenceOf(file);
  let ocr = await readReceipt(file, lang, opts);

  // a lost amount or a missing extra check leaves gaps in the report, never a wrong one
  const image = await createImageBitmap(file).catch(() => null);
  if (image) ocr = await fixAmount(image, ocr, opts.readText ?? kitOcr).catch(() => ocr);
  signal?.throwIfAborted();
  const media = await import('@akshi/media');
  const [boxes, signals] = await Promise.all([
    media.elaHotspots(file, abort).catch((): Box[] => []),
    media.quickImageSignals(file, abort).catch(() => []),
  ]);
  signal?.throwIfAborted();
  // the OCR ran on a picture of at most 1600 px; hotspots are in the original's pixels
  const k = image ? ocr.width / image.width : 1;
  image?.close();

  const result = checkReceipt({
    ocr,
    now: new Date(),
    lastModified: file instanceof File ? file.lastModified : null,
    hotspots: boxes.map(({ x, y, w, h }) => ({ x: x * k, y: y * k, w: w * k, h: h * k })),
    signals,
  });
  opts.onProgress?.(1);
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    evidence,
    ...result,
    latencyMs: Math.round(performance.now() - started),
  };
}

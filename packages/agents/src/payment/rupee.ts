/**
 * The app's OCR does not know the ₹ sign: it drops "₹500" and reads "₹1,250" as "21,250". So the
 * sign is found by its shape, and only the digits after it are read again. Pure functions on
 * pixels; the web toolbox draws the picture and runs the second OCR.
 */
import type { OcrResult } from '@akshi/contracts';
import type { Box } from '@akshi/media';
import { median } from './amounts';
import type { Receipt } from './receipt';

/** Grey values from 0 to 255, row by row. */
export interface Grey {
  width: number;
  height: number;
  data: ArrayLike<number>;
}

/** [start, end) */
type Run = [number, number];
const length = ([a, b]: Run) => b - a;

function runs(n: number, on: (i: number) => boolean): Run[] {
  const out: Run[] = [];
  for (let i = 0; i < n; i++) {
    if (!on(i)) continue;
    const last = out.at(-1);
    if (last?.[1] === i) last[1] = i + 1;
    else out.push([i, i + 1]);
  }
  return out;
}

function clamp(img: Grey, b: Box): Box {
  const x = Math.max(0, Math.floor(b.x));
  const y = Math.max(0, Math.floor(b.y));
  return {
    x,
    y,
    w: Math.max(0, Math.min(img.width, Math.ceil(b.x + b.w)) - x),
    h: Math.max(0, Math.min(img.height, Math.ceil(b.y + b.h)) - y),
  };
}

type Ink = (x: number, y: number) => boolean;

/** Where the pixels of `box` differ clearly from its most common grey; works on dark screens too. */
function inkIn(img: Grey, box: Box): Ink {
  const grey = (x: number, y: number) => img.data[(box.y + y) * img.width + box.x + x] ?? 0;
  const shades = new Array<number>(16).fill(0);
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) {
      const shade = grey(x, y) >> 4;
      shades[shade] = (shades[shade] ?? 0) + 1;
    }
  const background = shades.indexOf(Math.max(...shades)) * 16 + 8;
  return (x, y) => Math.abs(grey(x, y) - background) > 70;
}

/** Two bars in the upper half with a gap between them, and no bar at the foot (a 2 has one). */
function isRupee(ink: Ink, [left, right]: Run, [top, bottom]: Run): boolean {
  const w = right - left;
  const h = bottom - top;
  if (w < h * 0.35 || w > h * 1.1) return false;
  const widest = Array.from({ length: h }, (_, y) =>
    Math.max(0, ...runs(w, (x) => ink(left + x, top + y)).map(length)),
  );
  const bars = runs(h, (y) => (widest[y] ?? 0) >= w * 0.82);
  const [first, second] = bars;
  return (
    bars.length === 2 &&
    !!first &&
    !!second &&
    first[0] < h * 0.12 &&
    second[1] < h * 0.55 &&
    Math.max(...widest.slice(Math.floor(h * 0.88))) < w * 0.6
  );
}

/** The digits after a ₹ sign at the start of `area`; null when it does not start with one. */
export function digitsAfterRupee(img: Grey, area: Box): Box | null {
  const box = clamp(img, area);
  const ink = inkIn(img, box);
  const glyphs = runs(box.w, (x) => runs(box.h, (y) => ink(x, y)).some((r) => length(r) > 1));
  const [sign] = glyphs;
  const last = glyphs.at(-1);
  if (!sign || !last || glyphs.length < 2) return null;
  const rows = runs(box.h, (y) => runs(length(sign), (x) => ink(sign[0] + x, y)).length > 0);
  const top = rows[0]?.[0];
  const bottom = rows.at(-1)?.[1];
  if (top === undefined || bottom === undefined || !isRupee(ink, sign, [top, bottom])) return null;
  return { x: box.x + sign[1], y: box.y, w: last[1] - sign[1], h: box.h };
}

/**
 * Where the payment's amount may be: the number OCR found without a clear ₹ sign, or else the tall
 * lines of ink it left out. Empty when the sign was read.
 */
export function amountAreas(img: Grey, ocr: Pick<OcrResult, 'boxes'>, r: Receipt): Box[] {
  if (r.main?.signRead) return [];
  if (r.main?.box) {
    const { x, y, w, h } = r.main.box;
    return [{ x: x - h / 2, y: y - h / 4, w: w + h, h: h * 1.5 }];
  }
  if (!ocr.boxes.length) return [];
  const usual = median(ocr.boxes.map((b) => b.h));
  const left = Math.min(...ocr.boxes.map((b) => b.x)) - usual;
  const right = Math.max(...ocr.boxes.map((b) => b.x + b.w)) + usual;
  const unread = runs(
    img.height,
    (y) => !ocr.boxes.some((b) => y >= b.y - 2 && y <= b.y + b.h + 2),
  );
  return unread
    .filter((gap) => length(gap) >= usual * 1.4)
    .flatMap(([from, to]) => {
      const strip = clamp(img, { x: left, y: from, w: right - left, h: to - from });
      const ink = inkIn(img, strip);
      // the sides of a frame are ink in every row: leave out columns that run through the strip
      const frame = Array.from({ length: strip.w }, (_, x) =>
        runs(strip.h, (y) => ink(x, y)).some((r2) => length(r2) > strip.h * 0.6),
      );
      const isInk: Ink = (x, y) => !frame[x] && ink(x, y);
      // a divider is one long run, text is many short ones
      const textRows = runs(strip.h, (y) => {
        const found = runs(strip.w, (x) => isInk(x, y));
        return found.length > 0 && found.every((r2) => length(r2) < strip.w / 3);
      });
      return textRows
        .filter((rows) => length(rows) >= usual * 1.2 && length(rows) <= usual * 6)
        .flatMap(([top, bottom]): Box[] => {
          const columns = runs(
            strip.w,
            (x) => runs(bottom - top, (y) => isInk(x, top + y)).length > 0,
          );
          const start = columns[0]?.[0];
          const end = columns.at(-1)?.[1];
          return start === undefined || end === undefined
            ? []
            : [
                {
                  x: strip.x + start - 2,
                  y: strip.y + top - 4,
                  w: end - start + 4,
                  h: bottom - top + 8,
                },
              ];
        });
    });
}

const AMOUNT = /^(?:\d{1,3}(?:,\d{2,3})+|\d{1,8})(?:\.\d{1,2})?$/;

/** The OCR result with "₹" and `digits` at `area`; unchanged when `digits` is not an amount. */
export function withAmount(ocr: OcrResult, area: Box, digits: string): OcrResult {
  const number = digits.replace(/\s+/g, '').replace(/^\D+|\D+$/g, '');
  if (!AMOUNT.test(number)) return ocr;
  const inArea = (b: Box) => {
    const x = b.x + b.w / 2;
    const y = b.y + b.h / 2;
    return x >= area.x && x <= area.x + area.w && y >= area.y && y <= area.y + area.h;
  };
  const words = [
    ...ocr.boxes.filter((b) => !inArea(b)),
    { text: `₹${number}`, x: area.x, y: area.y, w: area.w, h: area.h },
  ].sort((a, b) => a.y - b.y || a.x - b.x);
  let start = 0;
  const boxes = words.map((w) => {
    const word = { ...w, start, end: start + w.text.length };
    start = word.end + 1;
    return word;
  });
  return { ...ocr, text: boxes.map((b) => b.text).join(' '), boxes };
}

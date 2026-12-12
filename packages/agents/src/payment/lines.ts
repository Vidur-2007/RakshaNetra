/**
 * Receipt text as lines. The kit's OCR gives one long text and a box per word, so lines come from
 * the boxes; a text without boxes is split where it has line breaks.
 */
import { normalizeText, type OcrResult } from '@akshi/contracts';
import type { Box } from '@akshi/media';

export interface Word {
  text: string;
  /** null when the OCR result has no boxes */
  box: Box | null;
}

export interface Line {
  text: string;
  box: Box | null;
  words: Word[];
}

export function joinBoxes(boxes: readonly Box[]): Box | null {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
}

/** Two boxes are on one line when they share at least half the height of the smaller one. */
const sameLine = (a: Box, b: Box) =>
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) >= Math.min(a.h, b.h) / 2;

export function toLines(ocr: Pick<OcrResult, 'text' | 'boxes'>): Line[] {
  if (!ocr.boxes.length) {
    return ocr.text
      .split(/\r?\n/)
      .map(normalizeText)
      .filter(Boolean)
      .map((text) => ({
        text,
        box: null,
        words: text.split(' ').map((w) => ({ text: w, box: null })),
      }));
  }
  const rows: { box: Box; words: { text: string; box: Box }[] }[] = [];
  const words = ocr.boxes
    .map(({ text, x, y, w, h }) => ({ text: normalizeText(text), box: { x, y, w, h } }))
    .filter((w) => w.text)
    .sort((a, b) => a.box.y + a.box.h / 2 - (b.box.y + b.box.h / 2));
  for (const word of words) {
    const row = rows.find((r) => sameLine(r.box, word.box));
    if (row) {
      row.words.push(word);
      row.box = joinBoxes([row.box, word.box]) ?? row.box;
    } else {
      rows.push({ box: word.box, words: [word] });
    }
  }
  return rows
    .sort((a, b) => a.box.y - b.box.y)
    .map((row) => {
      const ordered = row.words.sort((a, b) => a.box.x - b.box.x);
      return { text: ordered.map((w) => w.text).join(' '), box: row.box, words: ordered };
    });
}

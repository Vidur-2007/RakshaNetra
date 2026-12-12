// Pure, so it is unit-tested directly without touching a real file or canvas.
export type ImageFormat = 'jpeg' | 'png' | 'other';

/** Based on the browser-reported MIME type (what `File.type` gives from a picker or a drop). */
export function detectFormat(mime: string | undefined | null): ImageFormat {
  const m = (mime ?? '').toLowerCase();
  if (m === 'image/jpeg' || m === 'image/jpg') return 'jpeg';
  if (m === 'image/png') return 'png';
  return 'other';
}

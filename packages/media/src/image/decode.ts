// Browser-only: createImageBitmap and OffscreenCanvas have no jsdom implementation, so this file
// cannot be unit-tested directly. It fails closed (returns null) in that environment, which is the
// same "could not be decoded" path a real undecodable file takes, so callers need only one branch.

export const MAX_LONG_EDGE = 1600;

export interface DecodedImage {
  canvas: OffscreenCanvas;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  /** Multiply a coordinate in this canvas's pixels by this to get the original-image pixel. */
  scale: number;
}

/** Blob -> ImageBitmap -> canvas, capped at `MAX_LONG_EDGE` on the long edge. Never throws. */
export async function decodeImage(file: Blob): Promise<DecodedImage | null> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    const originalWidth = bitmap.width;
    const originalHeight = bitmap.height;
    if (!originalWidth || !originalHeight) return null;
    const longEdge = Math.max(originalWidth, originalHeight);
    const scale = longEdge > MAX_LONG_EDGE ? longEdge / MAX_LONG_EDGE : 1;
    const width = Math.max(1, Math.round(originalWidth / scale));
    const height = Math.max(1, Math.round(originalHeight / scale));
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    return { canvas, width, height, originalWidth, originalHeight, scale };
  } catch {
    return null;
  } finally {
    bitmap.close?.();
  }
}

/** The pixels currently drawn on a decoded image's canvas. */
export function readPixels(decoded: DecodedImage): Uint8ClampedArray | null {
  const ctx = decoded.canvas.getContext('2d');
  if (!ctx) return null;
  try {
    return ctx.getImageData(0, 0, decoded.width, decoded.height).data;
  } catch {
    return null;
  }
}

/** Re-encodes what is drawn on `decoded.canvas` as a JPEG at `quality` and decodes it back to pixels. */
export async function reencodeAsJpeg(
  decoded: DecodedImage,
  quality: number,
): Promise<Uint8ClampedArray | null> {
  try {
    const blob = await decoded.canvas.convertToBlob({ type: 'image/jpeg', quality });
    const bitmap = await createImageBitmap(blob);
    try {
      const canvas = new OffscreenCanvas(decoded.width, decoded.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0);
      return ctx.getImageData(0, 0, decoded.width, decoded.height).data;
    } finally {
      bitmap.close?.();
    }
  } catch {
    return null;
  }
}

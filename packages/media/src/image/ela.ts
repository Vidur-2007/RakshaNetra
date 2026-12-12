import type { MediaSignal } from '@akshi/contracts';
import type { Box } from '../index';
import { reencodeAsJpeg, type DecodedImage } from './decode';
import type { ImageFormat } from './format';

// SPEC_C_MEDIA.md §3.3.
export const ELA_QUALITY = 0.9;
export const ELA_SCALE = 15;
export const ELA_BLOCK_SIZE = 16;
export const ELA_Z_THRESHOLD = 3;
export const ELA_MIN_COVERAGE = 0.005; // 0.5% of the image area
export const ELA_MIN_CLUSTER_BLOCKS = 4;

const NEIGHBOR_OFFSETS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export interface ElaBlock {
  bx: number;
  by: number;
  mean: number;
  z: number;
  hotspot: boolean;
}

/** Per-pixel |diff| x `ELA_SCALE`, clamped to 255, as RGBA for display. Pure. */
export function diffHeatmap(
  original: Uint8ClampedArray,
  recompressed: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const heatmap = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = i * 4;
    heatmap[p] = Math.abs(original[p]! - recompressed[p]!) * ELA_SCALE;
    heatmap[p + 1] = Math.abs(original[p + 1]! - recompressed[p + 1]!) * ELA_SCALE;
    heatmap[p + 2] = Math.abs(original[p + 2]! - recompressed[p + 2]!) * ELA_SCALE;
    heatmap[p + 3] = 255;
  }
  return heatmap;
}

/** Mean |diff| per 16x16 block, z-scored against the image's own block distribution. Pure. */
export function blockStats(
  original: Uint8ClampedArray,
  recompressed: Uint8ClampedArray,
  width: number,
  height: number,
  blockSize = ELA_BLOCK_SIZE,
): ElaBlock[] {
  const nbx = Math.ceil(width / blockSize);
  const nby = Math.ceil(height / blockSize);
  const means: number[] = [];
  const blocks: Omit<ElaBlock, 'z' | 'hotspot'>[] = [];

  for (let by = 0; by < nby; by++) {
    for (let bx = 0; bx < nbx; bx++) {
      const x0 = bx * blockSize;
      const y0 = by * blockSize;
      const x1 = Math.min(x0 + blockSize, width);
      const y1 = Math.min(y0 + blockSize, height);
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const p = (y * width + x) * 4;
          sum +=
            Math.abs(original[p]! - recompressed[p]!) +
            Math.abs(original[p + 1]! - recompressed[p + 1]!) +
            Math.abs(original[p + 2]! - recompressed[p + 2]!);
          count++;
        }
      }
      const mean = count > 0 ? sum / count / 3 : 0;
      means.push(mean);
      blocks.push({ bx, by, mean });
    }
  }

  const avg = means.reduce((a, b) => a + b, 0) / Math.max(1, means.length);
  const variance = means.reduce((a, m) => a + (m - avg) ** 2, 0) / Math.max(1, means.length);
  const stdev = Math.sqrt(variance);

  return blocks.map((b) => {
    const z = stdev > 0 ? (b.mean - avg) / stdev : 0;
    return { ...b, z, hotspot: z > ELA_Z_THRESHOLD };
  });
}

/** Connected components (4-directional) of hotspot blocks, each >= `ELA_MIN_CLUSTER_BLOCKS`. Pure. */
export function hotspotClusters(
  blocks: ElaBlock[],
  nbx: number,
  nby: number,
  blockSize = ELA_BLOCK_SIZE,
): { boxes: Box[]; coverage: number } {
  const grid = new Map<string, ElaBlock>();
  for (const b of blocks) if (b.hotspot) grid.set(`${b.bx},${b.by}`, b);

  const visited = new Set<string>();
  const boxes: Box[] = [];
  let hotspotBlockCount = 0;

  for (const b of blocks) if (b.hotspot) hotspotBlockCount++;

  for (const key of grid.keys()) {
    if (visited.has(key)) continue;
    const stack = [key];
    const cluster: ElaBlock[] = [];
    visited.add(key);
    while (stack.length > 0) {
      const k = stack.pop()!;
      const block = grid.get(k)!;
      cluster.push(block);
      for (const [dx, dy] of NEIGHBOR_OFFSETS) {
        const nk = `${block.bx + dx},${block.by + dy}`;
        if (grid.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          stack.push(nk);
        }
      }
    }
    if (cluster.length >= ELA_MIN_CLUSTER_BLOCKS) {
      const minBx = Math.min(...cluster.map((c) => c.bx));
      const maxBx = Math.max(...cluster.map((c) => c.bx));
      const minBy = Math.min(...cluster.map((c) => c.by));
      const maxBy = Math.max(...cluster.map((c) => c.by));
      boxes.push({
        x: minBx * blockSize,
        y: minBy * blockSize,
        w: (maxBx - minBx + 1) * blockSize,
        h: (maxBy - minBy + 1) * blockSize,
      });
    }
  }

  const coverage = blocks.length > 0 ? hotspotBlockCount / (nbx * nby) : 0;
  return { boxes, coverage };
}

/** ELA_HOTSPOTS fires only when the clustered area is large enough, not on any lone hot block. Pure. */
export function elaSignal(coverage: number, hasQualifyingCluster: boolean): MediaSignal | null {
  if (coverage >= ELA_MIN_COVERAGE && hasQualifyingCluster) {
    return {
      id: 'ELA_HOTSPOTS',
      level: 'notice',
      score: Math.min(1, coverage * 20),
      note: 'Error-level analysis found one or more regions that compress differently from the rest of the image.',
    };
  }
  return null;
}

export interface ElaResult {
  heatmap: Uint8ClampedArray | null;
  signal: MediaSignal | null;
  /** [] when ELA does not apply (screenshot, non-JPEG, or re-encode failed). Original-image pixels. */
  hotspotBoxes: Box[];
}

/** Orchestrates the canvas re-encode and the pure metric above. Never throws. */
export async function runEla(
  decoded: DecodedImage,
  pixels: Uint8ClampedArray,
  format: ImageFormat,
  screenshotLikely: boolean,
): Promise<ElaResult> {
  const recompressed = await reencodeAsJpeg(decoded, ELA_QUALITY);
  if (!recompressed) return { heatmap: null, signal: null, hotspotBoxes: [] };

  const heatmap = diffHeatmap(pixels, recompressed, decoded.width, decoded.height);
  const applies = format === 'jpeg' && !screenshotLikely;
  if (!applies) return { heatmap, signal: null, hotspotBoxes: [] };

  const blocks = blockStats(pixels, recompressed, decoded.width, decoded.height);
  const nbx = Math.ceil(decoded.width / ELA_BLOCK_SIZE);
  const nby = Math.ceil(decoded.height / ELA_BLOCK_SIZE);
  const { boxes, coverage } = hotspotClusters(blocks, nbx, nby);
  const signal = elaSignal(coverage, boxes.length > 0);
  const hotspotBoxes = signal
    ? boxes.map((b) => ({
        x: Math.round(b.x * decoded.scale),
        y: Math.round(b.y * decoded.scale),
        w: Math.round(b.w * decoded.scale),
        h: Math.round(b.h * decoded.scale),
      }))
    : [];
  return { heatmap, signal, hotspotBoxes };
}

import type { MediaSignal } from '@akshi/contracts';

// SPEC_C_MEDIA.md §3.4. A small radix-2 FFT, no dependency; length must be a power of two.
export const FREQ_SIZE = 256;
export const FREQ_CENTER_IGNORE_RADIUS = 10;
export const FREQ_PEAK_RATIO = 3; // a peak must be at least this many times its local neighbours
export const FREQ_ARTIFACT_THRESHOLD = 0.08; // provisional; tuned on the Phase 4 sample set

const NEIGHBOR_OFFSETS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** In-place iterative Cooley-Tukey radix-2 FFT. `re.length` must be a power of two. Pure. */
export function fft1d(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n <= 1) return;
  if ((n & (n - 1)) !== 0) throw new Error('fft1d: length must be a power of two');

  // Bit-reversal permutation.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const uRe = re[i + k]!;
        const uIm = im[i + k]!;
        const vRe = re[i + k + len / 2]! * curRe - im[i + k + len / 2]! * curIm;
        const vIm = re[i + k + len / 2]! * curIm + im[i + k + len / 2]! * curRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + len / 2] = uRe - vRe;
        im[i + k + len / 2] = uIm - vIm;
        const nextRe = curRe * wRe - curIm * wIm;
        const nextIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
        curIm = nextIm;
      }
    }
  }
}

/** Grayscale centre crop of `size`x`size` from an RGBA buffer. null if the image is too small. Pure. */
export function centerCropGray(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  size = FREQ_SIZE,
): Float64Array | null {
  if (width < size || height < size) return null;
  const x0 = Math.floor((width - size) / 2);
  const y0 = Math.floor((height - size) / 2);
  const out = new Float64Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = ((y0 + y) * width + (x0 + x)) * 4;
      out[y * size + x] = 0.299 * rgba[p]! + 0.587 * rgba[p + 1]! + 0.114 * rgba[p + 2]!;
    }
  }
  return out;
}

/** 2D FFT magnitude of a `size`x`size` grayscale grid, DC shifted to the centre. Pure. */
export function fft2dMagnitudeShifted(gray: Float64Array, size: number): Float64Array {
  const re = new Float64Array(gray);
  const im = new Float64Array(size * size);

  // Rows.
  const rowRe = new Float64Array(size);
  const rowIm = new Float64Array(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      rowRe[x] = re[y * size + x]!;
      rowIm[x] = 0;
    }
    fft1d(rowRe, rowIm);
    for (let x = 0; x < size; x++) {
      re[y * size + x] = rowRe[x]!;
      im[y * size + x] = rowIm[x]!;
    }
  }
  // Columns.
  const colRe = new Float64Array(size);
  const colIm = new Float64Array(size);
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      colRe[y] = re[y * size + x]!;
      colIm[y] = im[y * size + x]!;
    }
    fft1d(colRe, colIm);
    for (let y = 0; y < size; y++) {
      re[y * size + x] = colRe[y]!;
      im[y * size + x] = colIm[y]!;
    }
  }

  const magnitude = new Float64Array(size * size);
  for (let i = 0; i < size * size; i++) magnitude[i] = Math.hypot(re[i]!, im[i]!);
  return fftShift(magnitude, size);
}

/** Swaps quadrants so the DC (zero-frequency) term lands at the centre. Pure. */
export function fftShift(grid: Float64Array, size: number): Float64Array {
  const half = size / 2;
  const out = new Float64Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = (x + half) % size;
      const sy = (y + half) % size;
      out[sy * size + sx] = grid[y * size + x]!;
    }
  }
  return out;
}

/** Log-scaled magnitude as a grayscale RGBA image, for display. Pure. */
export function logMagnitudeImage(magnitudeShifted: Float64Array, size: number): Uint8ClampedArray {
  let max = 0;
  const logs = new Float64Array(size * size);
  for (let i = 0; i < size * size; i++) {
    logs[i] = Math.log1p(magnitudeShifted[i]!);
    if (logs[i]! > max) max = logs[i]!;
  }
  const out = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = max > 0 ? Math.round((logs[i]! / max) * 255) : 0;
    out[i * 4] = v;
    out[i * 4 + 1] = v;
    out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * Energy held in isolated peaks away from the centre, relative to the whole spectrum: typical of
 * the regular grids an upsampling generator leaves. 0-1. Pure.
 */
export function periodicPeakMetric(
  magnitudeShifted: Float64Array,
  size: number,
  ignoreRadius = FREQ_CENTER_IGNORE_RADIUS,
): number {
  const center = size / 2;
  let total = 0;
  let peakEnergy = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = magnitudeShifted[y * size + x]!;
      total += v;
      const dist = Math.hypot(x - center, y - center);
      if (dist <= ignoreRadius) continue;
      let neighborSum = 0;
      let neighborCount = 0;
      for (const [dx, dy] of NEIGHBOR_OFFSETS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        neighborSum += magnitudeShifted[ny * size + nx]!;
        neighborCount++;
      }
      const neighborMean = neighborCount > 0 ? neighborSum / neighborCount : 0;
      if (v > neighborMean * FREQ_PEAK_RATIO && v > 0) peakEnergy += v - neighborMean;
    }
  }
  return total > 0 ? Math.min(1, peakEnergy / total) : 0;
}

/** Pure: turns the metric into a signal or null. */
export function frequencySignal(metric: number): MediaSignal | null {
  if (metric >= FREQ_ARTIFACT_THRESHOLD) {
    return {
      id: 'FREQUENCY_ARTIFACTS',
      level: 'notice',
      score: metric,
      note: 'The image has regular patterns in its frequency spectrum, of a kind image generators sometimes leave.',
    };
  }
  return null;
}

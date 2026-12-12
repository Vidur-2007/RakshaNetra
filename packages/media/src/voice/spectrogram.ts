// Display-only spectrogram (SPEC_C_MEDIA.md §4, §5.2 "sound picture of the recording"). Pure: a
// short-time Fourier transform over plain PCM samples, reusing the generic FFT from image/frequency.
import { fft1d } from '../image/frequency';

export const SPECTROGRAM_WINDOW = 512; // power of two
export const SPECTROGRAM_HOP = 256;

export interface Spectrogram {
  /** RGBA, `frames` wide by `bins` tall. Conventional layout: row 0 (top) is the highest frequency, row `bins - 1` (bottom) is the lowest. */
  image: Uint8ClampedArray;
  frames: number;
  bins: number;
}

function hann(n: number, size: number): number {
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (size - 1));
}

/** Magnitude spectrogram of `samples`, log-scaled to a grayscale image for display only. Pure. */
export function computeSpectrogram(
  samples: Float32Array,
  windowSize = SPECTROGRAM_WINDOW,
  hop = SPECTROGRAM_HOP,
): Spectrogram {
  const bins = windowSize / 2;
  const frameCount = samples.length >= windowSize ? Math.floor((samples.length - windowSize) / hop) + 1 : 0;
  const magnitudes = new Float64Array(Math.max(1, frameCount) * bins);

  const window = new Float64Array(windowSize);
  for (let i = 0; i < windowSize; i++) window[i] = hann(i, windowSize);

  let max = 0;
  for (let f = 0; f < frameCount; f++) {
    const re = new Float64Array(windowSize);
    const im = new Float64Array(windowSize);
    const start = f * hop;
    for (let i = 0; i < windowSize; i++) re[i] = (samples[start + i] ?? 0) * window[i]!;
    fft1d(re, im);
    for (let b = 0; b < bins; b++) {
      const m = Math.log1p(Math.hypot(re[b]!, im[b]!));
      magnitudes[f * bins + b] = m;
      if (m > max) max = m;
    }
  }

  const frames = Math.max(1, frameCount);
  const image = new Uint8ClampedArray(frames * bins * 4);
  for (let f = 0; f < frames; f++) {
    for (let b = 0; b < bins; b++) {
      const v = max > 0 ? Math.round((magnitudes[f * bins + b]! / max) * 255) : 0;
      // bin 0 is the lowest frequency; flip it to the bottom row so the image reads low->high, bottom->top
      const row = bins - 1 - b;
      const p = (row * frames + f) * 4;
      image[p] = v;
      image[p + 1] = v;
      image[p + 2] = v;
      image[p + 3] = 255;
    }
  }
  return { image, frames, bins };
}

import { describe, expect, it } from 'vitest';
import {
  centerCropGray,
  fft1d,
  fft2dMagnitudeShifted,
  frequencySignal,
  periodicPeakMetric,
} from '../../src/image/frequency';

function magnitudes(re: Float64Array, im: Float64Array): number[] {
  return Array.from(re, (r, i) => Math.hypot(r, im[i]!));
}

describe('fft1d', () => {
  it('transforms an impulse to a flat spectrum', () => {
    const re = new Float64Array([1, 0, 0, 0]);
    const im = new Float64Array(4);
    fft1d(re, im);
    for (const m of magnitudes(re, im)) expect(m).toBeCloseTo(1, 10);
  });

  it('transforms a DC signal to a single spike at bin 0', () => {
    const re = new Float64Array([1, 1, 1, 1]);
    const im = new Float64Array(4);
    fft1d(re, im);
    const m = magnitudes(re, im);
    expect(m[0]).toBeCloseTo(4, 10);
    expect(m[1]).toBeCloseTo(0, 10);
    expect(m[2]).toBeCloseTo(0, 10);
    expect(m[3]).toBeCloseTo(0, 10);
  });

  it('transforms an alternating signal to a spike at the Nyquist bin', () => {
    const re = new Float64Array([1, -1, 1, -1]);
    const im = new Float64Array(4);
    fft1d(re, im);
    const m = magnitudes(re, im);
    expect(m[0]).toBeCloseTo(0, 10);
    expect(m[1]).toBeCloseTo(0, 10);
    expect(m[2]).toBeCloseTo(4, 10);
    expect(m[3]).toBeCloseTo(0, 10);
  });

  it('rejects a length that is not a power of two', () => {
    expect(() => fft1d(new Float64Array(3), new Float64Array(3))).toThrow();
  });
});

describe('fft2dMagnitudeShifted', () => {
  it('puts all the energy of a flat grid at the shifted centre (DC)', () => {
    const size = 4;
    const flat = new Float64Array(size * size).fill(7);
    const mag = fft2dMagnitudeShifted(flat, size);
    const center = (size / 2) * size + size / 2;
    expect(mag[center]).toBeCloseTo(7 * size * size, 6);
    for (let i = 0; i < mag.length; i++) {
      if (i !== center) expect(mag[i]).toBeCloseTo(0, 6);
    }
  });
});

describe('centerCropGray', () => {
  it('returns null when the image is smaller than the crop size', () => {
    expect(centerCropGray(new Uint8ClampedArray(4 * 4 * 4), 4, 4, 256)).toBeNull();
  });

  it('crops a uniform image to a uniform grayscale grid of the right size', () => {
    const size = 300;
    const rgba = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      rgba[i * 4] = 120;
      rgba[i * 4 + 1] = 120;
      rgba[i * 4 + 2] = 120;
      rgba[i * 4 + 3] = 255;
    }
    const gray = centerCropGray(rgba, size, size, 256);
    expect(gray).not.toBeNull();
    expect(gray!.length).toBe(256 * 256);
    expect(gray!.every((v) => Math.abs(v - 120) < 1e-9)).toBe(true);
  });
});

describe('periodicPeakMetric', () => {
  const size = 16;

  it('is near zero for a smooth, peak-free spectrum', () => {
    const mag = new Float64Array(size * size).fill(1);
    expect(periodicPeakMetric(mag, size)).toBeLessThan(0.01);
  });

  it('rises sharply when an isolated peak sits well away from the centre', () => {
    const mag = new Float64Array(size * size).fill(1);
    mag[0] = 500; // the (0,0) corner: distance from centre exceeds the default ignore radius
    const metric = periodicPeakMetric(mag, size);
    expect(metric).toBeGreaterThan(0.1);
  });
});

describe('frequencySignal', () => {
  it('fires at or above the provisional threshold', () => {
    expect(frequencySignal(0.5)?.id).toBe('FREQUENCY_ARTIFACTS');
  });

  it('stays silent below it', () => {
    expect(frequencySignal(0.001)).toBeNull();
  });
});

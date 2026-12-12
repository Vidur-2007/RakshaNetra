import { describe, expect, it } from 'vitest';
import { magneticOffset } from './Magnetic';
import { motionPrefs } from './motionPrefs';
import { easeOutCubic, formatTicker, tickerValue } from './ticker';
import { MAX_TILT_DEG, tiltFor } from './TiltCard';

describe('motionPrefs: device tier and reduced-motion switches', () => {
  it('high tier gets everything, including tilt and 3D', () => {
    expect(motionPrefs({ tier: 'high', reducedMotion: false })).toEqual({
      animate: true,
      pointer: true,
      tilt: true,
      particles: true,
      three: true,
    });
  });

  it('mid tier: no tilt (kit TIER_SETTINGS), but pointer effects, particles and 3D', () => {
    const p = motionPrefs({ tier: 'mid', reducedMotion: false });
    expect(p.tilt).toBe(false);
    expect(p.pointer && p.particles && p.three && p.animate).toBe(true);
  });

  it('low tier: no 3D, no particles, no pointer effects, still simple animation', () => {
    expect(motionPrefs({ tier: 'low', reducedMotion: false })).toEqual({
      animate: true,
      pointer: false,
      tilt: false,
      particles: false,
      three: false,
    });
  });

  it.each(['high', 'mid', 'low'] as const)('reduced motion turns all of it off on %s tier', (tier) => {
    const p = motionPrefs({ tier, reducedMotion: true });
    expect(Object.values(p).every((v) => v === false)).toBe(true);
  });

  it('Elder mode turns decorative motion off', () => {
    const p = motionPrefs({ tier: 'high', reducedMotion: false, elder: true });
    expect(Object.values(p).every((v) => v === false)).toBe(true);
  });
});

describe('ticker maths', () => {
  it('starts at from, ends exactly at to, and never overshoots', () => {
    expect(tickerValue(0, 87, 0, 900)).toBe(0);
    expect(tickerValue(0, 87, 900, 900)).toBe(87);
    expect(tickerValue(0, 87, 5000, 900)).toBe(87);
    let prev = -1;
    for (let t = 0; t <= 900; t += 50) {
      const v = tickerValue(0, 87, t, 900);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(87);
      prev = v;
    }
  });

  it('counts down as well as up, and a zero duration jumps', () => {
    expect(tickerValue(90, 10, 450, 900)).toBeLessThan(90);
    expect(tickerValue(90, 10, 450, 900)).toBeGreaterThan(10);
    expect(tickerValue(5, 42, 1, 0)).toBe(42);
  });

  it('eases out: more than half way at half time', () => {
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
  });

  it('formats with fixed decimals in Latin digits', () => {
    expect(formatTicker(86.6, 0)).toBe('87');
    expect(formatTicker(0.5, 1)).toBe('0.5');
    expect(formatTicker(12345, 0)).toBe('12,345');
  });
});

describe('pointer effects', () => {
  it('tilt is capped at 6 degrees and flat in the middle', () => {
    expect(tiltFor(0.5, 0.5)).toEqual({ rx: 0, ry: 0 });
    expect(tiltFor(1, 0)).toEqual({ rx: MAX_TILT_DEG, ry: MAX_TILT_DEG });
    expect(tiltFor(0, 1)).toEqual({ rx: -MAX_TILT_DEG, ry: -MAX_TILT_DEG });
    expect(Math.abs(tiltFor(5, -3).rx)).toBeLessThanOrEqual(MAX_TILT_DEG);
  });

  it('magnetic pull follows the pointer and is capped', () => {
    expect(magneticOffset(20, -8)).toEqual({ x: 5, y: -2 });
    expect(magneticOffset(400, -400)).toEqual({ x: 8, y: -8 });
  });
});

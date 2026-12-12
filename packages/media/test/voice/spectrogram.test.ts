import { describe, expect, it } from 'vitest';
import { computeSpectrogram } from '../../src/voice/spectrogram';

describe('computeSpectrogram', () => {
  it('sizes the image as frames wide by bins tall, bins = windowSize / 2', () => {
    const windowSize = 64;
    const hop = 32;
    const samples = new Float32Array(windowSize + hop * 3); // 4 frames
    const { image, frames, bins } = computeSpectrogram(samples, windowSize, hop);
    expect(bins).toBe(windowSize / 2);
    expect(frames).toBe(4);
    expect(image.length).toBe(frames * bins * 4);
  });

  it('is all zero for silence', () => {
    const { image } = computeSpectrogram(new Float32Array(256), 64, 32);
    expect(image.every((v, i) => (i % 4 === 3 ? v === 255 : v === 0))).toBe(true);
  });

  it('concentrates energy in a low bin for a low-frequency tone and a high bin for a high-frequency tone', () => {
    const windowSize = 256;
    const sampleRate = 8000;
    const n = windowSize * 4;

    function toneBrightnessByRow(freqHz: number): number[] {
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) samples[i] = Math.sin((2 * Math.PI * freqHz * i) / sampleRate);
      const { image, frames, bins } = computeSpectrogram(samples, windowSize, windowSize);
      // brightness per row (frequency bin) for the middle frame, to dodge edge effects
      const midFrame = Math.floor(frames / 2);
      const rows: number[] = [];
      for (let row = 0; row < bins; row++) {
        const p = (row * frames + midFrame) * 4;
        rows.push(image[p]!);
      }
      return rows;
    }

    // Conventional layout: row 0 (top) is the highest frequency, the last row (bottom) the lowest.
    const low = toneBrightnessByRow(200); // low frequency -> bright row near the bottom
    const high = toneBrightnessByRow(3000); // high frequency -> bright row near the top

    const brightestRow = (rows: number[]) => rows.indexOf(Math.max(...rows));
    expect(brightestRow(low)).toBeGreaterThan((low.length * 3) / 4);
    expect(brightestRow(high)).toBeLessThan(high.length / 4);
  });
});

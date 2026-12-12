import { describe, expect, it } from 'vitest';
import { encodeWavBuffer } from '../../src/voice/wav';

function readAscii(view: DataView, offset: number, length: number): string {
  let s = '';
  for (let i = 0; i < length; i++) s += String.fromCharCode(view.getUint8(offset + i));
  return s;
}

describe('encodeWavBuffer', () => {
  it('writes a valid RIFF/WAVE header for the given sample rate and sample count', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const buffer = encodeWavBuffer(samples, 16000);
    const view = new DataView(buffer);

    expect(readAscii(view, 0, 4)).toBe('RIFF');
    expect(readAscii(view, 8, 4)).toBe('WAVE');
    expect(readAscii(view, 12, 4)).toBe('fmt ');
    expect(readAscii(view, 36, 4)).toBe('data');

    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000); // sample rate
    expect(view.getUint16(34, true)).toBe(16); // bits per sample
    expect(view.getUint32(40, true)).toBe(samples.length * 2); // data chunk size
    expect(buffer.byteLength).toBe(44 + samples.length * 2);
  });

  it('quantises samples to 16-bit PCM, clamped to [-1, 1]', () => {
    const samples = new Float32Array([0, 1, -1, 2, -2, 0.5]);
    const buffer = encodeWavBuffer(samples, 8000);
    const view = new DataView(buffer);
    const at = (i: number) => view.getInt16(44 + i * 2, true);

    expect(at(0)).toBe(0);
    expect(at(1)).toBe(0x7fff);
    expect(at(2)).toBe(-0x8000);
    expect(at(3)).toBe(0x7fff); // clamped from 2
    expect(at(4)).toBe(-0x8000); // clamped from -2
    expect(at(5)).toBeCloseTo(0.5 * 0x7fff, -1);
  });

  it('scales byte rate and block align with sample rate', () => {
    const buffer = encodeWavBuffer(new Float32Array(10), 44100);
    const view = new DataView(buffer);
    expect(view.getUint32(28, true)).toBe(44100 * 2); // byteRate = sampleRate * blockAlign
    expect(view.getUint16(32, true)).toBe(2); // blockAlign = channels * bitsPerSample/8
  });
});

import { describe, expect, it } from 'vitest';
import { detectFormat } from '../../src/image/format';

describe('detectFormat', () => {
  it('recognises jpeg', () => {
    expect(detectFormat('image/jpeg')).toBe('jpeg');
    expect(detectFormat('image/jpg')).toBe('jpeg');
    expect(detectFormat('IMAGE/JPEG')).toBe('jpeg');
  });

  it('recognises png', () => {
    expect(detectFormat('image/png')).toBe('png');
  });

  it('falls back to other', () => {
    expect(detectFormat('image/webp')).toBe('other');
    expect(detectFormat('')).toBe('other');
    expect(detectFormat(undefined)).toBe('other');
    expect(detectFormat(null)).toBe('other');
  });
});

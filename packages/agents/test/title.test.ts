import { describe, expect, it } from 'vitest';
import { shorten } from '../src/planner';

describe('case title', () => {
  it('ends a cut label at a whole word', () => {
    const label = 'Dear customer, your SBI account will be blocked today. Updat';
    expect(label).toHaveLength(60);
    expect(shorten(label)).toBe('Dear customer, your SBI account will be blocked today…');
  });

  it('leaves short labels, file names and long links alone', () => {
    expect(shorten('Is this real?')).toBe('Is this real?');
    expect(shorten(`https://example.com/${'a'.repeat(60)}`)).toMatch(/a$/);
    expect(shorten('x'.repeat(60))).toBe('x'.repeat(60));
  });
});

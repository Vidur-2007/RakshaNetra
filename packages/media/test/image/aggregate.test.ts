import type { MediaSignal } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { aggregateLevel } from '../../src/image/aggregate';

const info: MediaSignal = { id: 'NO_CAMERA_METADATA', level: 'info', note: '' };
const notice: MediaSignal = { id: 'FREQUENCY_ARTIFACTS', level: 'notice', note: '' };
const aiDeclared: MediaSignal = { id: 'C2PA_AI_DECLARED', level: 'warning', note: '' };
const aiHigh: MediaSignal = { id: 'AI_MODEL_HIGH', level: 'warning', note: '' };

describe('aggregateLevel', () => {
  it('is not_checked when the file could not be decoded, regardless of signals', () => {
    expect(aggregateLevel([aiDeclared], false)).toBe('not_checked');
  });

  it('is no_concerns_found with no signals', () => {
    expect(aggregateLevel([], true)).toBe('no_concerns_found');
  });

  it('is no_concerns_found with only info-level signals', () => {
    expect(aggregateLevel([info, info], true)).toBe('no_concerns_found');
  });

  it('is some_concerns with any notice or warning', () => {
    expect(aggregateLevel([info, notice], true)).toBe('some_concerns');
  });

  it('is strong_concerns when C2PA declares AI generation', () => {
    expect(aggregateLevel([aiDeclared], true)).toBe('strong_concerns');
  });

  it('is strong_concerns when the model is high plus another notice-or-higher signal', () => {
    expect(aggregateLevel([aiHigh, notice], true)).toBe('strong_concerns');
  });

  it('is only some_concerns when the model is high but nothing else corroborates', () => {
    expect(aggregateLevel([aiHigh], true)).toBe('some_concerns');
  });
});

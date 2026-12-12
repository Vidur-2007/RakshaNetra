import { describe, expect, it } from 'vitest';
import { aggregateLevel } from '../../src/image/aggregate';
import { AI_MODEL_HIGH_THRESHOLD, AI_MODEL_MEDIUM_THRESHOLD, aiModelSignal } from '../../src/image/model';

describe('aiModelSignal', () => {
  it('is null when the model did not run', () => {
    expect(aiModelSignal(null)).toBeNull();
  });

  it('is null below the medium threshold', () => {
    expect(aiModelSignal(AI_MODEL_MEDIUM_THRESHOLD - 0.01)).toBeNull();
  });

  it('is AI_MODEL_MEDIUM from the medium threshold up to just under high', () => {
    const s = aiModelSignal(AI_MODEL_MEDIUM_THRESHOLD);
    expect(s?.id).toBe('AI_MODEL_MEDIUM');
    expect(s?.level).toBe('notice');
    expect(aiModelSignal(AI_MODEL_HIGH_THRESHOLD - 0.01)?.id).toBe('AI_MODEL_MEDIUM');
  });

  it('is AI_MODEL_HIGH at or above the high threshold', () => {
    const s = aiModelSignal(AI_MODEL_HIGH_THRESHOLD);
    expect(s?.id).toBe('AI_MODEL_HIGH');
    expect(s?.level).toBe('warning');
    expect(aiModelSignal(0.99)?.id).toBe('AI_MODEL_HIGH');
  });

  it('carries the raw score through', () => {
    expect(aiModelSignal(0.93)?.score).toBe(0.93);
  });
});

describe('level aggregation with a model score', () => {
  it('a high model score alone is only some_concerns (SPEC §3.6: a media signal alone never gives more)', () => {
    const signal = aiModelSignal(0.9)!;
    expect(aggregateLevel([signal], true)).toBe('some_concerns');
  });

  it('a high model score plus another notice-or-higher signal is strong_concerns', () => {
    const modelSignal = aiModelSignal(0.9)!;
    const other: Parameters<typeof aggregateLevel>[0][number] = {
      id: 'METADATA_STRIPPED',
      level: 'info',
      note: '',
    };
    const notice: Parameters<typeof aggregateLevel>[0][number] = {
      id: 'FREQUENCY_ARTIFACTS',
      level: 'notice',
      note: '',
    };
    expect(aggregateLevel([modelSignal, other], true)).toBe('some_concerns');
    expect(aggregateLevel([modelSignal, notice], true)).toBe('strong_concerns');
  });

  it('a medium model score alone is some_concerns', () => {
    const signal = aiModelSignal(0.65)!;
    expect(aggregateLevel([signal], true)).toBe('some_concerns');
  });

  it('a low model score (no signal at all) with nothing else is no_concerns_found', () => {
    const signal = aiModelSignal(0.1);
    expect(signal).toBeNull();
    expect(aggregateLevel([], true)).toBe('no_concerns_found');
  });
});

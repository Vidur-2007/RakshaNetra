import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHandoff, HANDOFF_TTL_MS, takeHandoff } from './handoff';

describe('handoff', () => {
  afterEach(() => vi.useRealTimers());

  it('hands text and files over once', () => {
    const files = [new File(['x'], 'a.png', { type: 'image/png' })];
    const id = createHandoff({ text: 'hello', files, source: 'intake' });
    expect(takeHandoff(id)).toEqual({ text: 'hello', files, source: 'intake' });
    expect(takeHandoff(id)).toBeUndefined();
  });

  it('gives every handoff its own id', () => {
    const a = createHandoff({ text: 'a', source: 'demo' });
    const b = createHandoff({ text: 'b', source: 'demo' });
    expect(a).not.toBe(b);
    expect(takeHandoff(b)?.text).toBe('b');
    expect(takeHandoff(a)?.text).toBe('a');
  });

  it('returns undefined for a missing or unknown id', () => {
    expect(takeHandoff(null)).toBeUndefined();
    expect(takeHandoff('nope')).toBeUndefined();
  });

  it('forgets a handoff after 10 minutes', () => {
    vi.useFakeTimers();
    const kept = createHandoff({ text: 'kept', source: 'share' });
    vi.advanceTimersByTime(HANDOFF_TTL_MS - 1);
    expect(takeHandoff(kept)?.text).toBe('kept');
    const lost = createHandoff({ text: 'lost', source: 'share' });
    vi.advanceTimersByTime(HANDOFF_TTL_MS);
    expect(takeHandoff(lost)).toBeUndefined();
  });
});

import { act, render, screen } from '@testing-library/react';
import { MotionConfig } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '@/lib/store';
import { NumberTicker } from './NumberTicker';

const shown = (container: HTMLElement) => container.querySelector('[aria-hidden]')?.textContent;

describe('NumberTicker', () => {
  beforeEach(() => {
    useAppStore.setState({ deviceTier: 'high', elderMode: false });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the final value at once with reduced motion', () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <NumberTicker value={73} />
      </MotionConfig>,
    );
    expect(shown(container)).toBe('73');
  });

  it('shows the final value at once in Elder mode', () => {
    useAppStore.setState({ elderMode: true });
    const { container } = render(<NumberTicker value={41} />);
    expect(shown(container)).toBe('41');
  });

  it('counts up from 0 and lands exactly on the value', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { container } = render(
      <MotionConfig reducedMotion="never">
        <NumberTicker value={88} durationMs={600} />
      </MotionConfig>,
    );
    expect(shown(container)).toBe('0');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    const mid = Number(shown(container));
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(88);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(shown(container)).toBe('88');
  });

  it('gives screen readers only the final value', () => {
    render(
      <MotionConfig reducedMotion="never">
        <NumberTicker value={64} />
      </MotionConfig>,
    );
    expect(screen.getByText('64', { selector: '.sr-only' })).toBeTruthy();
  });
});

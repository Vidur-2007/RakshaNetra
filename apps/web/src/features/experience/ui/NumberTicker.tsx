import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { formatTicker, tickerValue } from './ticker';
import { useMotionPrefs } from './motionPrefs';

export interface NumberTickerProps {
  value: number;
  /** where the first count starts; later changes count from the previous value */
  from?: number;
  durationMs?: number;
  decimals?: number;
  /** wait until the number scrolls into view before counting */
  startOnView?: boolean;
  className?: string;
}

/**
 * A number that counts up to its value (scores, counts). Screen readers get the final value
 * only; reduced motion, Elder mode and a hidden tab show it at once.
 */
export function NumberTicker({
  value,
  from = 0,
  durationMs = 900,
  decimals = 0,
  startOnView = false,
  className,
}: NumberTickerProps) {
  const { animate } = useMotionPrefs();
  const [shown, setShown] = useState(animate ? from : value);
  const shownRef = useRef(shown);
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(!startOnView);

  useEffect(() => {
    if (!startOnView || visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [startOnView, visible]);

  useEffect(() => {
    const set = (v: number) => {
      shownRef.current = v;
      setShown(v);
    };
    if (!animate || typeof requestAnimationFrame === 'undefined') {
      set(value);
      return;
    }
    if (!visible) return;
    const start = shownRef.current;
    if (start === value) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const v = tickerValue(start, value, now - t0, durationMs);
      set(v);
      if (v !== value) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, animate, visible, durationMs]);

  return (
    <span ref={ref} className={cn('font-mono tabular-nums', className)}>
      <span aria-hidden>{formatTicker(shown, decimals)}</span>
      <span className="sr-only">{formatTicker(value, decimals)}</span>
    </span>
  );
}

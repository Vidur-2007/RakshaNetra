import { useRef, type ComponentProps, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { useMotionPrefs } from './motionPrefs';

export const MAX_TILT_DEG = 6;

/** Tilt in degrees for a pointer at (px, py), each 0..1 across the card; capped at `max`. */
export function tiltFor(px: number, py: number, max = MAX_TILT_DEG): { rx: number; ry: number } {
  const c = (v: number) => Math.min(1, Math.max(0, v)) - 0.5;
  const round = (v: number) => Math.round(v * 100) / 100 + 0;
  return { rx: round(-c(py) * 2 * max), ry: round(c(px) * 2 * max) };
}

/**
 * A card that tilts toward the cursor (CSS 3D, at most 6°) with a soft frost light under the
 * pointer. Only on high tier with a mouse; otherwise a plain div with the same children.
 */
export function TiltCard({ className, children, style, ...rest }: ComponentProps<'div'>) {
  const { tilt, pointer } = useMotionPrefs();
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const enabled = tilt && pointer;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!enabled || e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const { rx, ry } = tiltFor(px, py);
      el.style.setProperty('--tilt-x', `${rx}deg`);
      el.style.setProperty('--tilt-y', `${ry}deg`);
      el.style.setProperty('--light-x', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--light-y', `${(py * 100).toFixed(1)}%`);
      el.dataset.tilting = '';
    });
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    delete el.dataset.tilting;
  };

  return (
    <div
      ref={ref}
      {...rest}
      data-tilt={enabled ? '' : undefined}
      className={cn('tilt-card relative', className)}
      style={style}
      onPointerMove={enabled ? onMove : undefined}
      onPointerLeave={enabled ? onLeave : undefined}
    >
      {children}
    </div>
  );
}

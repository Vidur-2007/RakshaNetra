import { m, useMotionValue, useSpring } from 'motion/react';
import type { PointerEvent, ReactNode } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useMotionPrefs } from './motionPrefs';

/** Pull toward the cursor: `strength` of the pointer offset, capped at `max` px. */
export function magneticOffset(dx: number, dy: number, strength = 0.25, max = 8): { x: number; y: number } {
  const clamp = (v: number) => Math.max(-max, Math.min(max, v * strength));
  return { x: clamp(dx), y: clamp(dy) };
}

/**
 * Wraps a primary action so it leans gently toward the cursor (SPEC_B_EXPERIENCE.md §2.2).
 * Off on touch, low tier, reduced motion and Elder mode: then it is a plain inline-flex wrapper.
 */
export function Magnetic({
  children,
  strength = 0.25,
  max = 8,
  className,
}: {
  children: ReactNode;
  strength?: number;
  max?: number;
  className?: string;
}) {
  const { pointer } = useMotionPrefs();
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 18, mass: 0.4 });
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 18, mass: 0.4 });
  if (!pointer) return <span className={cn('inline-flex', className)}>{children}</span>;
  const onMove = (e: PointerEvent<HTMLSpanElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const o = magneticOffset(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), strength, max);
    x.set(o.x);
    y.set(o.y);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <m.span
      data-magnetic=""
      className={cn('inline-flex', className)}
      style={{ x, y }}
      onPointerMove={onMove}
      onPointerLeave={reset}
      onBlur={reset}
    >
      {children}
    </m.span>
  );
}

/** The kit Button in its magnetic variant (same props as Button). */
export function MagneticButton({ className, ...props }: ButtonProps) {
  return (
    <Magnetic>
      <Button className={className} {...props} />
    </Magnetic>
  );
}

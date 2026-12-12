import { BRAND } from '@akshi/contracts/brand';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { EYE_PATH, SHIELD_PATH } from './logoPaths';

/**
 * The protecting eye: an eye inside a shield with a thin frost edge. Colours come from the theme
 * (--brand, --frost, --surface), so it works on night, day and the share cards.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn('size-8', className)}>
      <path
        d={SHIELD_PATH}
        fill="var(--surface)"
        stroke="var(--brand)"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* frost inner edge */}
      <path
        d={SHIELD_PATH}
        transform="translate(16 16) scale(0.86) translate(-16 -16)"
        stroke="var(--frost, #cfe9ff)"
        strokeOpacity="0.45"
        strokeWidth="0.75"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <path d={EYE_PATH} stroke="var(--brand)" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="16" cy="16.1" r="3.3" stroke="var(--brand)" strokeWidth="1.1" />
      <circle cx="16" cy="16.1" r="1.6" fill="var(--brand)" />
      <circle cx="17.25" cy="14.85" r="0.65" fill="var(--frost, #cfe9ff)" />
    </svg>
  );
}

export function Logo({
  compact = false,
  wordmarkClassName,
}: {
  compact?: boolean;
  /** extra classes for the wordmark, e.g. to show it only on wide screens */
  wordmarkClassName?: string;
}) {
  const { t } = useTranslation();
  return (
    <Link
      to="/"
      aria-label={t('app.logoLabel')}
      className="group flex min-h-tap min-w-0 shrink items-center gap-2.5 rounded-chip pr-2 outline-none focus-visible:outline-2 focus-visible:outline-brand"
    >
      <LogoMark className="transition-[filter] duration-300 group-hover:drop-shadow-[0_0_10px_var(--frost-glow)]" />
      {!compact && (
        <span
          className={cn(
            'truncate font-serif text-[1.6rem] leading-none tracking-[0.02em] whitespace-nowrap',
            wordmarkClassName,
          )}
        >
          {BRAND.name}
        </span>
      )}
    </Link>
  );
}

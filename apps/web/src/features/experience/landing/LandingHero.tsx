import { BRAND } from '@akshi/contracts/brand';
import { ArrowRight, FolderSearch, Play } from 'lucide-react';
import { m } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { LogoMark } from '@/components/shell/Logo';
import { EYE_PATH, SHIELD_PATH } from '@/components/shell/logoPaths';
import { buttonVariants } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Magnetic } from '../ui/Magnetic';
import { useMotionPrefs } from '../ui/motionPrefs';
import { useShieldScene } from './sceneLoader';

const NATIVE = Object.entries(BRAND.nativeNames) as [keyof typeof BRAND.nativeNames, string][];

/** Theme colours for the scene, read from the tokens so night and day both work. */
function useSceneColors() {
  const theme = useAppStore((s) => s.theme);
  const [colors, setColors] = useState({ line: '#3de0ff', frost: '#cfe9ff' });
  useEffect(() => {
    const read = () => {
      const css = getComputedStyle(document.documentElement);
      const line = css.getPropertyValue('--brand').trim() || '#3de0ff';
      const frost = css.getPropertyValue('--frost').trim() || '#cfe9ff';
      setColors({ line, frost });
    };
    read();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', read);
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    return () => {
      mq?.removeEventListener?.('change', read);
      mo.disconnect();
    };
  }, [theme]);
  return colors;
}

/** Whether the hero is on screen, so the scene draws no frames once scrolled past. */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOn(!!e?.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}

/** Static first frame: the same shield in thin lines, drawn as SVG. Stays when 3D is off. */
function ShieldPoster({ faded }: { faded: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={cn(
        'landing-poster absolute top-1/2 left-1/2 h-[min(58vh,78vw,520px)] w-[min(58vh,78vw,520px)] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700',
        faded ? 'opacity-0' : 'opacity-100',
      )}
      fill="none"
    >
      <path d={SHIELD_PATH} stroke="var(--brand)" strokeWidth="0.12" opacity="0.45" />
      <path d={SHIELD_PATH} stroke="var(--brand)" strokeWidth="0.06" opacity="0.35" transform="translate(16 16) scale(0.86) translate(-16 -16)" />
      <path d={EYE_PATH} stroke="var(--brand)" strokeWidth="0.1" opacity="0.6" />
      <circle cx="16" cy="16.1" r="2.1" stroke="var(--brand)" strokeWidth="0.08" opacity="0.55" />
    </svg>
  );
}

/** §4.1: wordmark with the native names, headline, two CTAs, the shield behind. */
export function LandingHero() {
  const { t } = useTranslation('experience');
  const { t: tb } = useTranslation();
  const prefs = useMotionPrefs();
  const Scene = useShieldScene(prefs.three);
  const colors = useSceneColors();
  const tier = useAppStore((s) => s.deviceTier);
  // Indic scripts need more room above and below the line than the serif Latin headline
  const indic = useAppStore((s) => s.lang) !== 'en';
  const [ready, setReady] = useState(false);
  const [ref, onScreen] = useOnScreen<HTMLElement>();

  const rise = (i: number) =>
    prefs.animate
      ? {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] as const },
        }
      : {};

  return (
    <section
      ref={ref}
      aria-labelledby="landing-title"
      className="landing-hero relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden"
    >
      <div className="landing-hero-glow pointer-events-none absolute inset-0 -z-10" aria-hidden />
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <ShieldPoster faded={ready} />
        {Scene && (
          <div className={cn('absolute inset-0 transition-opacity duration-1000', ready ? 'opacity-80' : 'opacity-0')}>
            <Scene
              color={colors.line}
              frost={colors.frost}
              particles={prefs.particles ? (tier === 'high' ? 700 : 300) : 0}
              active={onScreen}
              onReady={() => setReady(true)}
            />
          </div>
        )}
      </div>
      <p className="sr-only">{t('landing.sceneAlt')}</p>

      <div className="mx-auto w-full max-w-5xl px-5 py-14 text-center sm:px-6">
        <m.div {...rise(0)} className="flex flex-col items-center gap-2">
          <p className="flex min-w-0 flex-wrap items-center gap-2.5">
            <LogoMark className="size-10" />
            <span className="min-w-0 font-serif text-2xl tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{BRAND.name}</span>
          </p>
          <p className="flex flex-wrap justify-center gap-x-3 text-sm text-text-2" aria-label={t('landing.nativeLabel')}>
            {NATIVE.map(([lang, name]) => (
              <span key={lang} lang={lang}>
                {name}
              </span>
            ))}
          </p>
        </m.div>
        <m.h1
          {...rise(1)}
          id="landing-title"
          className={cn(
            'mx-auto mt-8 max-w-4xl tracking-tight',
            indic
              ? 'text-[2.4rem] leading-[1.3] sm:text-[3.6rem] lg:text-[4.4rem]'
              : 'text-[2.9rem] leading-[1.02] sm:text-[4.5rem] lg:text-[5.5rem]',
          )}
        >
          <span className="sr-only">{t('landing.h1')}</span>
          <span aria-hidden>
            {t('landing.h1a')} <em className="text-brand italic">{t('landing.h1em')}</em> {t('landing.h1b')}
          </span>
        </m.h1>
        <m.p {...rise(2)} className="mx-auto mt-5 max-w-xl text-base text-text-2 sm:text-lg">
          {t('landing.sub')}
        </m.p>
        <m.div {...rise(3)} className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Magnetic>
            <Link to="/check" className={cn(buttonVariants({ variant: 'cyan', size: 'lg' }), 'gap-2')}>
              {t('landing.ctaCheck')}
              <ArrowRight aria-hidden />
            </Link>
          </Magnetic>
          <Link to="/case" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            <FolderSearch aria-hidden />
            {t('landing.ctaCase')}
          </Link>
        </m.div>
        <m.div {...rise(4)} className="mt-4">
          <Link
            to="/tour?start=1"
            className="inline-flex min-h-tap items-center gap-2 rounded-full px-3 text-sm text-text-2 underline-offset-4 hover:text-text hover:underline"
          >
            <Play className="size-4" aria-hidden />
            {tb('landing.tour')}
          </Link>
        </m.div>
      </div>
    </section>
  );
}

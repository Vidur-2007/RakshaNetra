import { ChevronDown, MessageCircleQuestion, Search } from 'lucide-react';
import { m } from 'motion/react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { cn } from '@/lib/utils';
import { linkBase } from './linkBase';
import { ElderToggle } from './ElderToggle';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import {
  isLearnPath,
  isModulesPath,
  LEARN,
  MODULES,
  navLabelKey,
  PRIMARY,
  type NavItem,
} from './nav';
import { isMac, usePalette } from './paletteStore';
import { SosPill } from './SosButton';
import { ThemeToggle } from './ThemeToggle';

// Ask slide-over loads on first open (§5.13)
const AskSlideOver = lazy(() => import('@/components/learn/AskSlideOver'));

function TopLink({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={item.to}
      title={t(`nav.${item.key}`)}
      className={({ isActive }) =>
        cn(
          linkBase,
          'relative px-2 whitespace-nowrap xl:px-3.5',
          isActive ? 'text-text' : 'text-text/75 hover:text-text',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            // one highlight that slides between links (reduced motion: it simply appears)
            <m.span
              layoutId="topbar-active"
              className="absolute inset-0 -z-10 rounded-full bg-overlay/8 shadow-[inset_0_-1px_0_var(--frost-line)]"
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              aria-hidden
            />
          )}
          {t(navLabelKey(item, true))}
        </>
      )}
    </NavLink>
  );
}

// Radix dropdown + floating-ui load after first paint (§7); until then the trigger
// renders as a plain button that looks the same.
const TopMenu = lazy(() => import('./TopMenu'));

function MenuFallback({ label, active }: { label: string; active: boolean }) {
  return (
    <button
      type="button"
      className={cn(linkBase, 'px-2 whitespace-nowrap xl:px-3.5', active ? 'bg-overlay/8 text-text' : 'text-text-2')}
      aria-haspopup="menu"
    >
      {label}
      <ChevronDown className="size-3.5 opacity-70" aria-hidden />
    </button>
  );
}

function LazyTopMenu(props: { label: string; items: NavItem[]; active: boolean }) {
  return (
    <Suspense fallback={<MenuFallback label={props.label} active={props.active} />}>
      <TopMenu {...props} />
    </Suspense>
  );
}

/**
 * Desktop top bar (≥ lg): the mark (and the wordmark from 1536 px) on the left, the main destinations
 * in the middle (Check, Cases, Media Lab, Voice, Rehearsal, Network, then the Learn and Modules
 * menus, SPEC_B_EXPERIENCE.md §2.4), tools and SOS on the right.
 */
export function TopBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const openPalette = usePalette((s) => s.setOpen);
  const [askOpen, setAskOpen] = useState(false);
  const [askLoaded, setAskLoaded] = useState(false);
  // below 1536px these two make room for the destinations: search stays on Ctrl/Cmd+K and Ask
  // in the Learn menu
  const iconBtn =
    'hidden 2xl:inline-flex size-10 elder:size-tap items-center justify-center rounded-full text-text/75 transition-colors hover:bg-overlay/6 hover:text-text outline-none focus-visible:outline-2 focus-visible:outline-brand';
  return (
    <header
      data-shell-header
      className="sticky top-0 z-40 hidden border-b border-glass-border bg-bg/85 backdrop-blur-xl lg:block"
    >
      <div className="mx-auto flex h-topbar max-w-[110rem] items-center gap-2 px-4 xl:gap-4 xl:px-6">
        <Logo wordmarkClassName="hidden 2xl:inline" />
        <nav
          aria-label={t('nav.main')}
          className="isolate flex min-w-0 flex-1 items-center justify-center gap-0.5"
        >
          {PRIMARY.map((item) => (
            <TopLink key={item.to} item={item} />
          ))}
          <LazyTopMenu label={t('nav.learn')} items={LEARN} active={isLearnPath(pathname)} />
          <LazyTopMenu label={t('nav.modules')} items={MODULES} active={isModulesPath(pathname)} />
        </nav>
        <div className="flex shrink-0 items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openPalette(true)}
            aria-label={t('shell.openPalette')}
            title={isMac() ? '⌘K' : 'Ctrl K'}
            className={iconBtn}
          >
            <Search className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => {
              setAskLoaded(true);
              setAskOpen(true);
            }}
            aria-label={t('ask.openPanel')}
            className={iconBtn}
          >
            <MessageCircleQuestion className="size-4" aria-hidden />
          </button>
          <LanguageSwitcher />
          <ThemeToggle />
          <ElderToggle showLabel={false} className="px-1" />
          <SosPill />
        </div>
      </div>
      {askLoaded && (
        <Suspense fallback={null}>
          <AskSlideOver open={askOpen} onOpenChange={setAskOpen} />
        </Suspense>
      )}
    </header>
  );
}

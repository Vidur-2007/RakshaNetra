import { Ellipsis } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { cn } from '@/lib/utils';
import { matchesPath, navLabelKey, PRIMARY, type NavItem } from './nav';

// The More sheet (Radix dialog) loads on first tap (§7).
const MoreSheet = lazy(() => import('./MoreSheet').then((m) => ({ default: m.MoreSheet })));

/** Tabs on the phone bar (SPEC_B_EXPERIENCE.md §2.4); everything else lives in More. */
const TAB_KEYS = ['check', 'case', 'rehearsal'] as const;

const tabBase =
  'flex min-h-tap min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-chip text-[0.7rem] font-medium leading-tight transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-brand';

function Tab({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) => cn(tabBase, isActive ? 'text-brand' : 'text-text-2 hover:text-text')}
    >
      <item.icon className="size-5" aria-hidden />
      <span className="max-w-full truncate">{t(navLabelKey(item, true))}</span>
    </NavLink>
  );
}

/** Check is the front door: its icon sits in a filled brand capsule. */
function CheckTab({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn(tabBase, 'group', isActive ? 'text-brand' : 'text-text hover:text-text')
      }
    >
      <span className="flex h-7 w-14 items-center justify-center rounded-full bg-brand text-brand-contrast shadow-glow-brand transition-transform duration-150 group-active:scale-95">
        <item.icon className="size-5" aria-hidden />
      </span>
      <span className="max-w-full truncate">{t(navLabelKey(item, true))}</span>
    </NavLink>
  );
}

/** Mobile bottom tab bar (< lg): Check, Cases, Rehearsal, More. */
export function BottomTabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreLoaded, setMoreLoaded] = useState(false);
  const tabs = TAB_KEYS.map((key) => PRIMARY.find((item) => item.key === key)).filter(
    (item): item is NavItem => item !== undefined,
  );
  const [check, ...rest] = tabs;
  const onTab = tabs.some((item) => matchesPath(pathname, item.to));
  return (
    <>
      <nav
        aria-label={t('nav.main')}
        className="glass fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] shadow-[inset_0_1px_0_var(--frost-line)] lg:hidden"
      >
        <div className="mx-auto flex h-tabbar max-w-xl items-stretch gap-1 px-2 py-1.5">
          {check && <CheckTab item={check} />}
          {rest.map((item) => (
            <Tab key={item.to} item={item} />
          ))}
          <button
            type="button"
            onClick={() => {
              setMoreLoaded(true);
              setMoreOpen(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            className={cn(
              tabBase,
              moreOpen || (!onTab && pathname !== '/') ? 'text-brand' : 'text-text-2 hover:text-text',
            )}
          >
            <Ellipsis className="size-5" aria-hidden />
            <span>{t('nav.more')}</span>
          </button>
        </div>
      </nav>
      {moreLoaded && (
        <Suspense fallback={null}>
          <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} />
        </Suspense>
      )}
    </>
  );
}

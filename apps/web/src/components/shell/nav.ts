import {
  ALargeSmall,
  BadgeCheck,
  GraduationCap,
  HandCoins,
  House,
  LayoutDashboard,
  MessageCircleQuestion,
  MessageSquareText,
  Play,
  QrCode,
  ReceiptText,
  ScanLine,
  Settings,
  Siren,
  Swords,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';
import { FEATURE_NAV } from '@/features/registry';
import type { FeatureNavItem } from '@/features/types';

export interface NavItem {
  to: string;
  /** i18n key under nav.* */
  key: string;
  icon: LucideIcon;
  /** i18n key under navDesc.*, for menus */
  descKey?: string;
  /** i18n key under navShort.*, for the top bar and the tab bar where space is tight */
  shortKey?: string;
}

/** Label for tight places (top bar, tab bar): the short form when there is one. */
export function navLabelKey(item: NavItem, short = false): string {
  return short && item.shortKey ? `navShort.${item.shortKey}` : `nav.${item.key}`;
}

/** Pages from the feature folders (docs/SPEC.md §6.4); their names and descriptions share one key. */
const fromFeatures = (group: FeatureNavItem['group']): NavItem[] =>
  FEATURE_NAV.filter((n) => n.group === group).map(({ to, key, icon }) => ({
    to,
    key,
    icon,
    descKey: key,
  }));

/** Order of the main destinations (SPEC_B_EXPERIENCE.md §2.4); pages not listed follow, in registry order. */
export const PRIMARY_ORDER = ['check', 'case', 'media', 'voice', 'rehearsal', 'graph'] as const;
const SHORT_KEYS: ReadonlySet<string> = new Set(PRIMARY_ORDER);

export function orderPrimary(items: readonly NavItem[]): NavItem[] {
  const rank = (key: string) => {
    const i = (PRIMARY_ORDER as readonly string[]).indexOf(key);
    return i === -1 ? PRIMARY_ORDER.length : i;
  };
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rank(a.item.key) - rank(b.item.key) || a.i - b.i)
    .map(({ item }) => (SHORT_KEYS.has(item.key) ? { ...item, shortKey: item.key } : item));
}

/** Feature pages that belong in the main navigation: Check, Cases, Media Lab, Voice, Rehearsal, Network. */
export const PRIMARY: NavItem[] = orderPrimary(fromFeatures('primary'));

export const HOME: NavItem = { to: '/', key: 'home', icon: House, descKey: 'home' };
export const SCAN: NavItem = { to: '/scan', key: 'scan', icon: ScanLine, descKey: 'scan' };
export const DASHBOARD: NavItem = {
  to: '/dashboard',
  key: 'dashboard',
  icon: LayoutDashboard,
  descKey: 'dashboard',
};
/** The kit's scam taxonomy (/network); "Network" in the main bar is the 3D scam network (/graph). */
export const NETWORK: NavItem = { to: '/network', key: 'taxonomy', icon: Waypoints, descKey: 'taxonomy' };

export const MODULES: NavItem[] = [
  SCAN,
  DASHBOARD,
  { to: '/modules/collect', key: 'collect', icon: HandCoins, descKey: 'collect' },
  { to: '/modules/messages', key: 'messages', icon: MessageSquareText, descKey: 'messages' },
  { to: '/modules/transactions', key: 'transactions', icon: ReceiptText, descKey: 'transactions' },
  { to: '/modules/qr-link', key: 'qrLink', icon: QrCode, descKey: 'qrLink' },
  ...fromFeatures('modules'),
];

export const LEARN: NavItem[] = [
  { to: '/learn/dojo', key: 'dojo', icon: Swords, descKey: 'dojo' },
  { to: '/learn/ask', key: 'ask', icon: MessageCircleQuestion, descKey: 'ask' },
  NETWORK,
  { to: '/proof', key: 'proof', icon: BadgeCheck, descKey: 'proof' },
  ...fromFeatures('learn'),
];

export const LEARN_TAB: NavItem = { to: '/learn/dojo', key: 'learn', icon: GraduationCap };
export const SETTINGS: NavItem = { to: '/settings', key: 'settings', icon: Settings };
export const SOS: NavItem = { to: '/sos', key: 'sos', icon: Siren };
export const TOUR: NavItem = { to: '/tour', key: 'tour', icon: Play };

/** Every destination the command palette can jump to. */
export const ALL_DESTINATIONS: NavItem[] = [
  HOME,
  ...PRIMARY,
  ...MODULES,
  ...LEARN,
  SOS,
  SETTINGS,
  TOUR,
];

export const ElderIcon = ALargeSmall;

/** Learn menu stays highlighted on any learn page, /proof, the taxonomy and the feature learn pages. */
export function isLearnPath(pathname: string): boolean {
  return (
    pathname.startsWith('/learn') ||
    pathname === '/proof' ||
    pathname === '/network' ||
    LEARN.some((item) => item.to !== '/learn/dojo' && matchesPath(pathname, item.to))
  );
}

export function isModulesPath(pathname: string): boolean {
  return pathname.startsWith('/modules') || MODULES.some((item) => matchesPath(pathname, item.to));
}

/** True on the item's page and its sub-pages (/case and /case/123), never on a longer sibling (/cases). */
export function matchesPath(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

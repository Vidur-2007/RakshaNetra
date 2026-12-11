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
}

/** Pages from the feature folders (docs/SPEC.md §6.4); their names and descriptions share one key. */
const fromFeatures = (group: FeatureNavItem['group']): NavItem[] =>
  FEATURE_NAV.filter((n) => n.group === group).map(({ to, key, icon }) => ({
    to,
    key,
    icon,
    descKey: key,
  }));

/** Feature pages that belong in the main navigation; the shell decides how to show them. */
export const PRIMARY: NavItem[] = fromFeatures('primary');

export const MODULES: NavItem[] = [
  { to: '/modules/collect', key: 'collect', icon: HandCoins, descKey: 'collect' },
  { to: '/modules/messages', key: 'messages', icon: MessageSquareText, descKey: 'messages' },
  { to: '/modules/transactions', key: 'transactions', icon: ReceiptText, descKey: 'transactions' },
  { to: '/modules/qr-link', key: 'qrLink', icon: QrCode, descKey: 'qrLink' },
  ...fromFeatures('modules'),
];

export const LEARN: NavItem[] = [
  { to: '/learn/dojo', key: 'dojo', icon: Swords, descKey: 'dojo' },
  { to: '/learn/ask', key: 'ask', icon: MessageCircleQuestion, descKey: 'ask' },
  { to: '/proof', key: 'proof', icon: BadgeCheck, descKey: 'proof' },
  ...fromFeatures('learn'),
];

export const HOME: NavItem = { to: '/', key: 'home', icon: House };
export const SCAN: NavItem = { to: '/scan', key: 'scan', icon: ScanLine };
export const DASHBOARD: NavItem = { to: '/dashboard', key: 'dashboard', icon: LayoutDashboard };
export const NETWORK: NavItem = { to: '/network', key: 'network', icon: Waypoints };
export const LEARN_TAB: NavItem = { to: '/learn/dojo', key: 'learn', icon: GraduationCap };
export const SETTINGS: NavItem = { to: '/settings', key: 'settings', icon: Settings };
export const SOS: NavItem = { to: '/sos', key: 'sos', icon: Siren };
export const TOUR: NavItem = { to: '/tour', key: 'tour', icon: Play };

/** Every destination the command palette can jump to. */
export const ALL_DESTINATIONS: NavItem[] = [
  HOME,
  ...PRIMARY,
  SCAN,
  ...MODULES,
  DASHBOARD,
  NETWORK,
  ...LEARN,
  SOS,
  SETTINGS,
  TOUR,
];

export const ElderIcon = ALargeSmall;

/** Learn tab stays highlighted on any learn page and on /proof. */
export function isLearnPath(pathname: string): boolean {
  return pathname.startsWith('/learn') || pathname === '/proof';
}

export function isModulesPath(pathname: string): boolean {
  return pathname.startsWith('/modules');
}

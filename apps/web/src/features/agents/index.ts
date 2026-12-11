import { createElement, lazy } from 'react';
import type { RouteObject } from 'react-router';
import { BadgeIndianRupee, FolderSearch, MailCheck, PackageSearch } from 'lucide-react';
import type { FeatureNavItem } from '../types';

// Owned by Laptop A. One lazy chunk per page; this file loads with the first page, so keep it light.
const Placeholder = lazy(() => import('./pages/Placeholder'));
const soon = (navKey: string) => createElement(Placeholder, { navKey });

export const routes: RouteObject[] = [
  { path: 'case', element: soon('case') },
  { path: 'case/new', element: soon('case') },
  { path: 'case/:id', element: soon('case') },
  { path: 'payment', element: soon('payment') },
  { path: 'payment/:id', element: soon('payment') },
  { path: 'modules/email-auth', element: soon('emailAuth') },
  { path: 'modules/apk', element: soon('apk') },
];

export const nav: FeatureNavItem[] = [
  { to: '/case', key: 'case', icon: FolderSearch, group: 'primary' },
  { to: '/payment', key: 'payment', icon: BadgeIndianRupee, group: 'modules' },
  { to: '/modules/email-auth', key: 'emailAuth', icon: MailCheck, group: 'modules' },
  { to: '/modules/apk', key: 'apk', icon: PackageSearch, group: 'modules' },
];

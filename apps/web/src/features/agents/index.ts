import { createElement, lazy } from 'react';
import type { RouteObject } from 'react-router';
import { BadgeIndianRupee, FolderSearch, MailCheck, PackageSearch } from 'lucide-react';
import type { FeatureNavItem } from '../types';

// Owned by Laptop A. One lazy chunk per page; this file loads with the first page, so keep it light.
const CaseListPage = lazy(() => import('./pages/CaseListPage'));
const CaseNewPage = lazy(() => import('./pages/CaseNewPage'));
const CasePage = lazy(() => import('./pages/CasePage'));
const PaymentPage = lazy(() => import('./pages/PaymentPage'));
const PaymentReportPage = lazy(() => import('./pages/PaymentReportPage'));
const EmailAuthPage = lazy(() => import('./pages/EmailAuthPage'));
const Placeholder = lazy(() => import('./pages/Placeholder'));
const soon = (navKey: string) => createElement(Placeholder, { navKey });

export const routes: RouteObject[] = [
  { path: 'case', element: createElement(CaseListPage) },
  { path: 'case/new', element: createElement(CaseNewPage) },
  { path: 'case/:id', element: createElement(CasePage) },
  { path: 'payment', element: createElement(PaymentPage) },
  { path: 'payment/:id', element: createElement(PaymentReportPage) },
  { path: 'modules/email-auth', element: createElement(EmailAuthPage) },
  { path: 'modules/apk', element: soon('apk') },
];

export const nav: FeatureNavItem[] = [
  { to: '/case', key: 'case', icon: FolderSearch, group: 'primary' },
  { to: '/payment', key: 'payment', icon: BadgeIndianRupee, group: 'modules' },
  { to: '/modules/email-auth', key: 'emailAuth', icon: MailCheck, group: 'modules' },
  { to: '/modules/apk', key: 'apk', icon: PackageSearch, group: 'modules' },
];

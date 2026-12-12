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
const ApkPage = lazy(() => import('./pages/ApkPage'));
const RobustnessPage = lazy(() => import('./pages/RobustnessPage'));
const CallerPage = lazy(() => import('./pages/CallerPage'));
const VerifyPackPage = lazy(() => import('./pages/VerifyPackPage'));
const LookalikesPage = lazy(() => import('./pages/LookalikesPage'));
const SmsTriagePage = lazy(() => import('./pages/SmsTriagePage'));
const OfficePage = lazy(() => import('./pages/OfficePage'));
const RecoveryPage = lazy(() => import('./pages/RecoveryPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const CheckupPage = lazy(() => import('./pages/CheckupPage'));
const AiLabelPage = lazy(() => import('./pages/AiLabelPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));

export const routes: RouteObject[] = [
  {
    path: 'case',
    children: [
      { index: true, element: createElement(CaseListPage) },
      // /case/robustness, linked from the Tools section on /case and not from the menus, whose
      // labels are Laptop B's. A child of /case because the frozen ROUTE_PATHS lists /case only.
      { path: 'robustness', element: createElement(RobustnessPage) },
      { path: 'caller', element: createElement(CallerPage) },
      { path: 'verify-pack', element: createElement(VerifyPackPage) },
      { path: 'lookalikes', element: createElement(LookalikesPage) },
      { path: 'sms-triage', element: createElement(SmsTriagePage) },
      { path: 'office', element: createElement(OfficePage) },
      { path: 'recovery', element: createElement(RecoveryPage) },
      { path: 'profile', element: createElement(ProfilePage) },
      { path: 'checkup', element: createElement(CheckupPage) },
      { path: 'ai-label', element: createElement(AiLabelPage) },
      { path: 'alerts', element: createElement(AlertsPage) },
    ],
  },
  { path: 'case/new', element: createElement(CaseNewPage) },
  { path: 'case/:id', element: createElement(CasePage) },
  { path: 'payment', element: createElement(PaymentPage) },
  { path: 'payment/:id', element: createElement(PaymentReportPage) },
  { path: 'modules/email-auth', element: createElement(EmailAuthPage) },
  { path: 'modules/apk', element: createElement(ApkPage) },
];

export const nav: FeatureNavItem[] = [
  { to: '/case', key: 'case', icon: FolderSearch, group: 'primary' },
  { to: '/payment', key: 'payment', icon: BadgeIndianRupee, group: 'modules' },
  { to: '/modules/email-auth', key: 'emailAuth', icon: MailCheck, group: 'modules' },
  { to: '/modules/apk', key: 'apk', icon: PackageSearch, group: 'modules' },
];

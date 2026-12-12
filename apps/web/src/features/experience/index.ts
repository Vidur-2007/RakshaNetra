import { createElement, lazy } from 'react';
import type { RouteObject } from 'react-router';
import { Drama, HeartHandshake, Orbit, ScanSearch } from 'lucide-react';
import type { FeatureNavItem } from '../types';

// Owned by Laptop B. One lazy chunk per page; this file loads with the first page, so keep it light.
const Placeholder = lazy(() => import('./pages/Placeholder'));
const CheckPage = lazy(() => import('./pages/CheckPage'));
const RehearsalListPage = lazy(() => import('./pages/RehearsalListPage'));
const RehearsalSessionPage = lazy(() => import('./pages/RehearsalSessionPage'));
const GraphPage = lazy(() => import('./pages/GraphPage'));
const soon = (navKey: string) => createElement(Placeholder, { navKey });

export const routes: RouteObject[] = [
  { path: 'check', element: createElement(CheckPage) },
  { path: 'rehearsal', element: createElement(RehearsalListPage) },
  { path: 'rehearsal/:id', element: createElement(RehearsalSessionPage) },
  { path: 'graph', element: createElement(GraphPage) },
  { path: 'guardian', element: soon('guardian') },
];

export const nav: FeatureNavItem[] = [
  { to: '/check', key: 'check', icon: ScanSearch, group: 'primary' },
  { to: '/rehearsal', key: 'rehearsal', icon: Drama, group: 'primary' },
  { to: '/graph', key: 'graph', icon: Orbit, group: 'primary' },
  { to: '/guardian', key: 'guardian', icon: HeartHandshake, group: 'learn' },
];

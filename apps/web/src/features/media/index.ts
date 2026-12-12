import { createElement, lazy } from 'react';
import type { RouteObject } from 'react-router';
import { AudioLines, Images } from 'lucide-react';
import type { FeatureNavItem } from '../types';

// Owned by Laptop C. One lazy chunk per page; this file loads with the first page, so keep it light.
const Placeholder = lazy(() => import('./pages/Placeholder'));
const soon = (navKey: string) => createElement(Placeholder, { navKey });

// Phase 1 verification harness (docs/progress/c.md); replaced by the real Media Lab in Phase 2.
const MediaDevHarness = lazy(() => import('./pages/MediaDevHarness'));

export const routes: RouteObject[] = [
  { path: 'media', element: createElement(MediaDevHarness) },
  { path: 'media/:id', element: soon('media') },
  { path: 'voice', element: soon('voice') },
  { path: 'voice/:id', element: soon('voice') },
];

export const nav: FeatureNavItem[] = [
  { to: '/media', key: 'media', icon: Images, group: 'primary' },
  { to: '/voice', key: 'voice', icon: AudioLines, group: 'primary' },
];

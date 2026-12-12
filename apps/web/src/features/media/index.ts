import { createElement, lazy } from 'react';
import type { RouteObject } from 'react-router';
import { AudioLines, Images } from 'lucide-react';
import type { FeatureNavItem } from '../types';

// Owned by Laptop C. One lazy chunk per page; this file loads with the first page, so keep it light.
const MediaLabPage = lazy(() => import('./pages/MediaLabPage'));
const MediaReportPage = lazy(() => import('./pages/MediaReportPage'));
const VoicePage = lazy(() => import('./pages/VoicePage'));
const VoiceReportPage = lazy(() => import('./pages/VoiceReportPage'));

export const routes: RouteObject[] = [
  { path: 'media', element: createElement(MediaLabPage) },
  { path: 'media/:id', element: createElement(MediaReportPage) },
  { path: 'voice', element: createElement(VoicePage) },
  { path: 'voice/:id', element: createElement(VoiceReportPage) },
];

export const nav: FeatureNavItem[] = [
  { to: '/media', key: 'media', icon: Images, group: 'primary' },
  { to: '/voice', key: 'voice', icon: AudioLines, group: 'primary' },
];

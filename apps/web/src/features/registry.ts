/**
 * Routes and navigation from the three feature folders. Frozen: add pages in your own
 * features/<folder>/index.ts (docs/SPEC.md §6.4). Loaded with the first page, so those index files
 * must stay light: lazy pages only, no heavy imports.
 */
import type { RouteObject } from 'react-router';
import * as agents from './agents';
import * as experience from './experience';
import * as media from './media';
import type { FeatureNavItem } from './types';

const FEATURES = [experience, agents, media];

export const FEATURE_ROUTES: RouteObject[] = FEATURES.flatMap((f) => f.routes);
export const FEATURE_NAV: FeatureNavItem[] = FEATURES.flatMap((f) => f.nav);

import type { LucideIcon } from 'lucide-react';

/** A navigation entry a feature folder contributes (docs/SPEC.md §8.3). */
export interface FeatureNavItem {
  to: string;
  /** i18n key under nav.* and navDesc.* in the base locales */
  key: string;
  icon: LucideIcon;
  group: 'modules' | 'learn' | 'primary';
}

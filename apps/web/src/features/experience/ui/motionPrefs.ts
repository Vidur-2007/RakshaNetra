import { useReducedMotionConfig } from 'motion/react';
import type { DeviceTier } from '@/lib/deviceTier';
import { TIER_SETTINGS } from '@/lib/deviceTier';
import { useAppStore } from '@/lib/store';

/** Which decorative motion a screen may use (SPEC_B_EXPERIENCE.md §2.2). */
export interface MotionPrefs {
  /** any decorative motion at all (tickers count up, cards enter with a stagger) */
  animate: boolean;
  /** cursor-driven effects: magnetic buttons, cursor light */
  pointer: boolean;
  /** CSS 3D hover tilt on cards (high tier only, kit TIER_SETTINGS.tilt) */
  tilt: boolean;
  /** drifting particles and Three.js scenes: never on low tier */
  particles: boolean;
  three: boolean;
}

export interface MotionInput {
  tier: DeviceTier;
  reducedMotion: boolean;
  /** Elder mode turns decorative motion off (globals.css .decorative-motion) */
  elder?: boolean;
}

/** Pure decision, so the tier and reduced-motion switches are tested without a browser. */
export function motionPrefs({ tier, reducedMotion, elder = false }: MotionInput): MotionPrefs {
  if (reducedMotion || elder) {
    return { animate: false, pointer: false, tilt: false, particles: false, three: false };
  }
  const low = tier === 'low';
  return {
    animate: true,
    pointer: !low,
    tilt: TIER_SETTINGS[tier].tilt,
    particles: !low,
    three: !low,
  };
}

/** Motion prefs for the current device: kit device tier, the user's reduced-motion setting, Elder mode. */
export function useMotionPrefs(): MotionPrefs {
  const tier = useAppStore((s) => s.deviceTier);
  const elder = useAppStore((s) => s.elderMode);
  const reducedMotion = useReducedMotionConfig() ?? false;
  return motionPrefs({ tier, reducedMotion, elder });
}

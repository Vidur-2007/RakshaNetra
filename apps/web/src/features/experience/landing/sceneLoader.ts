/**
 * The only door to the 3D hero. three and @react-three/fiber load through this dynamic import,
 * after first paint and idle, and only when the device may run them.
 */
import { useEffect, useState, type ComponentType } from 'react';
import type { ShieldSceneProps } from './ShieldScene';

export const loadShieldScene = (): Promise<{ default: ComponentType<ShieldSceneProps> }> =>
  import('./ShieldScene');

export function hasWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Pure decision: motion prefs say 3D is allowed, and the browser has WebGL. */
export function canMountScene({ three, webgl }: { three: boolean; webgl: boolean }): boolean {
  return three && webgl;
}

/** Wait for first paint, then idle (with a cap), then call `fn`. Returns a cancel function. */
export function afterIdle(fn: () => void, timeoutMs = 1500): () => void {
  let idle = 0;
  let raf = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ric = typeof window !== 'undefined' ? window.requestIdleCallback : undefined;
  raf = requestAnimationFrame(() => {
    if (ric) idle = ric(fn, { timeout: timeoutMs });
    else timer = setTimeout(fn, 200);
  });
  return () => {
    cancelAnimationFrame(raf);
    if (idle) window.cancelIdleCallback?.(idle);
    if (timer) clearTimeout(timer);
  };
}

/** The scene component once loaded, or null (not allowed, not loaded yet, or failed). */
export function useShieldScene(allowed: boolean): ComponentType<ShieldSceneProps> | null {
  const [Scene, setScene] = useState<ComponentType<ShieldSceneProps> | null>(null);
  useEffect(() => {
    if (!allowed || !canMountScene({ three: true, webgl: hasWebGL() })) return;
    let live = true;
    const cancel = afterIdle(() => {
      loadShieldScene()
        .then((mod) => {
          if (live) setScene(() => mod.default);
        })
        .catch(() => undefined); // the poster stays
    });
    return () => {
      live = false;
      cancel();
    };
  }, [allowed]);
  return Scene;
}

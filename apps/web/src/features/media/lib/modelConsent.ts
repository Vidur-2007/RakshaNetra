import { safeLocalStorage } from '@/lib/safeStorage';

// Remembers the one-time "download the on-device model" choice (SPEC_C_MEDIA.md §3.5).
const KEY = 'akshi:media:modelConsent';

export function hasModelConsent(): boolean {
  return safeLocalStorage.getItem(KEY) === '1';
}

export function setModelConsent(on: boolean): void {
  if (on) safeLocalStorage.setItem(KEY, '1');
  else safeLocalStorage.removeItem(KEY);
}

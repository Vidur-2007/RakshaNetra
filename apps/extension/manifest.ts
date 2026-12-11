import { BRAND } from '../../packages/contracts/src/brand';

/** Manifest V3, generated at build time so the product name stays in brand.ts. */
export function manifest(): chrome.runtime.ManifestV3 {
  return {
    manifest_version: 3,
    name: BRAND.name,
    description: BRAND.tagline,
    version: '0.1.0',
    permissions: ['contextMenus', 'storage'],
    background: { service_worker: 'background.js', type: 'module' },
    action: { default_title: BRAND.name, default_popup: 'src/popup.html' },
  };
}

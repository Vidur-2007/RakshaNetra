import { BRAND } from '../../packages/contracts/src/brand';

const CONTENT_SITES = ['https://web.whatsapp.com/*', 'https://mail.google.com/*'];

/** Manifest V3, generated at build time so the product name stays in brand.ts (SPEC_C_MEDIA.md §7). */
export function manifest(): chrome.runtime.ManifestV3 {
  return {
    manifest_version: 3,
    name: BRAND.name,
    description: BRAND.tagline,
    version: '0.1.0',
    permissions: ['contextMenus', 'storage', 'activeTab'],
    host_permissions: CONTENT_SITES,
    background: { service_worker: 'background.js', type: 'module' },
    action: { default_title: BRAND.name, default_popup: 'src/popup.html', default_icon: 'icons/icon-128.png' },
    icons: { '128': 'icons/icon-128.png' },
    content_scripts: [
      {
        matches: CONTENT_SITES,
        js: ['content.js'],
        run_at: 'document_idle',
      },
    ],
  };
}

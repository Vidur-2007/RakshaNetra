// Background service worker (SPEC_C_MEDIA.md §7). Module context: real imports are fine here —
// only content.ts (built separately as an IIFE, see vite.config.ts) cannot use them.
import { BRAND } from '@akshi/contracts';

const APP_ORIGIN: string = import.meta.env.VITE_APP_ORIGIN ?? 'http://localhost:5173';

const MENU_TEXT = 'akshi-check-text';
const MENU_LINK = 'akshi-check-link';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_TEXT,
    title: `Check this text with ${BRAND.name}`,
    contexts: ['selection'],
  });
  chrome.contextMenus.create({
    id: MENU_LINK,
    title: `Check this link with ${BRAND.name}`,
    contexts: ['link'],
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === MENU_TEXT && info.selectionText) {
    const url = new URL('/check', APP_ORIGIN);
    url.searchParams.set('text', info.selectionText);
    void chrome.tabs.create({ url: url.toString() });
    return;
  }
  if (info.menuItemId === MENU_LINK && info.linkUrl) {
    const url = new URL('/check', APP_ORIGIN);
    url.searchParams.set('url', info.linkUrl);
    void chrome.tabs.create({ url: url.toString() });
  }
});

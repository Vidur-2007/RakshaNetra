// Renders the favicon and the PWA icons from the logo mark (components/shell/logoPaths.ts) with
// Playwright's Chromium, so the icons match the in-app SVG exactly.
// Usage: node apps/web/scripts/make-icons.mjs   → apps/web/public/favicon.svg, public/icons/*.png
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(WEB, 'public', 'icons');

// Read the two paths from the TS module, so there is one source for the shape.
const src = fs.readFileSync(path.join(WEB, 'src/components/shell/logoPaths.ts'), 'utf8');
const pathOf = (name) => {
  const m = src.match(new RegExp(`${name}\\s*=\\s*'([^']+)'`, 's'));
  if (!m) throw new Error(`${name} not found in logoPaths.ts`);
  return m[1];
};
const SHIELD = pathOf('SHIELD_PATH');
const EYE = pathOf('EYE_PATH');

const BG = '#05070B';
const SURFACE = '#0B1018';
const BRAND = '#3DE0FF';
const FROST = '#CFE9FF';

/** The mark in a 32-unit box; `inset` shrinks it inside the box (maskable icons need a safe zone). */
function markSvg({ size, inset = 0, background = null }) {
  const s = 1 - inset * 2;
  const t = 16 - 16 * s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}" fill="none">${
    background ? `<rect width="32" height="32" fill="${background}"/>` : ''
  }<g transform="translate(${t} ${t}) scale(${s})"><path d="${SHIELD}" fill="${SURFACE}" stroke="${BRAND}" stroke-width="1.9" stroke-linejoin="round"/><path d="${SHIELD}" transform="translate(16 16) scale(0.86) translate(-16 -16)" stroke="${FROST}" stroke-opacity="0.45" stroke-width="0.7" stroke-linejoin="round"/><path d="${EYE}" stroke="${BRAND}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="16" cy="16.1" r="3.3" stroke="${BRAND}" stroke-width="1.1"/><circle cx="16" cy="16.1" r="1.6" fill="${BRAND}"/><circle cx="17.25" cy="14.85" r="0.65" fill="${FROST}"/></g></svg>`;
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(WEB, 'public', 'favicon.svg'), markSvg({ size: 32 }) + '\n');

const ICONS = [
  ['icon-192.png', 192, 0.08],
  ['icon-512.png', 512, 0.08],
  ['icon-maskable-512.png', 512, 0.2],
  ['apple-touch-icon.png', 180, 0.1],
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [name, size, inset] of ICONS) {
    await page.setViewportSize({ width: size, height: size });
    // opaque: install icons get the app background behind the mark
    await page.setContent(
      `<html><body style="margin:0;background:${BG}">${markSvg({ size, inset, background: BG })}</body></html>`,
    );
    const file = path.join(OUT, name);
    await page.locator('svg').screenshot({ path: file, omitBackground: false });
    console.log(name, fs.statSync(file).size, 'bytes');
  }
} finally {
  await browser.close();
}

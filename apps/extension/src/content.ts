// Content script (SPEC_C_MEDIA.md §7), web.whatsapp.com and mail.google.com only (manifest.ts).
// Real `import` here is fine in source — built separately as a self-contained IIFE
// (vite.config.ts), so the shipped content.js has no import/export statements at all, which is
// what a non-module MV3 content script needs. Nothing here ever leaves the browser: the link
// check is entirely local (`expand: false, domainAge: false`), no network, no extension messaging.
import { inspectUrl } from '@akshi/engine';

const RISK_SUSPICIOUS = 40;
const RISK_SCAM = 70;
const MARK = 'data-akshi-checked';
const processed = new WeakSet<HTMLAnchorElement>();

function dotColor(risk: number): string {
  return risk >= RISK_SCAM ? '#ff3b5c' : '#f5a524';
}

async function markLink(a: HTMLAnchorElement): Promise<void> {
  if (processed.has(a) || a.hasAttribute(MARK)) return;
  processed.add(a);
  a.setAttribute(MARK, '1');

  const href = a.href;
  if (!/^https?:\/\//i.test(href)) return;

  let risk: number;
  let note: string;
  try {
    const finding = await inspectUrl(href, { expand: false, domainAge: false });
    risk = finding.risk;
    note = finding.lookalikeOf
      ? `Possibly imitating ${finding.lookalikeOf}`
      : `Risk score ${finding.risk}/100`;
  } catch {
    return;
  }
  if (risk < RISK_SUSPICIOUS) return;

  const dot = document.createElement('span');
  dot.textContent = '●';
  dot.title = `RakshaNetra: ${note}. This link was checked only in your browser.`;
  dot.setAttribute('aria-label', dot.title);
  dot.style.color = dotColor(risk);
  dot.style.fontSize = '10px';
  dot.style.marginLeft = '3px';
  dot.style.cursor = 'help';
  dot.style.display = 'inline-block';
  a.insertAdjacentElement('afterend', dot);
}

function scan(root: ParentNode): void {
  for (const a of root.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    if (!a.hasAttribute(MARK)) void markLink(a);
  }
}

let scheduled = false;
function scheduleScan(): void {
  if (scheduled) return;
  scheduled = true;
  const run = () => {
    scheduled = false;
    scan(document.body);
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 2000 });
  else setTimeout(run, 300);
}

scheduleScan();
new MutationObserver(scheduleScan).observe(document.body, { childList: true, subtree: true });

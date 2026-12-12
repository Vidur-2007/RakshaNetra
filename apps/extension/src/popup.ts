// Popup (SPEC_C_MEDIA.md §7): an instant, rules-only, offline result from the engine's scoreLive.
import { BRAND } from '@akshi/contracts';
import { createLiveListener, scoreLive } from '@akshi/engine';

const APP_ORIGIN: string = import.meta.env.VITE_APP_ORIGIN ?? 'http://localhost:5173';

document.title = BRAND.name;
const heading = document.getElementById('name');
if (heading) heading.textContent = BRAND.name;

const input = document.getElementById('input') as HTMLTextAreaElement;
const result = document.getElementById('result') as HTMLParagraphElement;
const fullCheckButton = document.getElementById('full-check') as HTMLButtonElement;

// Starts the (one-time) lexicon/strings load for 'en' in the background; scoreLive below uses
// whatever has loaded so far on each call, same as the kit's own live-listen flow does.
createLiveListener('en');

function render(): void {
  const text = input.value.trim();
  if (!text) {
    result.hidden = true;
    result.removeAttribute('data-verdict');
    return;
  }
  const score = scoreLive(text, 'en');
  result.hidden = false;
  result.dataset.verdict = score.verdict;
  result.textContent = `${verdictLabel(score.verdict)} · risk ${score.riskScore}/100`;
}

function verdictLabel(verdict: ReturnType<typeof scoreLive>['verdict']): string {
  switch (verdict) {
    case 'scam':
      return 'Scam';
    case 'suspicious':
      return 'Suspicious';
    default:
      return 'No warning signs found';
  }
}

input.addEventListener('input', render);

fullCheckButton.addEventListener('click', () => {
  const text = input.value.trim();
  const url = new URL('/check', APP_ORIGIN);
  if (text) url.searchParams.set('text', text);
  void chrome.tabs.create({ url: url.toString() });
});

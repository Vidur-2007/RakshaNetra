/**
 * Laptop B smoke tests (SPEC_B_EXPERIENCE.md §8): landing, /check, /rehearsal, /graph and
 * /guardian on every project, axe on B's pages (desktop Chrome), and no sideways scroll at
 * 360, 768 and 1280 px.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { EN, KYC_TEXT, verdictWord } from './helpers';

test('landing: the hero shows and "Check something" opens /check', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Check something' }).first().click();
  await expect(page).toHaveURL(/\/check$/);
});

test('/check: a pasted scam runs the scan and shows the verdict', async ({ page }) => {
  await page.goto('/check');
  await page.getByLabel(EN.checkInput).fill(KYC_TEXT);
  await page.getByRole('button', { name: 'Check it' }).click();
  await page.waitForURL(/\/scan\/[^/]+$/);
  await expect(verdictWord(page)).toHaveText(EN.scam);
});

test('/rehearsal: offline practice runs and paying ends in "You gave in"', async ({ page }) => {
  // No API under vite preview, so the scripted offline practice takes over.
  await page.route('**/api/rehearsal', (r) => r.abort());
  await page.goto('/rehearsal');
  await page.getByRole('link', { name: /Start practice/ }).first().click();
  await expect(page).toHaveURL(/\/rehearsal\/[a-z_]+$/);
  const reply = page.getByLabel('Your reply');
  await expect(reply).toBeEnabled({ timeout: 10_000 });
  await reply.fill('ok I paid the money');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Offline practice').first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('You gave in').first()).toBeVisible({ timeout: 10_000 });
});

test('/graph: the network renders and ?case= focuses the case', async ({ page }) => {
  await page.goto('/graph');
  await expect(page.getByText('Sample data').first()).toBeVisible();
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  await page.goto('/graph?case=fx-case-digital-arrest');
  await expect(page.getByText('Showing the cluster around this case.')).toBeVisible({ timeout: 20_000 });
});

test('/guardian: a saved safe word is masked until revealed', async ({ page }) => {
  await page.goto('/guardian');
  await page.getByLabel('Safe word', { exact: true }).fill('mango-lassi');
  await page.getByRole('button', { name: 'Save word' }).click();
  await expect(page.getByText('mango-lassi')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reveal' }).click();
  await expect(page.getByText('mango-lassi')).toBeVisible();
});

const B_PAGES = ['/', '/check', '/rehearsal', '/rehearsal/digital_arrest', '/graph', '/guardian', '/dashboard'];

async function settle(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
  await page.waitForTimeout(600);
}

test.describe('B pages: axe and layout', () => {
  test('axe: no serious or critical issues in light and dark', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chrome', 'desktop Chrome only');
    test.setTimeout(120_000);
    await page.route('**/api/rehearsal', (r) => r.abort());
    const problems: string[] = [];
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      for (const path of B_PAGES) {
        await settle(page, path);
        const r = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .exclude('canvas')
          .analyze();
        for (const v of r.violations) {
          if (v.impact !== 'serious' && v.impact !== 'critical') continue;
          problems.push(
            `${theme} ${path}: ${v.id} — ${v.nodes
              .slice(0, 3)
              .map((n) => n.target.join(' '))
              .join(' | ')}`,
          );
        }
      }
    }
    expect(problems).toEqual([]);
  });

  test('no sideways scroll at 360, 768 and 1280 px, and at 200% text on a phone', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chrome', 'desktop Chrome only');
    test.setTimeout(120_000);
    await page.route('**/api/rehearsal', (r) => r.abort());
    const wide: string[] = [];
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of B_PAGES) {
        await settle(page, path);
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        if (over > 1) wide.push(`${width}px ${path}: ${over}px too wide`);
      }
    }
    await page.setViewportSize({ width: 360, height: 780 });
    for (const path of B_PAGES) {
      await settle(page, path);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.waitForTimeout(400);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (over > 1) wide.push(`360px 200% text ${path}: ${over}px too wide`);
    }
    expect(wide).toEqual([]);
  });

  test('tap targets on B pages are at least 24 px (WCAG 2.5.8) at 360 px', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chrome', 'desktop Chrome only');
    test.setTimeout(120_000);
    await page.route('**/api/rehearsal', (r) => r.abort());
    await page.setViewportSize({ width: 360, height: 800 });
    const small: string[] = [];
    for (const path of B_PAGES) {
      await settle(page, path);
      const found = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('main button, main a[href], main input, main select')]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return false;
            // Links inside running text are exempt from 2.5.8.
            if (el.tagName === 'A' && el.closest('p') && getComputedStyle(el).display === 'inline') return false;
            if (el.closest('.sr-only')) return false;
            return r.width < 24 || r.height < 24;
          })
          .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 30)}"`),
      );
      for (const f of found) small.push(`${path}: ${f}`);
    }
    expect(small).toEqual([]);
  });
});

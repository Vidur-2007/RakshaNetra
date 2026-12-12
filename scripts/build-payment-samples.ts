/**
 * Renders the four made-up SamplePay receipts for /payment (docs/SPEC_A_AGENTS.md §7.5) from
 * data/payments/receipt.html into apps/web/public/samples/payments/, with a samples.json.
 * Run: npx tsx scripts/build-payment-samples.ts   (outputs are committed; needs Playwright's
 * Chromium, as the e2e tests do)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type * as Playwright from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'apps/web/public/samples/payments');
// Playwright belongs to the web app's e2e tests
const { chromium } = createRequire(join(root, 'apps/web/package.json'))(
  '@playwright/test',
) as typeof Playwright;

const GENUINE = {
  headline: 'Payment successful',
  amount: '₹500',
  payee: 'Asha General Store',
  payeeUpi: 'asha.store@samplepay',
  payer: 'Ravi Sample',
  datetime: '10 Dec 2026, 09:41 pm',
  utr: '000012345678',
  status: 'Completed',
};
type Fields = typeof GENUINE;

const SAMPLES: { id: string; description: string; fields: Fields; editedFrom?: Fields }[] = [
  {
    id: 'genuine',
    description: 'A complete receipt in which everything agrees.',
    fields: GENUINE,
  },
  {
    id: 'edited-amount',
    description:
      'The amount was ₹500. ₹5,000 was pasted over it in a slightly different weight and place, and that area was compressed again.',
    fields: { ...GENUINE, amount: '₹5,000' },
    editedFrom: GENUINE,
  },
  {
    id: 'pending-shown-as-paid',
    description: 'The large heading says paid, but the status further down is still pending.',
    fields: { ...GENUINE, headline: 'Paid', amount: '₹2,400', status: 'Pending with the bank' },
  },
  {
    id: 'bad-utr',
    description: 'The reference number has 11 digits. UPI references have 12.',
    fields: { ...GENUINE, amount: '₹1,250', utr: '00001234567' },
  },
];

const SCALE = 2;
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 760 },
  deviceScaleFactor: SCALE,
});
await page.goto(new URL('../data/payments/receipt.html', import.meta.url).href);

/** Calls a function of the template. Passed as text, so this file needs no browser types. */
const inPage = (name: 'fill' | 'paste', ...args: unknown[]): Promise<unknown> =>
  page.evaluate(`${name}(${args.map((a) => JSON.stringify(a)).join(', ')})`);

/** Pastes a recompressed picture of the new amount over the original screenshot. */
async function forge(original: Fields, changed: Fields): Promise<Buffer> {
  await inPage('fill', original, false);
  const base = await page.screenshot({ type: 'png' });
  await inPage('fill', changed, true);
  const box = await page.locator('.amount').boundingBox();
  if (!box) throw new Error('the amount is not on the page');
  // only as wide as the digits, so the patch covers the amount and not the empty card
  const clip = { x: Math.floor(box.x) - 6, y: Math.floor(box.y) - 2, width: 200, height: 62 };
  const patch = await page.screenshot({ type: 'jpeg', quality: 55, clip });
  const png = await inPage(
    'paste',
    `data:image/png;base64,${base.toString('base64')}`,
    `data:image/jpeg;base64,${patch.toString('base64')}`,
    clip.x * SCALE,
    clip.y * SCALE,
  );
  return Buffer.from(String(png), 'base64');
}

mkdirSync(out, { recursive: true });
for (const { id, fields, editedFrom } of SAMPLES) {
  let png: Buffer;
  if (editedFrom) png = await forge(editedFrom, fields);
  else {
    await inPage('fill', fields, false);
    png = await page.screenshot({ type: 'png' });
  }
  writeFileSync(join(out, `${id}.png`), png);
  console.log(`${id}.png  ${(png.length / 1024).toFixed(0)} KB`);
}
await browser.close();

writeFileSync(
  join(out, 'samples.json'),
  `${JSON.stringify(
    {
      note: 'Made-up receipts for a made-up app. No real person, account or payment.',
      samples: SAMPLES.map(({ id, description, fields }) => ({
        id,
        file: `${id}.png`,
        description,
        fields,
      })),
    },
    null,
    2,
  )}\n`,
);

import { BRAND, CaseFileSchema, sha256Hex, type CaseFile } from '@akshi/contracts';
import arrestJson from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { render, screen, within } from '@testing-library/react';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { routes } from './index';
import type * as Runs from './case/runs';
import { checkPackFile, PackResult } from './pages/VerifyPackPage';

const stored = new Map<string, Blob>();
vi.mock('./case/runs', async (orig) => ({
  ...(await orig<typeof Runs>()),
  readBlob: async (id: string) => stored.get(id) ?? null,
}));
const { makeEvidencePack } = await import('./case/pack');

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en' }));

async function caseWithFiles(): Promise<CaseFile> {
  const base = CaseFileSchema.parse(arrestJson);
  const text = 'CBI notice: a case is registered on your Aadhaar.';
  const e = { ...base.inputs[0]!, sha256: await sha256Hex(text), sizeBytes: text.length };
  stored.set(e.id, new Blob([text]));
  return { ...base, inputs: [e, base.inputs[1]!] };
}

describe('evidence pack on the web', () => {
  it('is reached from the Tools section on /case', async () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/case'] })} />);
    const tools = await screen.findByRole('region', { name: 'Tools' }, { timeout: 10_000 });
    const link = within(tools).getByRole('link', { name: /Verify an evidence pack/ });
    expect(link.getAttribute('href')).toBe('/case/verify-pack');
  });

  it('builds a pack from stored originals that verifies, and shows a changed file', async () => {
    const c = await caseWithFiles();
    const { zip, name, included } = await makeEvidencePack(c, 'en');
    expect(name).toBe(`${BRAND.shortName.toLowerCase()}-evidence-${c.id.slice(0, 8)}.zip`);
    expect(included).toBe(1);
    const good = await checkPackFile(new Blob([zip as Uint8Array<ArrayBuffer>]));
    expect(good.ok).toBe(true);
    const { unmount } = render(<PackResult check={good} name="pack.zip" />);
    expect(screen.getByTestId('pack-result').textContent).toMatch(/Every file matches/);
    unmount();

    const files = unzipSync(zip);
    const path = Object.keys(files).find((p) => p.startsWith('evidence/'))!;
    files[path] = strToU8('CBI notice: pay now.');
    const bad = await checkPackFile(new Blob([zipSync(files) as Uint8Array<ArrayBuffer>]));
    render(<PackResult check={bad} name="pack.zip" />);
    const result = screen.getByTestId('pack-result');
    expect(result.textContent).toMatch(/Something in this pack has changed/);
    expect(within(result).getByText('Changed')).toBeTruthy();
    expect(within(result).getByText('Not included')).toBeTruthy();
  });

  it('says plainly when a file is not a pack', async () => {
    const check = await checkPackFile(new Blob(['hello']));
    render(<PackResult check={check} name="notes.txt" />);
    expect(screen.getByTestId('pack-result').textContent).toBe('notes.txt is not a ZIP file.');
  });
});

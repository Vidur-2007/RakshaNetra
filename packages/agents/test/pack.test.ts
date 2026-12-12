import { CaseFileSchema, sha256Hex, type CaseFile } from '@akshi/contracts';
import arrestJson from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildEvidencePack, safeName, verifyEvidencePack } from '../src/pack';

const NOW = new Date('2026-12-12T10:00:00.000Z');
const enc = (s: string) => new TextEncoder().encode(s);

async function fixture() {
  const base = CaseFileSchema.parse(arrestJson);
  const bytes = [
    enc('CBI notice: a money laundering case is registered on your Aadhaar.'),
    new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]),
    new Uint8Array([0x4f, 0x67, 0x67, 0x53, 9, 9]),
  ];
  const inputs = await Promise.all(
    base.inputs.slice(0, 3).map(async (e, i) => ({
      ...e,
      sha256: await sha256Hex(bytes[i]!),
      sizeBytes: bytes[i]!.length,
    })),
  );
  // the QR input has no stored copy: listed, not included
  const c: CaseFile = { ...base, inputs: [...inputs, base.inputs[3]!] };
  const blobs = new Map(inputs.map((e, i) => [e.id, bytes[i]!]));
  return { c, blobs };
}

describe('evidence pack', () => {
  it('round-trips: every included file matches', async () => {
    const { c, blobs } = await fixture();
    const zip = await buildEvidencePack({ c, blobs, lang: 'hi', now: NOW });
    const files = unzipSync(zip);
    const names = Object.keys(files);
    expect(names.filter((n) => !n.startsWith('evidence/')).sort()).toEqual([
      'README.txt',
      'case.json',
      'manifest.json',
    ]);
    const evidence = names.filter((n) => n.startsWith('evidence/'));
    expect(evidence).toHaveLength(3);
    for (const e of c.inputs.slice(0, 3))
      expect(evidence.some((n) => n.startsWith(`evidence/${e.sha256.slice(0, 12)}-`))).toBe(true);
    const check = await verifyEvidencePack(zip);
    expect(check.ok).toBe(true);
    expect(check.files.map((f) => f.check)).toEqual(['match', 'match', 'match', 'not_included']);
    expect(check.manifest).toMatchObject({ caseId: c.id, generatedAt: NOW.toISOString() });
    expect(check.manifest!.files[0]!.path).toMatch(/\.txt$/);
  });

  it("writes the README in English and the person's language, with both commands", async () => {
    const { c, blobs } = await fixture();
    const readme = strFromU8(
      unzipSync(await buildEvidencePack({ c, blobs, lang: 'hi', now: NOW }))['README.txt']!,
    );
    expect(readme).toMatch(/Evidence pack/);
    expect(readme).toMatch(/सबूत पैक/);
    expect(readme).toMatch(/certutil -hashfile "evidence\\/);
    expect(readme).toMatch(/shasum -a 256 "evidence\//);
    expect(readme).toMatch(/1930/);
    expect(readme).toMatch(/cybercrime\.gov\.in/);
    expect(readme).toMatch(/SAMPLE DATA/);
    expect(readme).not.toMatch(/\bsafe\b/i);
  });

  it('detects a tampered file', async () => {
    const { c, blobs } = await fixture();
    const files = unzipSync(await buildEvidencePack({ c, blobs, lang: 'en', now: NOW }));
    const path = Object.keys(files).find((p) => p.startsWith('evidence/') && p.endsWith('.txt'))!;
    files[path] = enc('CBI notice: pay Rs 1 lakh now.');
    const check = await verifyEvidencePack(zipSync(files));
    expect(check.ok).toBe(false);
    expect(check.files.find((f) => f.path === path)?.check).toBe('mismatch');
  });

  it('detects a manifest edited to match a changed file', async () => {
    const { c, blobs } = await fixture();
    const files = unzipSync(await buildEvidencePack({ c, blobs, lang: 'en', now: NOW }));
    const manifest = JSON.parse(strFromU8(files['manifest.json']!));
    const changed = enc('changed');
    files[manifest.files[0].path] = changed;
    manifest.files[0].sha256 = await sha256Hex(changed);
    files['manifest.json'] = strToU8(JSON.stringify(manifest));
    const check = await verifyEvidencePack(zipSync(files));
    expect(check.files[0]!.check).toBe('match');
    expect(check.caseDisagrees).toBe(true);
    expect(check.ok).toBe(false);
  });

  it('notices missing and extra files, and refuses what is not a pack', async () => {
    const { c, blobs } = await fixture();
    const files = unzipSync(await buildEvidencePack({ c, blobs, lang: 'en', now: NOW }));
    const first = Object.keys(files).find((p) => p.startsWith('evidence/'))!;
    delete files[first];
    files['evidence/extra.png'] = new Uint8Array([1]);
    const check = await verifyEvidencePack(zipSync(files));
    expect(check.files.some((f) => f.check === 'missing')).toBe(true);
    expect(check.unlisted).toEqual(['evidence/extra.png']);
    expect((await verifyEvidencePack(enc('hello'))).error).toBe('not_zip');
    expect((await verifyEvidencePack(zipSync({ 'a.txt': enc('x') }))).error).toBe('no_manifest');
  });

  it('leaves out a stored copy that no longer matches its hash', async () => {
    const { c, blobs } = await fixture();
    blobs.set(c.inputs[1]!.id, new Uint8Array([7, 7, 7]));
    const check = await verifyEvidencePack(
      await buildEvidencePack({ c, blobs, lang: 'en', now: NOW }),
    );
    expect(check.files[1]!.check).toBe('not_included');
  });

  it('makes file names safe', () => {
    expect(safeName('Screenshot 2026-12-10 at 9.41 PM.png', 'image')).toBe(
      'Screenshot_2026-12-10_at_9.41_PM.png',
    );
    expect(safeName('../../etc/passwd', 'x')).toBe('etc_passwd');
    expect(safeName('', 'text')).toBe('text');
  });
});

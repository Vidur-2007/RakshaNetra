/**
 * Evidence pack: one ZIP with the case, the original files, their SHA-256 hashes and a README
 * that says how to check them. Built on the device; nothing is uploaded. `verifyEvidencePack`
 * opens a pack again and re-hashes every file.
 *
 * Loaded lazily (fflate): `loadPack()` in the package index.
 */
import { BRAND, CaseFileSchema, sha256Hex, type CaseFile, type Lang } from '@akshi/contracts';
import { ENGINE_VERSION } from '@akshi/engine';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { readme } from './readme';

export const PACK_FORMAT = 'evidence-pack-v1';
/** a pack bigger than this is refused when verifying */
export const MAX_PACK_BYTES = 200 * 1024 * 1024;

export const ManifestFileSchema = z.object({
  /** path inside the ZIP, e.g. evidence/3fa1c2d4e5f6-screenshot.png; null when not included */
  path: z.string().nullable(),
  evidenceId: z.string(),
  label: z.string(),
  kind: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  capturedAt: z.string(),
});
export type ManifestFile = z.infer<typeof ManifestFileSchema>;

export const ManifestSchema = z.object({
  format: z.literal(PACK_FORMAT),
  app: z.string(),
  appVersion: z.string(),
  caseId: z.string(),
  generatedAt: z.string(),
  files: z.array(ManifestFileSchema),
});
export type Manifest = z.infer<typeof ManifestSchema>;

/** "Screenshot 2026-12-10 at 9.41.png" → "Screenshot_2026-12-10_at_9.41.png" */
export function safeName(label: string, fallback: string): string {
  const cleaned = label
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}._-]+/gu, '_')
    .replace(/^[._]+|_+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

export interface BuildPackInput {
  c: CaseFile;
  /** evidence id → original bytes; inputs without bytes are listed but not included */
  blobs: ReadonlyMap<string, Uint8Array>;
  lang: Lang;
  now: Date;
  appVersion?: string;
}

/** The ZIP bytes. Each included file's hash is taken again now and must match the case. */
export async function buildEvidencePack(input: BuildPackInput): Promise<Uint8Array> {
  const { c, blobs, lang, now } = input;
  const files: ManifestFile[] = [];
  const zip: Zippable = {};
  const used = new Set<string>();
  for (const e of c.inputs) {
    const bytes = blobs.get(e.id);
    let path: string | null = null;
    // a stored copy that no longer matches its hash is not the original: list it, leave it out
    if (bytes && (await sha256Hex(bytes)) === e.sha256) {
      const ext = e.kind === 'text' && !/\.\w{1,5}$/.test(e.label) ? '.txt' : '';
      path = `evidence/${e.sha256.slice(0, 12)}-${safeName(e.label, e.kind)}${ext}`;
      for (let i = 2; used.has(path); i++) path = path.replace(/(\.\w+)?$/, `-${i}$1`);
      used.add(path);
      zip[path] = [bytes, { level: 0 }];
    }
    files.push({
      path,
      evidenceId: e.id,
      label: e.label,
      kind: e.kind,
      sizeBytes: e.sizeBytes,
      sha256: e.sha256,
      capturedAt: e.capturedAt,
    });
  }
  const manifest: Manifest = {
    format: PACK_FORMAT,
    app: BRAND.name,
    appVersion: input.appVersion ?? `engine ${ENGINE_VERSION}`,
    caseId: c.id,
    generatedAt: now.toISOString(),
    files,
  };
  zip['case.json'] = strToU8(JSON.stringify(c, null, 2));
  zip['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  zip['README.txt'] = strToU8(readme(manifest, c, lang));
  return zipSync(zip, { level: 6, mtime: now });
}

export type FileCheck = 'match' | 'mismatch' | 'missing' | 'not_included';

export interface PackCheck {
  ok: boolean;
  /** why the pack could not be read at all */
  error?: 'not_zip' | 'too_big' | 'no_manifest' | 'bad_manifest';
  manifest?: Manifest;
  files: (ManifestFile & { check: FileCheck; actualSha256?: string })[];
  /** files in evidence/ that the manifest does not list */
  unlisted: string[];
  /** the hashes in case.json and manifest.json disagree (one of them was edited) */
  caseDisagrees: boolean;
}

const fail = (error: NonNullable<PackCheck['error']>): PackCheck => ({
  ok: false,
  error,
  files: [],
  unlisted: [],
  caseDisagrees: false,
});

/** Opens a pack and re-hashes every file. Contents are data: nothing in them is run or followed. */
export async function verifyEvidencePack(bytes: Uint8Array): Promise<PackCheck> {
  if (bytes.length > MAX_PACK_BYTES) return fail('too_big');
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    return fail('not_zip');
  }
  const rawManifest = entries['manifest.json'];
  if (!rawManifest) return fail('no_manifest');
  let manifest: Manifest;
  try {
    manifest = ManifestSchema.parse(JSON.parse(strFromU8(rawManifest)));
  } catch {
    return fail('bad_manifest');
  }

  const files: PackCheck['files'] = [];
  for (const f of manifest.files) {
    if (!f.path) {
      files.push({ ...f, check: 'not_included' });
      continue;
    }
    const data = entries[f.path];
    if (!data) {
      files.push({ ...f, check: 'missing' });
      continue;
    }
    const actual = await sha256Hex(data);
    files.push({ ...f, check: actual === f.sha256 ? 'match' : 'mismatch', actualSha256: actual });
  }
  const listed = new Set(manifest.files.map((f) => f.path));
  const unlisted = Object.keys(entries).filter(
    (p) => p.startsWith('evidence/') && !p.endsWith('/') && !listed.has(p),
  );

  const caseDisagrees = casesDisagree(entries['case.json'], manifest);
  const ok =
    !caseDisagrees &&
    unlisted.length === 0 &&
    files.every((f) => f.check === 'match' || f.check === 'not_included');
  return { ok, manifest, files, unlisted, caseDisagrees };
}

/** The hashes in case.json disagree with the manifest, or case.json is missing or unreadable. */
function casesDisagree(raw: Uint8Array | undefined, manifest: Manifest): boolean {
  try {
    const c = raw ? CaseFileSchema.parse(JSON.parse(strFromU8(raw))) : null;
    if (!c || c.id !== manifest.caseId) return true;
    const byId = new Map(c.inputs.map((e) => [e.id, e.sha256]));
    return manifest.files.some((f) => byId.get(f.evidenceId) !== f.sha256);
  } catch {
    return true;
  }
}

/** "<short name>-evidence-1a2b3c4d.zip" */
export function packFileName(c: Pick<CaseFile, 'id'>): string {
  return `${BRAND.shortName.toLowerCase()}-evidence-${c.id.slice(0, 8)}.zip`;
}

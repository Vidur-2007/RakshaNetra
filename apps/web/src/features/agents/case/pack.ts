/** Builds the evidence pack from the stored originals and saves it; nothing is uploaded. */
import { loadPack } from '@akshi/agents';
import type { CaseFile, Lang } from '@akshi/contracts';
import { readBlob } from './runs';

export async function blobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('could not read the file'));
    reader.readAsArrayBuffer(blob);
  });
}

/** The pack's bytes, with every stored original that still matches its hash. */
export async function makeEvidencePack(c: CaseFile, lang: Lang, now = new Date()) {
  const [{ buildEvidencePack, packFileName }, stored] = await Promise.all([
    loadPack(),
    Promise.all(c.inputs.map(async (e) => [e.id, await readBlob(e.id)] as const)),
  ]);
  const blobs = new Map<string, Uint8Array>();
  for (const [id, blob] of stored) if (blob) blobs.set(id, await blobBytes(blob));
  const zip = await buildEvidencePack({ c, blobs, lang, now });
  return { zip, name: packFileName(c), included: blobs.size };
}

export async function downloadEvidencePack(c: CaseFile, lang: Lang): Promise<void> {
  const { zip, name } = await makeEvidencePack(c, lang);
  const url = URL.createObjectURL(
    new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

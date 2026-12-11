// STUB — owned by Laptop C, replaced on feat/c-media
import { sha256Hex, type Evidence, type EvidenceKind } from '@akshi/contracts';

/** Evidence for a captured file: hashed now, labelled with its file name. */
export async function evidenceFromBlob(file: Blob, kind: EvidenceKind): Promise<Evidence> {
  const name = 'name' in file && typeof file.name === 'string' ? file.name : '';
  return {
    id: crypto.randomUUID(),
    kind,
    label: name || kind,
    sha256: await sha256Hex(file),
    capturedAt: new Date().toISOString(),
    sizeBytes: file.size,
    ...(file.type ? { mime: file.type } : {}),
  };
}

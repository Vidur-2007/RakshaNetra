import type { MediaSignal } from '@akshi/contracts';
import type { Manifest, ManifestStore } from '@contentauth/c2pa-types';
// The default entry (a separate, streaming-compileable .wasm file) rather than `/inline`
// (base64-embeds ~9 MB of wasm into the JS bundle): SPEC_C_MEDIA.md §3.2.
import wasmSrc from '@contentauth/c2pa-web/resources/c2pa.wasm?url';

const AI_DECLARED_SOURCE_TYPES = ['trainedAlgorithmicMedia', 'compositeWithTrainedAlgorithmicMedia'];

export interface C2paInfo {
  present: boolean;
  valid: boolean | null;
  generator: string | null;
  aiDeclared: boolean;
}

export interface C2paResult {
  c2pa: C2paInfo;
  signals: MediaSignal[];
}

const NOT_PRESENT: C2paResult = {
  c2pa: { present: false, valid: null, generator: null, aiDeclared: false },
  signals: [],
};

/** Reads and interprets a file's Content Credentials. Any failure at all -> "not present", never throws. */
export async function getC2paSignals(file: Blob): Promise<C2paResult> {
  try {
    const mod = await import('@contentauth/c2pa-web');
    const c2pa = await mod.createC2pa({ wasmSrc });
    try {
      const reader = await mod.Reader.fromBlob(c2pa, file.type || undefined, file);
      if (!reader) return NOT_PRESENT;
      try {
        const manifestStore = await reader.manifestStore();
        return interpretManifestStore(manifestStore);
      } finally {
        await reader.free();
      }
    } finally {
      c2pa.dispose();
    }
  } catch {
    return NOT_PRESENT;
  }
}

function activeManifestOf(store: ManifestStore): Manifest | null {
  const label = store.active_manifest;
  if (!label || !store.manifests) return null;
  return store.manifests[label] ?? null;
}

/** `c2pa.actions` assertion data, shaped `{ actions: Action[] }` per the C2PA spec. */
function actionsOf(manifest: Manifest): { digitalSourceType?: string | null }[] {
  const assertion = manifest.assertions?.find((a) => a.label.startsWith('c2pa.actions'));
  const data = assertion?.data;
  if (!data || typeof data !== 'object' || !Array.isArray((data as { actions?: unknown }).actions)) {
    return [];
  }
  return (data as { actions: { digitalSourceType?: string | null }[] }).actions;
}

/** Pure interpretation of a manifest store, kept separate from the library call so it is unit-tested. */
export function interpretManifestStore(store: ManifestStore | null | undefined): C2paResult {
  if (!store) return NOT_PRESENT;
  const manifest = activeManifestOf(store);
  const present = !!manifest || !!(store.manifests && Object.keys(store.manifests).length > 0);
  if (!present) return NOT_PRESENT;

  const generator = manifest?.claim_generator ?? null;
  const valid =
    store.validation_state != null
      ? store.validation_state !== 'Invalid'
      : store.validation_status
        ? !store.validation_status.some((s) => s.success === false)
        : null;

  const digitalSourceType = manifest
    ? (actionsOf(manifest).find((a) => !!a.digitalSourceType)?.digitalSourceType ?? null)
    : null;
  const aiDeclared =
    !!digitalSourceType && AI_DECLARED_SOURCE_TYPES.some((t) => digitalSourceType.includes(t));

  const signals: MediaSignal[] = [
    {
      id: 'C2PA_PRESENT',
      level: 'info',
      note: generator
        ? `Content Credentials present, claimed by ${generator}.`
        : 'Content Credentials manifest present.',
    },
  ];
  if (aiDeclared) {
    signals.push({
      id: 'C2PA_AI_DECLARED',
      level: 'warning',
      note: 'The Content Credentials manifest declares this was made or edited with AI.',
    });
  }
  if (valid === false) {
    signals.push({
      id: 'C2PA_INVALID',
      level: 'warning',
      note: 'A Content Credentials manifest exists but failed validation.',
    });
  }
  return { c2pa: { present: true, valid, generator, aiDeclared }, signals };
}

/**
 * Demo samples (SPEC_C_MEDIA.md §6), all labelled "Sample data" in `samples.json` itself and again
 * in the UI. Mirrors the kit's own `lib/sampleShots.ts` pattern (fetch from `public/samples/`, hand
 * back a real File — the rest of the pipeline cannot tell a sample from a real upload).
 */
export interface MediaSample {
  id: string;
  kind: 'image' | 'audio' | 'video';
  file: string;
  label: string;
  shows: string;
  sampleData: boolean;
}

let cache: Promise<MediaSample[]> | null = null;

export function loadSamples(): Promise<MediaSample[]> {
  cache ??= fetch(`${import.meta.env.BASE_URL}samples/media/samples.json`)
    .then((res) => (res.ok ? res.json() : { samples: [] }))
    .then((data: { samples?: MediaSample[] }) => data.samples ?? [])
    .catch(() => []);
  return cache;
}

export async function loadSampleFile(s: Pick<MediaSample, 'file'>): Promise<File> {
  const res = await fetch(`${import.meta.env.BASE_URL}samples/media/${s.file}`);
  if (!res.ok) throw new Error(`sample ${s.file}: HTTP ${res.status}`);
  const blob = await res.blob();
  return new File([blob], s.file, { type: blob.type });
}

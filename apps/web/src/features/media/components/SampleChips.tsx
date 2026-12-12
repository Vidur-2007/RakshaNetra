import { FlaskConical, Image as ImageIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loadSampleFile, loadSamples, type MediaSample } from '../lib/samples';

/** Sample chips for a given kind (image or audio), labelled "Sample data" (SPEC_C_MEDIA.md §6). */
export function SampleChips({
  kind,
  onPick,
  disabled,
}: {
  kind: MediaSample['kind'];
  onPick: (file: File) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation('media');
  const [samples, setSamples] = useState<MediaSample[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void loadSamples().then((all) => setSamples(all.filter((s) => s.kind === kind)));
  }, [kind]);

  if (samples.length === 0) return null;

  async function pick(s: MediaSample) {
    setLoading(s.id);
    setFailed(false);
    try {
      onPick(await loadSampleFile(s));
    } catch {
      setFailed(true);
    } finally {
      setLoading(null);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="text-sm text-text-2">{t('samplesHeading')}</h2>
        <span className="inline-flex items-center gap-1 rounded-full border border-glass-border px-2 py-0.5 text-xs text-text-2">
          <FlaskConical className="size-3" aria-hidden />
          {t('sampleData')}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {samples.map((s) => (
          <button
            key={s.id}
            type="button"
            title={s.shows}
            disabled={disabled || loading !== null}
            aria-busy={loading === s.id}
            onClick={() => void pick(s)}
            className="inline-flex min-h-10 items-center gap-2 rounded-chip border border-glass-border bg-surface px-3.5 text-sm text-text transition-colors duration-150 hover:border-brand/40 hover:bg-surface-2 disabled:opacity-50 outline-none focus-visible:outline-2 focus-visible:outline-brand"
          >
            <ImageIcon className="size-4 text-text-2" aria-hidden />
            {s.label}
          </button>
        ))}
      </div>
      {failed && (
        <p role="alert" className="text-sm text-text">
          {t('sampleFailed')}
        </p>
      )}
    </section>
  );
}

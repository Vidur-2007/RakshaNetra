import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { Upload } from 'lucide-react';
import {
  analyzeImage,
  elaHeatmap,
  elaHotspots,
  frequencySpectrum,
  type Box,
} from '@akshi/media';
import type { MediaReport } from '@akshi/contracts';
import { createHandoff, takeHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { nodeToPng, shareOrDownload } from '@/lib/share';
import { MediaResult } from '../components/MediaResult';
import { hasModelConsent, setModelConsent } from '../lib/modelConsent';
import { saveMediaEvidenceBlob, saveMediaReport } from '../lib/store';
import { Switch } from '@/components/ui/switch';

const MODEL_SIZE_MB = 37; // q8 download, SPEC_C_MEDIA.md §3.5; see docs/progress/c.md, Decisions

type Result = {
  report: MediaReport;
  file: File;
  imageUrl: string;
  heatmap: { heatmap: Uint8ClampedArray; width: number; height: number } | null;
  spectrum: { image: Uint8ClampedArray; size: number } | null;
  boxes: Box[];
};

/** Takes a handoff's files exactly once, even under StrictMode's double effect run (SPEC §7.4). */
function useHandoffFile(): File | null {
  const [params] = useSearchParams();
  const taken = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    const h = takeHandoff(params.get('h'));
    const f = h?.files?.[0];
    if (f) setFile(f);
  }, [params]);
  return file;
}

export default function MediaLabPage() {
  const { t } = useTranslation('media');
  const navigate = useNavigate();
  usePageTitle(t('title'));
  const handoffFile = useHandoffFile();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ stage: string; pct: number } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [saved, setSaved] = useState(false);
  const [consent, setConsent] = useState(hasModelConsent());
  const [error, setError] = useState<string | null>(null);
  const shareRef = useRef<HTMLDivElement>(null);

  async function run(file: File) {
    setBusy(true);
    setError(null);
    setSaved(false);
    setProgress(null);
    const imageUrl = URL.createObjectURL(file);
    try {
      const [report, heatmap, spectrum, boxes] = await Promise.all([
        analyzeImage(file, { useModel: consent, onProgress: setProgress }),
        elaHeatmap(file),
        frequencySpectrum(file),
        elaHotspots(file),
      ]);
      setResult({ report, file, imageUrl, heatmap, spectrum, boxes });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (handoffFile) void run(handoffFile);
  }, [handoffFile]);

  function onPick(file: File | undefined) {
    if (file) void run(file);
  }

  async function onSave() {
    if (!result) return;
    await saveMediaReport(result.report);
    await saveMediaEvidenceBlob(result.report.evidence.id, result.file);
    setSaved(true);
    navigate(`/media/${result.report.id}`, { replace: true });
  }

  function onAddToCase() {
    if (!result) return;
    const id = createHandoff({ files: [result.file], source: 'intake' });
    navigate(`/case/new?h=${id}`);
  }

  async function onShare() {
    if (!shareRef.current) return;
    const blob = await nodeToPng(shareRef.current, 480, shareRef.current.offsetHeight || 480);
    await shareOrDownload(blob, 'media-check.png', t('shareText'));
  }

  return (
    <section className="mx-auto w-full max-w-2xl space-y-6 px-4 pt-8 sm:px-6 lg:pt-12">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('title')}</h1>
        <p className="mt-2 text-base text-text-2">{t('intro')}</p>
      </div>

      {!consent && (
        <div className="surface flex items-center justify-between gap-4 p-4">
          <p className="text-sm text-text-2">{t('modelConsentPrompt', { size: MODEL_SIZE_MB })}</p>
          <Switch
            checked={consent}
            onCheckedChange={(on) => {
              setModelConsent(on);
              setConsent(on);
            }}
          />
        </div>
      )}

      {!result && (
        <label
          className="glass flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-glass-border p-8 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onPick(e.dataTransfer.files[0]);
          }}
        >
          <Upload className="size-8 text-text-2" aria-hidden />
          <p className="text-sm text-text-2">{t('dropHint')}</p>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => onPick(e.target.files?.[0])}
          />
        </label>
      )}

      {busy && (
        <p className="text-sm text-text-2" role="status">
          {progress ? t(`stage.${progress.stage}`, { defaultValue: progress.stage }) : t('working')}
        </p>
      )}
      {error && <p className="text-sm text-risk-scam">{error}</p>}

      {result && (
        <div ref={shareRef}>
          <MediaResult
            report={result.report}
            imageUrl={result.imageUrl}
            heatmap={result.heatmap}
            hotspotBoxes={result.boxes}
            spectrum={result.spectrum}
            onAddToCase={onAddToCase}
            onSave={onSave}
            onShare={onShare}
            saved={saved}
          />
        </div>
      )}

      {result && (
        <button
          type="button"
          className="text-sm text-brand underline-offset-4 hover:underline"
          onClick={() => {
            setResult(null);
            setSaved(false);
          }}
        >
          {t('checkAnother')}
        </button>
      )}
    </section>
  );
}

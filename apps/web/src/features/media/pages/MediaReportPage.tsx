import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { elaHeatmap, elaHotspots, frequencySpectrum, type Box } from '@akshi/media';
import type { MediaReport } from '@akshi/contracts';
import { usePageTitle } from '@/hooks/usePageTitle';
import { MediaResult } from '../components/MediaResult';
import { getMediaEvidenceBlob, getMediaReport } from '../lib/store';
import MeasurePage from './MeasurePage';

// Reserved id, not a real report: the dev-only measurement tool (SPEC_C_MEDIA.md §6). There is no
// route for it in features/media/index.ts — the frozen routes.tsx/ROUTE_PATHS only anticipate
// `media/:id`, so it rides that path instead of adding a new one. docs/progress/c.md.
const MEASURE_ID = 'measure';

export default function MediaReportPage() {
  const { t } = useTranslation('media');
  const { id = '' } = useParams();
  usePageTitle(t('title'));
  const [report, setReport] = useState<MediaReport | null | undefined>(undefined);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [heatmap, setHeatmap] = useState<{ heatmap: Uint8ClampedArray; width: number; height: number } | null>(
    null,
  );
  const [spectrum, setSpectrum] = useState<{ image: Uint8ClampedArray; size: number } | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);

  useEffect(() => {
    if (id === MEASURE_ID) return;
    let url: string | null = null;
    void (async () => {
      let r: MediaReport | null;
      try {
        r = (await getMediaReport(id)) ?? null;
      } catch {
        r = null;
      }
      setReport(r);
      if (!r) return;
      try {
        const blob = await getMediaEvidenceBlob(r.evidence.id);
        if (!blob) return;
        url = URL.createObjectURL(blob);
        setImageUrl(url);
        const [h, s, b] = await Promise.all([elaHeatmap(blob), frequencySpectrum(blob), elaHotspots(blob)]);
        setHeatmap(h);
        setSpectrum(s);
        setBoxes(b);
      } catch {
        // the image is gone or unreadable; the report itself still shows
      }
    })();
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  if (id === MEASURE_ID) return <MeasurePage />;

  return (
    <section className="mx-auto w-full max-w-2xl space-y-6 px-4 pt-8 sm:px-6 lg:pt-12">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('title')}</h1>
      {report === undefined && <p className="text-sm text-text-2">{t('working')}</p>}
      {report === null && <p className="text-sm text-text-2">{t('reportNotFound')}</p>}
      {report && (
        <MediaResult report={report} imageUrl={imageUrl} heatmap={heatmap} hotspotBoxes={boxes} spectrum={spectrum} />
      )}
    </section>
  );
}

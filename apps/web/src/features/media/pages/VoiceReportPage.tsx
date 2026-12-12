import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { voiceSpectrogram, type Spectrogram } from '@akshi/media';
import type { VoiceReport } from '@akshi/contracts';
import { usePageTitle } from '@/hooks/usePageTitle';
import { VoiceResult } from '../components/VoiceResult';
import { getMediaEvidenceBlob, getVoiceReport, hasSafeWord } from '../lib/store';

export default function VoiceReportPage() {
  const { t } = useTranslation('media');
  const { id = '' } = useParams();
  usePageTitle(t('voice.title'));
  const [report, setReport] = useState<VoiceReport | null | undefined>(undefined);
  const [spectrogram, setSpectrogram] = useState<Spectrogram | null>(null);
  const [safeWordSet, setSafeWordSet] = useState(false);

  useEffect(() => {
    void (async () => {
      let r: VoiceReport | null;
      try {
        r = (await getVoiceReport(id)) ?? null;
      } catch {
        r = null;
      }
      setReport(r);
      setSafeWordSet(await hasSafeWord().catch(() => false));
      if (!r) return;
      try {
        const blob = await getMediaEvidenceBlob(r.evidence.id);
        if (blob) setSpectrogram(await voiceSpectrogram(blob));
      } catch {
        // the clip is gone or unreadable; the report itself still shows
      }
    })();
  }, [id]);

  return (
    <section className="mx-auto w-full max-w-2xl space-y-6 px-4 pt-8 sm:px-6 lg:pt-12">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('voice.title')}</h1>
      {report === undefined && <p className="text-sm text-text-2">{t('working')}</p>}
      {report === null && <p className="text-sm text-text-2">{t('voice.reportNotFound')}</p>}
      {report && <VoiceResult report={report} spectrogram={spectrogram} hasSafeWord={safeWordSet} />}
    </section>
  );
}

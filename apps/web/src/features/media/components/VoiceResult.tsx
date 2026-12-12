import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { tacticText, type Spectrogram, type Tactic } from '@akshi/media';
import type { VoiceReport } from '@akshi/contracts';
import { HighlightedText } from '@/components/analysis/HighlightedText';
import { VerdictHeader } from '@/components/analysis/VerdictHeader';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { PixelCanvas } from './PixelCanvas';

export interface VoiceResultProps {
  report: VoiceReport;
  spectrogram: Spectrogram | null;
  hasSafeWord: boolean;
  onAddToCase?: () => void;
  onSave?: () => void;
  saved?: boolean;
}

export function VoiceResult({ report, spectrogram, hasSafeWord, onAddToCase, onSave, saved }: VoiceResultProps) {
  const { t } = useTranslation('media');
  const lang = useAppStore((s) => s.lang);

  if (!report.available) {
    return (
      <section className="surface p-5">
        <p className="text-sm text-text-2">{t('voice.notAvailable')}</p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="surface p-5">
        {report.analysis ? (
          <VerdictHeader result={report.analysis} />
        ) : (
          <p className="text-sm text-text-2">{t('voice.noTranscriptYet')}</p>
        )}
      </section>

      {report.flags.length > 0 && (
        <section className="surface p-5">
          <h3 className="mb-3 text-sm font-medium text-text-2">{t('voice.flagsHeading')}</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {report.flags.map((f) => (
              <li key={f}>{t(`voiceFlags.${f}`)}</li>
            ))}
          </ul>
        </section>
      )}

      {report.tactics.length > 0 && (
        <section className="surface p-5">
          <h3 className="mb-3 text-sm font-medium text-text-2">{t('voice.tacticsHeading')}</h3>
          <div className="flex flex-wrap gap-2">
            {report.tactics.map((tac) => (
              <span key={tac} className="pill pill-sm">
                {tacticText(tac as Tactic, lang)}
              </span>
            ))}
          </div>
        </section>
      )}

      {report.transcript && (
        <section className="surface p-5">
          <h3 className="mb-3 text-sm font-medium text-text-2">{t('voice.transcriptHeading')}</h3>
          <HighlightedText text={report.transcript} signals={report.analysis?.signals ?? []} lang={lang} />
        </section>
      )}

      {spectrogram && (
        <section className="surface p-5">
          <h3 className="mb-2 text-sm font-medium text-text-2">{t('voice.spectrogramHeading')}</h3>
          <PixelCanvas
            data={spectrogram.image}
            width={spectrogram.frames}
            height={spectrogram.bins}
            className="h-24 w-full rounded-chip border border-glass-border object-cover"
          />
          <p className="mt-2 text-xs text-text-2">{t('voice.spectrogramCaption')}</p>
        </section>
      )}

      {report.safeWordPrompt && (
        <section className="surface border-risk-warn/50 p-5">
          <p className="text-sm font-medium">{t('voice.safeWordPrompt')}</p>
          {!hasSafeWord && (
            <Link to="/guardian" className="mt-2 inline-block text-sm text-brand underline-offset-4 hover:underline">
              {t('voice.setSafeWord')}
            </Link>
          )}
        </section>
      )}

      <p className="text-sm text-text-2">{t('voice.truthLine')}</p>

      <div className="flex flex-wrap gap-3">
        {onAddToCase && <Button onClick={onAddToCase}>{t('addToCase')}</Button>}
        {onSave && (
          <Button variant="secondary" onClick={onSave} disabled={saved}>
            {saved ? t('saved') : t('save')}
          </Button>
        )}
      </div>
    </div>
  );
}

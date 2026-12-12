import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { m } from 'motion/react';
import { AlertTriangle, Cpu, Info, Radio, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import type { AuthenticityLevel, FindingLevel, MediaReport } from '@akshi/contracts';
import type { Box } from '@akshi/media';
import { boxStyle } from '@/components/analysis/ScreenshotOverlay';
import { REVEAL_MS, useReveal, useRevealTransition } from '@/components/analysis/reveal';
import { Button } from '@/components/ui/button';

const AUTH_COLOR: Record<AuthenticityLevel, string> = {
  no_concerns_found: 'var(--risk-safe)',
  some_concerns: 'var(--risk-warn)',
  strong_concerns: 'var(--risk-scam)',
  not_checked: 'var(--text-2)',
};
const AUTH_ICON: Record<AuthenticityLevel, typeof ShieldCheck> = {
  no_concerns_found: ShieldCheck,
  some_concerns: ShieldAlert,
  strong_concerns: ShieldAlert,
  not_checked: ShieldQuestion,
};
const LEVEL_COLOR: Record<FindingLevel, string> = {
  info: 'var(--text-2)',
  notice: 'var(--risk-warn)',
  warning: 'var(--risk-warn)',
  critical: 'var(--risk-scam)',
};
const LEVEL_ICON: Record<FindingLevel, typeof Info> = {
  info: Info,
  notice: AlertTriangle,
  warning: AlertTriangle,
  critical: ShieldAlert,
};

/** Draws a raw RGBA buffer onto a canvas, sized to its own pixels. */
function PixelCanvas({
  data,
  width,
  height,
  className,
  style,
}: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx?.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  }, [data, width, height]);
  return <canvas ref={ref} className={className} style={style} />;
}

export interface MediaResultProps {
  report: MediaReport;
  imageUrl: string | null;
  heatmap: { heatmap: Uint8ClampedArray; width: number; height: number } | null;
  hotspotBoxes: Box[];
  spectrum: { image: Uint8ClampedArray; size: number } | null;
  onAddToCase?: () => void;
  onSave?: () => void;
  onShare?: () => void;
  saved?: boolean;
}

export function MediaResult({
  report,
  imageUrl,
  heatmap,
  hotspotBoxes,
  spectrum,
  onAddToCase,
  onSave,
  onShare,
  saved,
}: MediaResultProps) {
  const { t } = useTranslation('media');
  const reveal = useReveal();
  const transitionAt = useRevealTransition();
  const [opacity, setOpacity] = useState(60);
  const AuthIcon = AUTH_ICON[report.level];
  const width = report.width ?? 1;
  const height = report.height ?? 1;

  return (
    <div className="space-y-6">
      {/* 1. Authenticity panel */}
      <m.section
        className="surface p-5"
        initial={{ opacity: reveal.instant ? 1 : 0, y: reveal.instant ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transitionAt(0)}
      >
        <div className="flex items-center gap-3">
          <AuthIcon className="size-7 shrink-0" style={{ color: AUTH_COLOR[report.level] }} aria-hidden />
          <div>
            <h2 className="text-lg font-semibold" style={{ color: AUTH_COLOR[report.level] }}>
              {t(`levels.${report.level}`)}
            </h2>
            <p className="text-sm text-text-2">{t(`levelExplain.${report.level}`)}</p>
          </div>
        </div>
        <p className="mt-3 text-sm text-text-2">{t('truth.notProof')}</p>
      </m.section>

      {/* 2. Signals list */}
      {report.signals.length > 0 && (
        <section className="surface p-5">
          <h3 className="mb-3 text-sm font-medium text-text-2">{t('signalsHeading')}</h3>
          <ul className="space-y-2">
            {report.signals.map((s, i) => {
              const Icon = LEVEL_ICON[s.level];
              return (
                <m.li
                  key={`${s.id}-${i}`}
                  initial={{ opacity: reveal.instant ? 1 : 0, x: reveal.instant ? 0 : -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={transitionAt(REVEAL_MS.reasons + i * REVEAL_MS.reasonGap)}
                >
                  <details className="group rounded-chip border border-glass-border bg-surface-2 px-3 py-2">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium">
                      <Icon className="size-4 shrink-0" style={{ color: LEVEL_COLOR[s.level] }} aria-hidden />
                      <span>{t(`signals.${s.id}`, s.note)}</span>
                      {typeof s.score === 'number' && (
                        <span className="ml-auto font-mono text-xs text-text-2">
                          {Math.round(s.score * 100)}%
                        </span>
                      )}
                    </summary>
                    <p className="mt-2 pl-6 text-sm text-text-2">{s.note}</p>
                  </details>
                </m.li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 3. Image viewer: ELA overlay + opacity slider + hotspot boxes; frequency view */}
      {imageUrl && (
        <section className="surface p-5">
          <h3 className="mb-3 text-sm font-medium text-text-2">{t('imageHeading')}</h3>
          <div className="relative mx-auto w-full max-w-lg overflow-hidden rounded-card border border-glass-border">
            <img src={imageUrl} alt="" className="block h-auto w-full" />
            {heatmap && (
              <PixelCanvas
                data={heatmap.heatmap}
                width={heatmap.width}
                height={heatmap.height}
                className="pointer-events-none absolute inset-0 h-full w-full"
                style={{ opacity: opacity / 100 }}
              />
            )}
            {hotspotBoxes.map((b, i) => (
              <m.div
                key={i}
                className="absolute rounded-[4px] border-2"
                style={{ ...boxStyle(b, width, height), borderColor: 'var(--risk-warn)' }}
                initial={{ opacity: reveal.instant ? 1 : 0 }}
                animate={{ opacity: 1 }}
                transition={transitionAt(REVEAL_MS.underline + i * REVEAL_MS.underlineGap)}
              />
            ))}
          </div>
          {heatmap && (
            <label className="mt-3 flex items-center gap-3 text-sm text-text-2">
              {t('elaOpacity')}
              <input
                type="range"
                min={0}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="h-1.5 flex-1 accent-brand"
              />
            </label>
          )}
          {spectrum && (
            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-text-2">
                <Radio className="size-3.5" aria-hidden />
                {t('frequencyHeading')} — {t('experimental')}
              </p>
              <PixelCanvas
                data={spectrum.image}
                width={spectrum.size}
                height={spectrum.size}
                className="h-32 w-32 rounded-chip border border-glass-border"
              />
            </div>
          )}
        </section>
      )}

      {/* 4. Content Credentials card */}
      <section className="surface p-5">
        <h3 className="mb-3 text-sm font-medium text-text-2">{t('c2paHeading')}</h3>
        {report.c2pa.present ? (
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-text-2">{t('c2paGenerator')}</dt>
            <dd>{report.c2pa.generator ?? t('unknown')}</dd>
            <dt className="text-text-2">{t('c2paAiDeclared')}</dt>
            <dd>{report.c2pa.aiDeclared ? t('yes') : t('no')}</dd>
            <dt className="text-text-2">{t('c2paValid')}</dt>
            <dd>{report.c2pa.valid == null ? t('unknown') : report.c2pa.valid ? t('yes') : t('no')}</dd>
          </dl>
        ) : (
          <p className="text-sm text-text-2">{t('c2paNotPresent')}</p>
        )}
      </section>

      {/* 5. Metadata table */}
      {Object.keys(report.exif).length > 0 && (
        <section className="surface p-5">
          <h3 className="mb-3 text-sm font-medium text-text-2">{t('metadataHeading')}</h3>
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            {Object.entries(report.exif).map(([key, value]) => (
              <Fragment key={key}>
                <dt className="text-text-2">{key === 'GPSPresent' ? t('locationPresent') : key}</dt>
                <dd className="font-mono">
                  {key === 'GPSPresent' ? (value === 'yes' ? t('yes') : t('no')) : String(value)}
                </dd>
              </Fragment>
            ))}
          </dl>
        </section>
      )}

      {/* 6. Model card */}
      <section className="surface p-5">
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-medium text-text-2">
          <Cpu className="size-4" aria-hidden />
          {t('modelHeading')}
        </h3>
        {report.aiScore == null ? (
          <p className="text-sm text-text-2">{t('modelNotRun')}</p>
        ) : (
          <div>
            <div className="relative h-3 overflow-hidden rounded-full bg-surface-2">
              <m.div
                className="h-full rounded-full"
                style={{ background: 'var(--ai)' }}
                initial={{ width: reveal.instant ? `${report.aiScore * 100}%` : '0%' }}
                animate={{ width: `${report.aiScore * 100}%` }}
                transition={transitionAt(REVEAL_MS.gauge, 0.8)}
              />
              <div className="absolute inset-y-0" style={{ left: '60%' }}>
                <div className="h-full w-px bg-[var(--glass-border)]" />
              </div>
              <div className="absolute inset-y-0" style={{ left: '85%' }}>
                <div className="h-full w-px bg-[var(--glass-border)]" />
              </div>
            </div>
            <p className="mt-2 font-mono text-sm">{Math.round(report.aiScore * 100)}%</p>
            <p className="mt-1 text-xs text-text-2">{t('modelRunsOnDevice', { model: report.aiModel })}</p>
          </div>
        )}
      </section>

      {/* 7. Reliability panel (placeholder until Phase 4) */}
      <section className="surface p-5">
        <h3 className="mb-2 text-sm font-medium text-text-2">{t('reliabilityHeading')}</h3>
        <p className="text-sm text-text-2">{t('reliabilityPlaceholder')}</p>
      </section>

      {/* 8. Actions */}
      <div className="flex flex-wrap gap-3">
        {onAddToCase && <Button onClick={onAddToCase}>{t('addToCase')}</Button>}
        {onSave && (
          <Button variant="secondary" onClick={onSave} disabled={saved}>
            {saved ? t('saved') : t('save')}
          </Button>
        )}
        {onShare && (
          <Button variant="outline" onClick={onShare}>
            {t('share')}
          </Button>
        )}
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import {
  analyzeImage,
  debugElaHeatmap,
  elaHotspots,
  quickImageSignals,
  type Box,
} from '@akshi/media';
import type { MediaReport, MediaSignal } from '@akshi/contracts';
import { usePageTitle } from '@/hooks/usePageTitle';

/**
 * Phase 1 verification harness (SPEC_C_MEDIA.md §9, docs/progress/c.md). Stands in for the real
 * Media Lab page until Phase 2. Not localised; dev-only.
 */
export default function MediaDevHarness() {
  usePageTitle('Media Lab (dev harness)');
  const [quick, setQuick] = useState<MediaSignal[] | null>(null);
  const [report, setReport] = useState<MediaReport | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ stage: string; pct: number } | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  async function onFile(file: File) {
    setBusy(true);
    setError(null);
    setQuick(null);
    setReport(null);
    setBoxes([]);
    setProgress(null);
    setImageUrl(URL.createObjectURL(file));
    try {
      const [q, h, full, boxesResult] = await Promise.all([
        quickImageSignals(file),
        debugElaHeatmap(file),
        analyzeImage(file, { onProgress: (p) => setProgress(p) }),
        elaHotspots(file),
      ]);
      setQuick(q);
      setReport(full);
      setBoxes(boxesResult);
      if (h && canvasRef.current) {
        canvasRef.current.width = h.width;
        canvasRef.current.height = h.height;
        const ctx = canvasRef.current.getContext('2d');
        ctx?.putImageData(new ImageData(new Uint8ClampedArray(h.heatmap), h.width, h.height), 0, 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl space-y-6 px-4 pt-8 sm:px-6 lg:pt-12">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Media Lab (dev harness)</h1>
        <p className="mt-2 text-base text-text-2">
          Phase 1 verification only: image decode, metadata, Content Credentials, error-level
          analysis and the frequency view, without the on-device model. The real page arrives in
          Phase 2.
        </p>
      </div>

      <input
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onFile(file);
        }}
      />

      {busy && (
        <p className="text-sm text-text-2">
          {progress ? `${progress.stage} (${progress.pct}%)` : 'Working…'}
        </p>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}

      {(imageUrl || boxes.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h2 className="text-sm font-medium">Original (with hotspot boxes)</h2>
            <div className="relative mt-2 inline-block">
              {imageUrl && <img src={imageUrl} alt="" className="max-w-full" />}
              {boxes.map((b, i) => (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: 0,
                    height: 0,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      border: '2px solid #ff3366',
                      left: `${(b.x / (report?.width ?? 1)) * 100}%`,
                      top: `${(b.y / (report?.height ?? 1)) * 100}%`,
                      width: `${(b.w / (report?.width ?? 1)) * 100}%`,
                      height: `${(b.h / (report?.height ?? 1)) * 100}%`,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-sm font-medium">ELA heatmap</h2>
            <canvas ref={canvasRef} className="mt-2 max-w-full border" />
          </div>
        </div>
      )}

      {quick && (
        <div>
          <h2 className="text-sm font-medium">quickImageSignals</h2>
          <pre className="mt-2 max-h-64 overflow-auto rounded bg-black/5 p-3 text-xs">
            {JSON.stringify(quick, null, 2)}
          </pre>
        </div>
      )}

      {report && (
        <div>
          <h2 className="text-sm font-medium">
            analyzeImage — level: {report.level}, {report.latencyMs.toFixed(0)} ms
          </h2>
          <pre className="mt-2 max-h-96 overflow-auto rounded bg-black/5 p-3 text-xs">
            {JSON.stringify(report, null, 2)}
          </pre>
        </div>
      )}
    </section>
  );
}

import { useState } from 'react';
import { analyzeImage, frequencyArtifactMetric } from '@akshi/media';

/**
 * Dev-only measurement tool (SPEC_C_MEDIA.md §6). Not wired into navigation — reachable only by
 * typing /media/measure. Runs the full image pipeline (with the model) over a folder the human
 * picks, to choose AI_MODEL_HIGH/MEDIUM and FREQUENCY_ARTIFACTS from real data. Nothing here is
 * ever uploaded or copied into the repo; files stay in memory for this page's lifetime only.
 */

type Group = 'camera' | 'ai' | 'unknown';

interface Row {
  name: string;
  group: Group;
  aiScore: number | null;
  freqMetric: number | null;
  level: string;
  signals: string[];
}

function inferGroup(path: string): Group {
  const lower = path.toLowerCase();
  if (/(^|[/_-])camera([/_-]|$)/.test(lower) || lower.includes('photo')) return 'camera';
  if (/(^|[/_-])ai([/_-]|$)/.test(lower) || lower.includes('generated')) return 'ai';
  return 'unknown';
}

function stats(values: (number | null)[]): { min: number; max: number; avg: number; n: number } | null {
  const vals = values.filter((v): v is number => v != null);
  if (vals.length === 0) return null;
  return {
    min: Math.min(...vals),
    max: Math.max(...vals),
    avg: vals.reduce((a, b) => a + b, 0) / vals.length,
    n: vals.length,
  };
}

function counts<T extends string>(items: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of items) out[item] = (out[item] ?? 0) + 1;
  return out;
}

export default function MeasurePage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');

  async function onFiles(fileList: FileList | null) {
    if (!fileList) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    setBusy(true);
    setRows([]);
    const out: Row[] = [];
    for (const [i, file] of files.entries()) {
      const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      setProgress(`${i + 1} / ${files.length}: ${relPath}`);
      // sequential on purpose: one model session at a time
      const [report, freqMetric] = await Promise.all([
        analyzeImage(file, { useModel: true }),
        frequencyArtifactMetric(file),
      ]);
      out.push({
        name: relPath,
        group: inferGroup(relPath),
        aiScore: report.aiScore,
        freqMetric,
        level: report.level,
        signals: report.signals.map((s) => s.id),
      });
    }
    setRows(out);
    setBusy(false);
    setProgress('');

    const camera = out.filter((r) => r.group === 'camera');
    const ai = out.filter((r) => r.group === 'ai');
    const summary = {
      counts: { camera: camera.length, ai: ai.length, unknown: out.length - camera.length - ai.length },
      aiScore: { camera: stats(camera.map((r) => r.aiScore)), ai: stats(ai.map((r) => r.aiScore)) },
      freqMetric: { camera: stats(camera.map((r) => r.freqMetric)), ai: stats(ai.map((r) => r.freqMetric)) },
      level: { camera: counts(camera.map((r) => r.level)), ai: counts(ai.map((r) => r.level)) },
      signals: {
        camera: counts(camera.flatMap((r) => r.signals)),
        ai: counts(ai.flatMap((r) => r.signals)),
      },
    };
    console.log('MEASUREMENT_RESULT', JSON.stringify({ rows: out, summary }));
  }

  const camera = rows.filter((r) => r.group === 'camera');
  const ai = rows.filter((r) => r.group === 'ai');

  return (
    <section style={{ padding: 24, fontFamily: 'monospace', maxWidth: 1100, margin: '0 auto' }}>
      <h1>Media measurement (dev-only)</h1>
      <p>
        Pick the measurement folder (kept outside the repo, SPEC_C_MEDIA.md §6). Name subfolders or
        files containing "camera" and "ai" so ground truth can be inferred automatically.
      </p>
      <input
        type="file"
        multiple
        // @ts-expect-error -- webkitdirectory is non-standard but supported in Chrome/Edge
        webkitdirectory=""
        onChange={(e) => void onFiles(e.target.files)}
        disabled={busy}
      />
      {busy && <p>{progress}</p>}

      {rows.length > 0 && (
        <>
          <h2>Summary</h2>
          <p>
            camera: {camera.length}, ai: {ai.length}, unknown: {rows.length - camera.length - ai.length}
          </p>
          <h3>aiScore (0-1)</h3>
          <pre>{JSON.stringify({ camera: stats(camera.map((r) => r.aiScore)), ai: stats(ai.map((r) => r.aiScore)) }, null, 2)}</pre>
          <h3>freqMetric (0-1, un-thresholded)</h3>
          <pre>
            {JSON.stringify(
              { camera: stats(camera.map((r) => r.freqMetric)), ai: stats(ai.map((r) => r.freqMetric)) },
              null,
              2,
            )}
          </pre>
          <h3>level counts</h3>
          <pre>
            {JSON.stringify(
              { camera: counts(camera.map((r) => r.level)), ai: counts(ai.map((r) => r.level)) },
              null,
              2,
            )}
          </pre>
          <h3>signal counts</h3>
          <pre>
            {JSON.stringify(
              {
                camera: counts(camera.flatMap((r) => r.signals)),
                ai: counts(ai.flatMap((r) => r.signals)),
              },
              null,
              2,
            )}
          </pre>
          <h3>raw rows (also logged to console as MEASUREMENT_RESULT)</h3>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead>
              <tr>
                {['name', 'group', 'aiScore', 'freqMetric', 'level', 'signals'].map((h) => (
                  <th key={h} style={{ border: '1px solid #888', padding: 4, textAlign: 'left' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td style={{ border: '1px solid #888', padding: 4 }}>{r.name}</td>
                  <td style={{ border: '1px solid #888', padding: 4 }}>{r.group}</td>
                  <td style={{ border: '1px solid #888', padding: 4 }}>{r.aiScore?.toFixed(3) ?? '-'}</td>
                  <td style={{ border: '1px solid #888', padding: 4 }}>{r.freqMetric?.toFixed(3) ?? '-'}</td>
                  <td style={{ border: '1px solid #888', padding: 4 }}>{r.level}</td>
                  <td style={{ border: '1px solid #888', padding: 4 }}>{r.signals.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

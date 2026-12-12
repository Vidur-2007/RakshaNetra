import type { CaseFile } from '@akshi/contracts';
import { useEffect, useState } from 'react';
import { warmup, type AnalysisResult } from '@/lib/engine';
import { loadResult, runAnalysis } from '@/lib/scan';
import { useAppStore } from '@/lib/store';

/** The sample case has no stored checks, so its texts are checked here: offline, nothing saved. */
async function sampleScans(c: CaseFile, lang: AnalysisResult['lang']) {
  await warmup(lang);
  const o = { lang, cloudAI: false, online: false };
  return Promise.all(
    c.inputs.flatMap((e) => {
      if (!e.preview) return [];
      if (e.kind === 'qr') return [runAnalysis({ kind: 'qr', qrPayload: e.preview }, o)];
      if (e.kind === 'text') return [runAnalysis({ kind: 'message', text: e.preview }, o)];
      return [];
    }),
  );
}

/** The text checks behind a case, riskiest first; null while they load. */
export function useScans(c: CaseFile): AnalysisResult[] | null {
  const lang = useAppStore((s) => s.lang);
  const [scans, setScans] = useState<AnalysisResult[] | null>(null);
  const ids = c.scanIds.join();
  useEffect(() => {
    let alive = true;
    const found: Promise<(AnalysisResult | null)[]> = ids
      ? Promise.all(ids.split(',').map(loadResult))
      : c.sample
        ? sampleScans(c, lang)
        : Promise.resolve([]);
    void found
      .catch((): (AnalysisResult | null)[] => [])
      .then((all) => {
        if (!alive) return;
        const ok = all.filter((r): r is AnalysisResult => r !== null);
        setScans(ok.sort((a, b) => b.riskScore - a.riskScore));
      });
    return () => {
      alive = false;
    };
    // `c` itself is left out on purpose: it changes with every step, and only these matter here
  }, [c.id, ids, c.sample, lang]);
  return scans;
}

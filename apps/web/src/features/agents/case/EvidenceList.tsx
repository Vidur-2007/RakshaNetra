import type { Evidence } from '@akshi/contracts';
import { CircleHelp, Copy, LoaderCircle, ShieldCheck, ShieldX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { verifyEvidence, type HashCheck } from './runs';
import { KindIcon } from './ui';
import { formatBytes, shortHash } from './view';

const RESULT = {
  match: { icon: ShieldCheck, tone: 'text-risk-safe' },
  mismatch: { icon: ShieldX, tone: 'text-risk-scam' },
  missing: { icon: CircleHelp, tone: 'text-text-2' },
} as const;

function Item({ evidence: e }: { evidence: Evidence }) {
  const { t } = useTranslation('agents');
  const [state, setState] = useState<HashCheck | 'idle' | 'busy'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(e.sha256);
      toast(t('evidence.copied'));
    } catch {
      toast(t('evidence.copyFailed'));
    }
  };
  const verify = async () => {
    setState('busy');
    setState(await verifyEvidence(e).catch((): HashCheck => 'missing'));
  };
  const result = state === 'idle' || state === 'busy' ? null : RESULT[state];
  return (
    <li className="flex gap-3 py-4 first:pt-0 last:pb-0">
      <KindIcon kind={e.kind} className="mt-1" />
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">{e.label}</p>
        <p className="mt-0.5 text-sm text-text-2">
          {t(`kind.${e.kind}`)} · {formatBytes(e.sizeBytes)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1">
          <span className="text-sm text-text-2">SHA-256</span>
          <code className="font-mono text-sm text-text" title={e.sha256}>
            {shortHash(e.sha256)}
          </code>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void copy()}
            aria-label={t('evidence.copy', { label: e.label })}
          >
            <Copy aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void verify()}
            disabled={state === 'busy'}
            aria-label={t('evidence.verifyLabel', { label: e.label })}
          >
            {state === 'busy' && <LoaderCircle className="animate-spin" aria-hidden />}
            {t('evidence.verify')}
          </Button>
        </div>
        <p role="status" className={cn('text-sm', result && 'mt-1.5')}>
          {result && (
            <span className="inline-flex items-start gap-1.5">
              <result.icon className={cn('mt-0.5 size-4 shrink-0', result.tone)} aria-hidden />
              {t(`evidence.${state}`)}
            </span>
          )}
        </p>
      </div>
    </li>
  );
}

export function EvidenceList({ evidence }: { evidence: readonly Evidence[] }) {
  const { t } = useTranslation('agents');
  if (!evidence.length) return <p className="text-text-2">{t('evidence.none')}</p>;
  return (
    <ul className="flex flex-col divide-y divide-glass-border">
      {evidence.map((e) => (
        <Item key={e.id} evidence={e} />
      ))}
    </ul>
  );
}

/**
 * SMS inbox triage (/case/sms-triage): an "SMS Backup & Restore" XML file, every received SMS
 * checked on the device (the engine offline plus the sender checks), the 20 riskiest listed.
 * Message text is untrusted data: shown as text, never followed.
 */
import {
  caseText,
  loadSmsSample,
  looksLikeSmsBackup,
  MAX_BACKUP_BYTES,
  parseSmsBackup,
  received,
  topRows,
  triageRow,
  type TriageFilter,
  type TriageRow,
} from '@akshi/agents';
import { ArrowLeft, FileUp, FlaskConical, FolderSearch, LoaderCircle } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { createHandoff } from '@/features/handoff';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { loadEngine } from '@/lib/engineLoader';
import { TONE_COLOR, riskTone } from '@/lib/risk';
import { buildRequest, MAX_INPUT } from '@/lib/scan';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Chip, FindingList, Note, PageTitle, SampleBadge } from '../case/ui';
import { formatTime } from '../case/view';

/** received messages checked from one backup, newest first */
export const TRIAGE_MAX = 1000;
const BATCH = 20;

type Lang = ReturnType<typeof useAppStore.getState>['lang'];

/** Parses the backup and scores every received SMS; `onProgress(done, total)` after each batch. */
export async function triageBackup(
  xml: string,
  lang: Lang,
  onProgress: (done: number, total: number) => void = () => undefined,
): Promise<TriageRow[] | 'not_backup' | 'empty'> {
  if (!looksLikeSmsBackup(xml)) return 'not_backup';
  const { analyze } = await loadEngine();
  const list = received(parseSmsBackup(xml)).slice(0, TRIAGE_MAX);
  if (!list.length) return 'empty';
  const rows: TriageRow[] = [];
  for (let i = 0; i < list.length; i += BATCH) {
    const batch = list.slice(i, i + BATCH);
    const results = await Promise.all(
      batch.map((s) =>
        analyze(
          buildRequest(s.body.slice(0, MAX_INPUT), 'message', {
            lang,
            cloudAI: false,
            online: false,
            blocklist: [],
          }),
        ),
      ),
    );
    results.forEach((r, j) => rows.push(triageRow(i + j, batch[j]!, r)));
    onProgress(rows.length, list.length);
  }
  return rows;
}

async function readText(file: Blob): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('could not read the file'));
    reader.readAsText(file);
  });
}

type State =
  | { stage: 'idle' }
  | { stage: 'running'; done: number; total: number }
  | { stage: 'done'; rows: TriageRow[]; sample: boolean }
  | { stage: 'problem'; problem: 'not_backup' | 'empty' | 'too_big' | 'failed' };

export default function SmsTriagePage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('sms.title'));
  const lang = useAppStore((s) => s.lang);
  const [state, setState] = useState<State>({ stage: 'idle' });
  const picker = useRef<HTMLInputElement>(null);

  const run = async (getXml: () => Promise<string>, sample: boolean) => {
    setState({ stage: 'running', done: 0, total: 0 });
    try {
      const out = await triageBackup(await getXml(), lang, (done, total) =>
        setState({ stage: 'running', done, total }),
      );
      setState(
        typeof out === 'string'
          ? { stage: 'problem', problem: out }
          : { stage: 'done', rows: out, sample },
      );
    } catch {
      setState({ stage: 'problem', problem: 'failed' });
    }
  };

  const open = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) return setState({ stage: 'problem', problem: 'too_big' });
    await run(() => readText(file), false);
  };

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6 lg:pt-12">
      <Link
        to="/case"
        className={buttonVariants({ variant: 'ghost', size: 'sm', className: '-ml-2' })}
      >
        <ArrowLeft aria-hidden />
        {t('allCases')}
      </Link>
      <div className="mt-3">
        <PageTitle>{t('sms.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('sms.intro')}</p>

      <div className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6">
        <input
          ref={picker}
          type="file"
          accept=".xml,text/xml,application/xml"
          hidden
          aria-label={t('sms.choose')}
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="lg"
            disabled={state.stage === 'running'}
            onClick={() => picker.current?.click()}
          >
            <FileUp aria-hidden />
            {t('sms.choose')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={state.stage === 'running'}
            onClick={() => void run(loadSmsSample, true)}
          >
            <FlaskConical aria-hidden />
            {t('sms.useSample')}
          </Button>
        </div>
        <p className="text-sm text-text-2">{t('sms.how')}</p>
        <p className="text-sm text-text-2">{t('sms.privacy')}</p>
      </div>

      <div className="mt-5" aria-live="polite">
        {state.stage === 'running' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {state.total
              ? t('sms.progress', { done: state.done, total: state.total })
              : t('sms.reading')}
          </p>
        )}
        {state.stage === 'problem' && (
          <p role="alert" className="text-text">
            {t(`sms.problem.${state.problem}`)}
          </p>
        )}
        {state.stage === 'done' && <Results rows={state.rows} sample={state.sample} />}
      </div>
    </section>
  );
}

const VERDICTS: TriageFilter['verdict'][] = ['all', 'scam', 'suspicious'];

export function Results({ rows, sample }: { rows: TriageRow[]; sample: boolean }) {
  const { t } = useTranslation('agents');
  const [filter, setFilter] = useState<TriageFilter>({ verdict: 'all', senderWarnings: false });
  const top = useMemo(() => topRows(rows, filter), [rows, filter]);
  const flagged = rows.filter((r) => r.verdict !== 'no_signs').length;

  return (
    <div className="flex flex-col gap-4" data-testid="sms-results">
      <div className="surface flex flex-col gap-3 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-text">
            {t('sms.summary', { count: rows.length, flagged })}
          </p>
          {sample && <SampleBadge />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label={t('sms.filter')} className="flex flex-wrap gap-1.5">
            {VERDICTS.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={filter.verdict === v}
                onClick={() => setFilter((f) => ({ ...f, verdict: v }))}
                className={cn(
                  'inline-flex min-h-9 items-center rounded-chip border px-3 text-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-brand',
                  filter.verdict === v
                    ? 'border-brand bg-brand/10 text-text'
                    : 'border-glass-border bg-surface text-text-2 hover:bg-surface-2',
                )}
              >
                {t(`sms.verdict.${v}`)}
              </button>
            ))}
          </div>
          <label className="flex min-h-9 items-center gap-2 text-sm text-text">
            <input
              type="checkbox"
              checked={filter.senderWarnings}
              onChange={(e) => setFilter((f) => ({ ...f, senderWarnings: e.target.checked }))}
              className="size-4 accent-brand"
            />
            {t('sms.senderOnly')}
          </label>
        </div>
      </div>

      {top.length === 0 && <p className="text-text-2">{t('sms.noneMatch')}</p>}
      {top.length > 0 && (
        <ol className="flex flex-col gap-3" data-testid="sms-top">
          {top.map((r) => (
            <SmsRow key={r.index} r={r} />
          ))}
        </ol>
      )}
      <Note icon={FolderSearch}>{t('sms.note')}</Note>
    </div>
  );
}

function SmsRow({ r }: { r: TriageRow }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const navigate = useNavigate();
  const openCase = () => {
    const id = createHandoff({ text: caseText(r.sms), source: 'intake' });
    void navigate(`/case/new?h=${encodeURIComponent(id)}`);
  };
  return (
    <li className="surface flex flex-col gap-2 p-4" data-sms={r.sms.address}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-sm text-text">
          <span
            className="size-2.5 rounded-full"
            style={{ background: TONE_COLOR[riskTone(r.risk)] }}
            aria-hidden
          />
          <span className="sr-only">{t('risk')} </span>
          {Math.round(r.risk)}
        </span>
        <Chip>{t(`verdict.${r.verdict}`, { ns: 'translation' })}</Chip>
        <span className="min-w-0 font-mono text-sm break-all text-text">{r.sms.address}</span>
        {r.sms.date > 0 && (
          <span className="ml-auto text-xs text-text-2">
            {formatTime(new Date(r.sms.date).toISOString(), lang)}
          </span>
        )}
      </div>
      <p className="line-clamp-4 text-sm break-words whitespace-pre-line text-text">{r.sms.body}</p>
      {r.findings.length > 0 && <FindingList findings={r.findings} />}
      <div>
        <Button type="button" variant="outline" size="sm" onClick={openCase}>
          <FolderSearch aria-hidden />
          {t('sms.open')}
        </Button>
      </div>
    </li>
  );
}

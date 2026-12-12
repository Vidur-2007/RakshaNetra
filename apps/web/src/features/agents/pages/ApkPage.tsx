/** /modules/apk: which permissions does this Android app ask for? (docs/SPEC_A_AGENTS.md §8.3) */
import {
  loadApk,
  type ApkOutcome,
  type ApkProblem,
  type ApkReport,
  type WatchedPermission,
} from '@akshi/agents';
import {
  CircleAlert,
  CircleDashed,
  Eye,
  FileUp,
  Info,
  LoaderCircle,
  PackageSearch,
  ShieldQuestion,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { takeHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { cn } from '@/lib/utils';
import { Facts, Note, PageTitle, SampleBadge, Section } from '../case/ui';
import { formatBytes } from '../case/view';

/** The same cap as the reader's MAX_APK_BYTES, here so the page can say it before fflate loads. */
const MAX_BYTES = 100 * 1024 * 1024;
const SAMPLE_NAME = 'kyc-update.apk';

type Problem = ApkProblem | 'read_failed';
type Shown =
  | { state: 'reading'; file: string }
  | { state: 'problem'; file: string; problem: Problem }
  | { state: 'done'; file: string; report: ApkReport; sample: boolean };

const OUTCOME: Record<ApkOutcome, { icon: LucideIcon; tone: string }> = {
  watched: { icon: CircleAlert, tone: 'text-risk-warn' },
  // no tick: a short permission list does not make an app harmless
  none_watched: { icon: ShieldQuestion, tone: 'text-text-2' },
  no_permissions: { icon: CircleDashed, tone: 'text-text-2' },
};

async function read(name: string, bytes: () => Promise<Uint8Array>): Promise<Shown> {
  try {
    const { readApk } = await loadApk();
    const read = readApk(await bytes());
    return read.ok
      ? { state: 'done', file: name, report: read.report, sample: false }
      : { state: 'problem', file: name, problem: read.problem };
  } catch {
    return { state: 'problem', file: name, problem: 'read_failed' };
  }
}

function Explained({
  title,
  why,
  name,
  icon: Icon,
}: {
  title: string;
  why: string;
  name: ReactNode;
  icon: LucideIcon;
}) {
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 size-5 shrink-0 text-risk-warn" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-text">{why}</p>
        <p className="mt-0.5 font-mono text-xs break-all text-text-2">{name}</p>
      </div>
    </li>
  );
}

function Report({ shown }: { shown: Extract<Shown, { state: 'done' }> }) {
  const { t } = useTranslation('agents');
  const { report } = shown;
  const { icon: Icon, tone } = OUTCOME[report.outcome];
  const watched = report.permissions.filter(
    (p): p is typeof p & { watched: WatchedPermission } => p.watched !== null,
  );
  const other = report.permissions.filter((p) => p.watched === null);
  const rows: [string, ReactNode, boolean?][] = [[t('apk.file'), shown.file, true]];
  if (report.package) rows.push([t('apk.package'), report.package, true]);
  if (report.versionName !== null || report.versionCode !== null)
    rows.push([
      t('apk.version'),
      [report.versionName, report.versionCode !== null && `(${report.versionCode})`]
        .filter(Boolean)
        .join(' '),
    ]);
  return (
    <div className="flex flex-col gap-5" data-testid="apk-result">
      <section className="surface p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            className="flex min-w-0 flex-1 items-center gap-2.5 text-lg font-semibold"
            data-outcome={report.outcome}
          >
            <Icon className={cn('size-6 shrink-0', tone)} aria-hidden />
            {t(`apkOutcome.${report.outcome}`)}
          </h2>
          {shown.sample && <SampleBadge />}
        </div>
        <p className="mt-1 text-text">{t(`apkHint.${report.outcome}`)}</p>
        <div className="mt-4">
          <Facts rows={rows} />
        </div>
        {report.fromBundle && <p className="mt-3 text-sm text-text-2">{t('apk.bundle')}</p>}
      </section>

      {report.services.length > 0 && (
        <Section title={t('apk.servicesTitle')}>
          <ul className="flex flex-col divide-y divide-glass-border" data-testid="apk-services">
            {report.services.map((s, i) => (
              <Explained
                key={`${s.kind}-${i}`}
                icon={Eye}
                title={t(`apkService.${s.kind}.title`)}
                why={t(`apkService.${s.kind}.why`)}
                name={s.name ?? '—'}
              />
            ))}
          </ul>
        </Section>
      )}

      {watched.length > 0 && (
        <Section title={t('apk.watchedTitle')}>
          <ul className="flex flex-col divide-y divide-glass-border" data-testid="apk-watched">
            {watched.map((p) => (
              <Explained
                key={p.name}
                icon={CircleAlert}
                title={t(`apkPerm.${p.watched}.title`)}
                why={t(`apkPerm.${p.watched}.why`)}
                name={p.name}
              />
            ))}
          </ul>
        </Section>
      )}

      {other.length > 0 && (
        <details className="surface p-4 sm:px-6" data-testid="apk-other">
          <summary className="min-h-tap cursor-pointer content-center rounded-chip font-medium outline-none focus-visible:outline-2 focus-visible:outline-brand">
            {t('apk.otherTitle', { count: other.length })}
          </summary>
          <ul className="mt-2 flex flex-col gap-1 font-mono text-sm break-all text-text-2">
            {other.map((p) => (
              <li key={p.name}>{p.name}</li>
            ))}
          </ul>
        </details>
      )}

      <Note icon={Info}>{t('apk.limits')}</Note>
    </div>
  );
}

export default function ApkPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('nav.apk', { ns: 'translation' }));
  const [shown, setShown] = useState<Shown | null>(null);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const run = useRef(0);

  const show = useCallback(async (file: string, next: () => Promise<Shown>) => {
    const mine = ++run.current;
    setShown({ state: 'reading', file });
    const result = await next();
    if (mine !== run.current) return;
    setShown(result);
    results.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, []);

  const readFile = useCallback(
    (file: File) =>
      show(file.name, async () =>
        file.size > MAX_BYTES
          ? { state: 'problem', file: file.name, problem: 'too_big' }
          : read(file.name, async () => new Uint8Array(await file.arrayBuffer())),
      ),
    [show],
  );

  const trySample = () =>
    show(SAMPLE_NAME, async () => {
      const shown = await read(SAMPLE_NAME, async () => (await loadApk()).sampleApk());
      return shown.state === 'done' ? { ...shown, sample: true } : shown;
    });

  // StrictMode runs effects twice, and a handoff can be taken only once
  const taken = useRef(false);
  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    const id = new URLSearchParams(window.location.search).get('h');
    const file = id ? takeHandoff(id)?.files?.[0] : undefined;
    if (file) void readFile(file);
  }, [readFile]);

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 pb-8 sm:px-6 lg:pt-12">
      <PageTitle nav="apk" />
      <p className="mt-2 max-w-2xl text-text-2">{t('apk.intro')}</p>

      <div
        className={cn(
          'surface mt-5 flex flex-col items-start gap-3 border-dashed p-4 sm:p-6',
          dragging && 'border-brand',
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (!file) return;
          e.preventDefault();
          void readFile(file);
        }}
      >
        <Button type="button" size="lg" onClick={() => picker.current?.click()}>
          <FileUp aria-hidden />
          {t('apk.choose')}
        </Button>
        <p className="text-sm text-text-2">{t('apk.drop', { size: formatBytes(MAX_BYTES) })}</p>
        <input
          ref={picker}
          type="file"
          accept=".apk,.apks,.xapk,application/vnd.android.package-archive"
          hidden
          data-testid="apk-file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void readFile(file);
          }}
        />
      </div>

      <Section
        title={t('apk.samples')}
        hint={t('apk.sampleNote')}
        extra={<SampleBadge />}
        className="mt-5"
      >
        <button
          type="button"
          onClick={() => void trySample()}
          className="inline-flex min-h-tap items-center gap-2 rounded-chip border border-glass-border bg-surface px-3.5 text-sm text-text transition-colors outline-none hover:border-brand/40 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <PackageSearch className="size-4 text-text-2" aria-hidden />
          {t('apk.sample')}
        </button>
      </Section>

      <div className="mt-5">
        <Note icon={ShieldQuestion}>{t('apk.advice')}</Note>
      </div>

      <div ref={results} className="mt-6 scroll-mt-20" aria-live="polite">
        {shown?.state === 'reading' && (
          <p role="status" className="flex items-center gap-2 text-sm text-text-2">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            {t('apk.reading')}
          </p>
        )}
        {shown?.state === 'problem' && (
          <section
            className="surface p-4 sm:p-6"
            data-testid="apk-problem"
            data-problem={shown.problem}
          >
            <p role="alert" className="flex items-start gap-2.5">
              <CircleAlert className="mt-0.5 size-5 shrink-0 text-risk-warn" aria-hidden />
              <span>
                <span className="block font-mono text-sm break-all text-text-2">{shown.file}</span>
                {t(`apkProblem.${shown.problem}`, { size: formatBytes(MAX_BYTES) })}
              </span>
            </p>
          </section>
        )}
        {shown?.state === 'done' && <Report shown={shown} />}
      </div>
    </section>
  );
}

/**
 * /case/office: is this PDF, Word, Excel or PowerPoint attachment rigged or edited? Macros, code, DDE
 * fields, embedded programs and locked files, read on the device. The file is never opened or
 * run, and nothing from it is quoted.
 */
import { loadOffice, type OfficeApp, type OfficeProblem } from '@akshi/agents';
import type { Finding } from '@akshi/contracts';
import { ArrowLeft, FileUp, FlaskConical, LoaderCircle, ShieldQuestion } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { FindingList, Note, PageTitle, SampleBadge } from '../case/ui';

/** The reader's MAX_OFFICE_BYTES, here so the page can say it before fflate loads. */
const MAX_BYTES = 50 * 1024 * 1024;
const ACCEPT = '.pdf,.doc,.docx,.docm,.dot,.dotx,.dotm,.xls,.xlsx,.xlsm,.xlsb,.ppt,.pptx,.pptm';

type State =
  | { stage: 'idle' }
  | { stage: 'reading' }
  | { stage: 'done'; file: string; app: OfficeApp; findings: Finding[]; sample: boolean }
  | { stage: 'problem'; problem: OfficeProblem | 'failed' };

async function bytesOf(file: Blob): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') return new Uint8Array(await file.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('could not read the file'));
    reader.readAsArrayBuffer(file);
  });
}

export default function OfficePage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('office.title'));
  const [state, setState] = useState<State>({ stage: 'idle' });
  const picker = useRef<HTMLInputElement>(null);

  const run = async (file: string, sample: boolean, get: () => Promise<Uint8Array>) => {
    setState({ stage: 'reading' });
    try {
      const { readOffice } = await loadOffice();
      const r = readOffice(await get());
      setState(
        r.ok
          ? { stage: 'done', file, app: r.app, findings: r.findings, sample }
          : { stage: 'problem', problem: r.problem },
      );
    } catch {
      setState({ stage: 'problem', problem: 'failed' });
    }
  };

  const open = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) return setState({ stage: 'problem', problem: 'too_big' });
    void run(file.name, false, () => bytesOf(file));
  };

  const sample = () =>
    void run('offer-letter.docm', true, async () => {
      const { sampleDocx } = await loadOffice();
      return sampleDocx({ macros: true, remoteTemplate: true });
    });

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
        <PageTitle>{t('office.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('office.intro')}</p>

      <div className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6">
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          aria-label={t('office.choose')}
          onChange={(e) => {
            open(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="lg"
            disabled={state.stage === 'reading'}
            onClick={() => picker.current?.click()}
          >
            <FileUp aria-hidden />
            {t('office.choose')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={state.stage === 'reading'}
            onClick={sample}
          >
            <FlaskConical aria-hidden />
            {t('office.useSample')}
          </Button>
        </div>
        <p className="text-sm text-text-2">{t('office.privacy')}</p>
      </div>

      <div className="mt-5" aria-live="polite">
        {state.stage === 'reading' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {t('office.reading')}
          </p>
        )}
        {state.stage === 'problem' && (
          <p role="alert" className="text-text">
            {t(`office.problem.${state.problem}`)}
          </p>
        )}
        {state.stage === 'done' && (
          <div className="surface flex flex-col gap-3 p-4 sm:p-6" data-testid="office-results">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 font-mono text-sm break-all text-text">{state.file}</p>
              {state.sample && <SampleBadge />}
            </div>
            <p className="font-medium text-text">
              {state.findings.length
                ? t('office.found', { count: state.findings.length })
                : t('office.none')}
            </p>
            {state.findings.length > 0 && <FindingList findings={state.findings} />}
            <Note icon={ShieldQuestion}>{t('office.note')}</Note>
          </div>
        )}
      </div>
    </section>
  );
}

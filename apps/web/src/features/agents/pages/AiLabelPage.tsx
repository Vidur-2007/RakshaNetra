/**
 * /case/ai-label: does this image file say it was made with AI? Reads the labels AI tools leave in
 * PNG, JPEG and WebP files, on the device. The picture itself is not judged here: that is the
 * image check at /media.
 */
import { loadOffice } from '@akshi/agents';
import type { Finding } from '@akshi/contracts';
import { ArrowLeft, FlaskConical, ImageUp, LoaderCircle, ShieldQuestion } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { FindingList, Note, PageTitle, SampleBadge } from '../case/ui';

/** The reader's MAX_IMAGE_BYTES, here so the page can say it before the reader loads. */
const MAX_BYTES = 30 * 1024 * 1024;
const ACCEPT = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

type State =
  | { stage: 'idle' }
  | { stage: 'reading' }
  | { stage: 'done'; file: string; findings: Finding[]; sample: boolean }
  | { stage: 'problem'; problem: 'too_big' | 'not_image' | 'failed' };

async function bytesOf(file: Blob): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') return new Uint8Array(await file.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('could not read the file'));
    reader.readAsArrayBuffer(file);
  });
}

export default function AiLabelPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('aiLabel.title'));
  const [state, setState] = useState<State>({ stage: 'idle' });
  const picker = useRef<HTMLInputElement>(null);

  const run = async (file: string, sample: boolean, get: () => Promise<Uint8Array>) => {
    setState({ stage: 'reading' });
    try {
      const { readImageLabels } = await loadOffice();
      const r = readImageLabels(await get());
      setState(
        r.ok
          ? { stage: 'done', file, findings: r.findings, sample }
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
    void run('officer-id.png', true, async () => {
      const { sampleAiPng } = await loadOffice();
      return sampleAiPng({ prompt: true });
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
        <PageTitle>{t('aiLabel.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('aiLabel.intro')}</p>

      <div className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6">
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          aria-label={t('aiLabel.choose')}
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
            <ImageUp aria-hidden />
            {t('aiLabel.choose')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={state.stage === 'reading'}
            onClick={sample}
          >
            <FlaskConical aria-hidden />
            {t('aiLabel.useSample')}
          </Button>
        </div>
        <p className="text-sm text-text-2">{t('aiLabel.privacy')}</p>
      </div>

      <div className="mt-5" aria-live="polite">
        {state.stage === 'reading' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {t('aiLabel.reading')}
          </p>
        )}
        {state.stage === 'problem' && (
          <p role="alert" className="text-text">
            {t(`aiLabel.problem.${state.problem}`)}
          </p>
        )}
        {state.stage === 'done' && (
          <div className="surface flex flex-col gap-3 p-4 sm:p-6" data-testid="ai-label-results">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 font-mono text-sm break-all text-text">{state.file}</p>
              {state.sample && <SampleBadge />}
            </div>
            <FindingList findings={state.findings} />
            <Note icon={ShieldQuestion}>
              {t('aiLabel.note')}{' '}
              <Link to="/media" className="text-brand underline underline-offset-2">
                {t('aiLabel.mediaLink')}
              </Link>
            </Note>
          </div>
        )}
      </div>
    </section>
  );
}

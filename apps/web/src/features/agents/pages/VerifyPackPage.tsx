/**
 * Verify an evidence pack (/case/verify-pack): opens a pack made by "Download evidence pack",
 * hashes every file again and compares it with the manifest and the case. On the device only.
 */
import { loadPack, type FileCheck, type PackCheck } from '@akshi/agents';
import { ArrowLeft, FileArchive, LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { blobBytes } from '../case/pack';
import { Chip, Note, PageTitle } from '../case/ui';

const CHECK_COLOR: Record<FileCheck, string> = {
  match: 'var(--risk-safe)',
  mismatch: 'var(--risk-scam)',
  missing: 'var(--risk-scam)',
  not_included: 'var(--text-2)',
};

export async function checkPackFile(file: Blob): Promise<PackCheck> {
  const { verifyEvidencePack, MAX_PACK_BYTES } = await loadPack();
  if (file.size > MAX_PACK_BYTES)
    return { ok: false, error: 'too_big', files: [], unlisted: [], caseDisagrees: false };
  return verifyEvidencePack(await blobBytes(file));
}

type State =
  | { stage: 'idle' }
  | { stage: 'running'; name: string }
  | { stage: 'done'; name: string; check: PackCheck }
  | { stage: 'failed' };

export default function VerifyPackPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('verifyPack.title'));
  const [state, setState] = useState<State>({ stage: 'idle' });
  const inputId = useId();

  const open = async (file: File | undefined) => {
    if (!file) return;
    setState({ stage: 'running', name: file.name });
    try {
      setState({ stage: 'done', name: file.name, check: await checkPackFile(file) });
    } catch {
      setState({ stage: 'failed' });
    }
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
        <PageTitle>{t('verifyPack.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('verifyPack.intro')}</p>

      <div className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6">
        <label
          htmlFor={inputId}
          className={buttonVariants({ size: 'lg', className: 'w-fit cursor-pointer' })}
        >
          <FileArchive aria-hidden />
          {t('verifyPack.choose')}
        </label>
        <input
          id={inputId}
          type="file"
          accept=".zip,application/zip"
          className="sr-only"
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <p className="text-sm text-text-2">{t('verifyPack.privacy')}</p>
      </div>

      <div className="mt-5" aria-live="polite">
        {state.stage === 'running' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {t('verifyPack.running', { name: state.name })}
          </p>
        )}
        {state.stage === 'failed' && <p className="text-text-2">{t('verifyPack.failed')}</p>}
        {state.stage === 'done' && <PackResult check={state.check} name={state.name} />}
      </div>
    </section>
  );
}

const short = (h: string) => `${h.slice(0, 12)}…${h.slice(-6)}`;

export function PackResult({ check, name }: { check: PackCheck; name: string }) {
  const { t } = useTranslation('agents');
  if (check.error) {
    return (
      <div className="surface p-4 sm:p-6" data-testid="pack-result">
        <p className="font-medium text-text">{t(`verifyPack.error.${check.error}`, { name })}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4" data-testid="pack-result">
      <div className="surface p-4 sm:p-6">
        <p className="text-lg font-semibold text-text">
          {check.ok ? t('verifyPack.ok') : t('verifyPack.changed')}
        </p>
        {check.manifest && (
          <p className="mt-1 text-sm break-words text-text-2">
            {t('verifyPack.made', {
              id: check.manifest.caseId.slice(0, 8),
              date: check.manifest.generatedAt,
            })}
          </p>
        )}
        {check.caseDisagrees && <p className="mt-2 text-text">{t('verifyPack.caseDisagrees')}</p>}
        {check.unlisted.length > 0 && (
          <p className="mt-2 break-words text-text">
            {t('verifyPack.unlisted', { files: check.unlisted.join(', ') })}
          </p>
        )}
        <ul className="mt-4 flex flex-col divide-y divide-glass-border">
          {check.files.map((f) => (
            <li key={f.evidenceId} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <Chip color={CHECK_COLOR[f.check]}>{t(`verifyPack.check.${f.check}`)}</Chip>
                <span className="min-w-0 font-medium break-words text-text">{f.label}</span>
              </div>
              <p className="font-mono text-xs break-all text-text-2">
                {t('verifyPack.recorded')} {short(f.sha256)}
                {f.actualSha256 && f.actualSha256 !== f.sha256 && (
                  <>
                    {' · '}
                    {t('verifyPack.now')} {short(f.actualSha256)}
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <Note icon={FileArchive}>{t('verifyPack.note')}</Note>
    </div>
  );
}

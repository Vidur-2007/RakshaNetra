import type { CaseFile } from '@akshi/contracts';
import {
  ChevronRight,
  FlaskConical,
  FolderSearch,
  MessagesSquare,
  Plus,
  ScanSearch,
  PhoneCall,
  Shuffle,
  FileArchive,
  Radar,
  Inbox,
  FileWarning,
  ListChecks,
  UserSearch,
  ScanEye,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { isRunning, openSampleCase, useCases } from '../case/runs';
import { KindIcon, PageTitle, SampleBadge, StageChip } from '../case/ui';
import { caseStage, formatTime } from '../case/view';

function CaseRow({ c }: { c: CaseFile }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const stage = caseStage(c, isRunning(c.id));
  const kinds = [...new Set(c.inputs.map((e) => e.kind))];
  return (
    <li>
      <Link
        to={`/case/${encodeURIComponent(c.id)}`}
        className="surface flex items-center gap-3 p-4 transition-colors outline-none hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-brand sm:p-5"
      >
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-medium break-words">{c.title}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <StageChip c={c} stage={stage} />
            {stage === 'decided' && (
              <span className="text-sm text-text-2">
                {t('risk')} <span className="font-mono text-text">{Math.round(c.riskScore)}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              {kinds.map((k) => (
                <span key={k} title={t(`kind.${k}`)}>
                  <KindIcon kind={k} />
                  <span className="sr-only">{t(`kind.${k}`)}</span>
                </span>
              ))}
            </span>
            {c.sample && <SampleBadge />}
          </div>
          <p className="mt-2 text-sm text-text-2">{formatTime(c.createdAt, lang)}</p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-text-2" aria-hidden />
      </Link>
    </li>
  );
}

function SampleButton() {
  const { t } = useTranslation('agents');
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      void navigate(`/case/${encodeURIComponent(await openSampleCase())}`);
    } catch {
      toast(t('list.sampleFailed'));
      setBusy(false);
    }
  };
  return (
    <Button variant="outline" size="lg" disabled={busy} onClick={() => void open()}>
      <FlaskConical aria-hidden />
      {t('list.trySample')}
    </Button>
  );
}

export default function CaseListPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('nav.case', { ns: 'translation' }));
  const cases = useCases();
  return (
    <section className="mx-auto w-full max-w-4xl px-4 pt-8 sm:px-6 lg:pt-12">
      <PageTitle />
      <p className="mt-2 max-w-2xl text-text-2">{t('list.intro')}</p>
      {cases?.length === 0 ? (
        <div className="surface mt-6 flex flex-col items-center gap-3 px-5 py-10 text-center">
          <FolderSearch className="size-10 text-text-2" aria-hidden />
          <h2 className="text-lg font-semibold">{t('list.emptyTitle')}</h2>
          <p className="max-w-md text-text-2">{t('list.emptyBody')}</p>
          <div className="mt-2 flex w-full flex-col justify-center gap-3 sm:flex-row">
            <Link to="/check" className={cn(buttonVariants({ size: 'lg' }))}>
              <ScanSearch aria-hidden />
              {t('list.check')}
            </Link>
            <SampleButton />
          </div>
          <p className="text-sm text-text-2">{t('list.sampleNote')}</p>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link to="/case/new" className={cn(buttonVariants({ size: 'lg' }))}>
              <Plus aria-hidden />
              {t('list.new')}
            </Link>
            <SampleButton />
          </div>
          {cases === null ? (
            <p className="mt-6 text-text-2">{t('loading')}</p>
          ) : (
            <ul className="mt-6 flex flex-col gap-3">
              {cases.map((c) => (
                <CaseRow key={c.id} c={c} />
              ))}
            </ul>
          )}
        </>
      )}
      <Tools />
    </section>
  );
}

/** Extra tools that work with cases; reached from here, not from the menus. */
function Tools() {
  const { t } = useTranslation('agents');
  const tools = [
    { to: '/case/new', icon: MessagesSquare, key: 'chat' },
    { to: '/case/robustness', icon: Shuffle, key: 'lab' },
    { to: '/case/caller', icon: PhoneCall, key: 'caller' },
    { to: '/case/verify-pack', icon: FileArchive, key: 'verifyPack' },
    { to: '/case/lookalikes', icon: Radar, key: 'lookalikes' },
    { to: '/case/sms-triage', icon: Inbox, key: 'sms' },
    { to: '/case/office', icon: FileWarning, key: 'office' },
    { to: '/case/recovery', icon: ListChecks, key: 'recovery' },
    { to: '/case/profile', icon: UserSearch, key: 'profile' },
    { to: '/case/ai-label', icon: ScanEye, key: 'aiLabel' },
    { to: '/case/alerts', icon: Megaphone, key: 'alerts' },
    { to: '/case/checkup', icon: ShieldCheck, key: 'checkup' },
  ] as const;
  return (
    <section className="mt-10" aria-labelledby="case-tools">
      <h2 id="case-tools" className="text-sm font-medium tracking-wide text-text-2 uppercase">
        {t('tools.title')}
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {tools.map(({ to, icon: Icon, key }) => (
          <li key={key}>
            <Link
              to={to}
              className="surface flex h-full items-start gap-3 p-4 transition-colors hover:border-brand"
            >
              <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
              <span>
                <span className="block font-medium text-text">{t(`tools.${key}`)}</span>
                <span className="mt-0.5 block text-sm text-text-2">{t(`tools.${key}Hint`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

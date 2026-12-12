/** /payment/:id: what one payment screenshot says, and what the checks found */
import type { PaymentScreenshotReport } from '@akshi/contracts';
import {
  CircleAlert,
  CircleDashed,
  FolderPlus,
  ImageUp,
  ScanText,
  SearchX,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { createHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { PageTitle, SampleBadge, Section } from '../case/ui';
import { formatTime } from '../case/view';
import { ConfirmInBank, isSampleReceipt, PaymentChecks, PaymentFields } from '../payment/parts';
import { pictureOf, useReport } from '../payment/reports';

// no tick for "no problems found": it would look like proof that the money came
const OUTCOME: Record<PaymentScreenshotReport['outcome'], { icon: LucideIcon; tone: string }> = {
  issues_found: { icon: CircleAlert, tone: 'text-risk-scam' },
  no_issues_found: { icon: ScanText, tone: 'text-text-2' },
  unreadable: { icon: CircleDashed, tone: 'text-text-2' },
};

function Picture({ file }: { file: File }) {
  const { t } = useTranslation('agents');
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return url ? (
    <img
      src={url}
      alt={t('payment.picture')}
      className="mx-auto max-h-[60dvh] w-auto rounded-card border border-glass-border object-contain"
    />
  ) : null;
}

function Report({ report: r }: { report: PaymentScreenshotReport }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const navigate = useNavigate();
  const picture = pictureOf(r.id);
  const { icon: Icon, tone } = OUTCOME[r.outcome];
  return (
    <section className="mx-auto w-full max-w-5xl px-4 pt-8 pb-8 sm:px-6 lg:pt-12">
      <PageTitle nav="payment">
        <span className="flex items-center gap-2.5" data-testid="payment-outcome">
          <Icon className={cn('size-6 shrink-0', tone)} aria-hidden />
          {t(`payment.${r.outcome}`)}
        </span>
      </PageTitle>
      <p className="mt-2 max-w-2xl text-text">{t(`paymentHint.${r.outcome}`)}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-2">
        <span className="break-all">{r.evidence.label}</span>
        <span>{formatTime(r.createdAt, lang)}</span>
        {isSampleReceipt(r) && <SampleBadge />}
      </div>

      <div
        className={cn(
          'mt-6 grid items-start gap-5',
          picture && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]',
        )}
      >
        <div className="flex min-w-0 flex-col gap-5">
          <Section title={t('payment.fields')}>
            <PaymentFields fields={r.fields} />
          </Section>
          {r.checks.length > 0 && (
            <Section title={t('payment.checks')}>
              <PaymentChecks checks={r.checks} />
            </Section>
          )}
          {r.ocrText && (
            <details className="surface p-4 sm:px-6">
              <summary className="min-h-tap cursor-pointer content-center rounded-chip text-sm text-text-2 outline-none focus-visible:outline-2 focus-visible:outline-brand">
                {t('payment.text')}
              </summary>
              <p className="mt-2 font-mono text-sm break-words whitespace-pre-wrap">{r.ocrText}</p>
            </details>
          )}
        </div>
        {picture && <Picture file={picture} />}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {picture && (
          <Button
            type="button"
            size="lg"
            onClick={() => {
              const h = createHandoff({ files: [picture], source: 'intake' });
              void navigate(`/case/new?h=${encodeURIComponent(h)}`);
            }}
          >
            <FolderPlus aria-hidden />
            {t('payment.addToCase')}
          </Button>
        )}
        <Link to="/payment" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
          <ImageUp aria-hidden />
          {t('payment.another')}
        </Link>
      </div>
      {!picture && <p className="mt-2 text-sm text-text-2">{t('payment.chooseAgain')}</p>}
      <div className="mt-5">
        <ConfirmInBank />
      </div>
    </section>
  );
}

export default function PaymentReportPage() {
  const { t } = useTranslation('agents');
  const { id = '' } = useParams();
  usePageTitle(t('nav.payment', { ns: 'translation' }));
  const load = useReport(id);
  if (load.state === 'ready') return <Report key={id} report={load.report} />;
  if (load.state === 'loading')
    return (
      <section className="mx-auto w-full max-w-5xl px-4 pt-8 sm:px-6 lg:pt-12">
        <PageTitle nav="payment" />
        <p role="status" className="mt-2 text-text-2">
          {t('loading')}
        </p>
      </section>
    );
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-4 pt-16 pb-8 text-center">
      <SearchX className="mb-4 size-10 text-text-2" aria-hidden />
      <PageTitle nav="payment">{t('payment.missingTitle')}</PageTitle>
      <p className="mt-2 text-text-2">{t('payment.missingBody')}</p>
      <Link to="/payment" className={buttonVariants({ size: 'lg', className: 'mt-6' })}>
        {t('payment.another')}
      </Link>
    </section>
  );
}

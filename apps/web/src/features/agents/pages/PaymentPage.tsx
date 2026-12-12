/** /payment: choose a payment screenshot, or take one from another page with ?h= */
import { ChevronRight, Image, ImageUp, LoaderCircle } from 'lucide-react';
import { m } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { takeHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { acceptableImage, MAX_IMAGE_BYTES } from '@/lib/ocrQuality';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { PageTitle, SampleBadge, Section } from '../case/ui';
import { formatBytes, formatTime } from '../case/view';
import { ConfirmInBank, isSampleReceipt, OutcomeChip } from '../payment/parts';
import { keepReport, useEarlierReports } from '../payment/reports';
import { ShopQrGuard } from '../payment/ShopQrGuard';

/** The files in public/samples/payments/, made by scripts/build-payment-samples.ts. */
export const PAYMENT_SAMPLES = [
  'genuine',
  'edited-amount',
  'pending-shown-as-paid',
  'bad-utr',
] as const;
type Sample = (typeof PAYMENT_SAMPLES)[number];

type Tab = 'screenshot' | 'shop';
const TABS: Tab[] = ['screenshot', 'shop'];

type Problem = 'payment.notPicture' | 'payment.failed' | 'payment.sampleFailed' | 'new.expired';

function Reading({ picture, progress }: { picture: File; progress: number }) {
  const { t } = useTranslation('agents');
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(picture);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [picture]);
  const percent = Math.round(progress * 100);
  return (
    <div className="surface mt-5 flex flex-col gap-4 p-4 sm:p-6">
      {url && (
        <img
          src={url}
          alt={t('payment.picture')}
          className="mx-auto max-h-[38dvh] w-auto rounded-card border border-glass-border object-contain"
        />
      )}
      <div
        className="h-2 overflow-hidden rounded-full bg-overlay/8"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t('payment.reading')}
      >
        <m.div
          className="h-full rounded-full bg-brand"
          style={{ originX: 0 }}
          animate={{ scaleX: Math.max(0.04, progress) }}
          transition={{ duration: 0.25 }}
        />
      </div>
      <p role="status" className="flex items-center gap-2 text-sm text-text-2">
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
        {t('payment.reading')}
        <span aria-hidden className="font-mono">
          {percent}%
        </span>
      </p>
    </div>
  );
}

function Earlier() {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const reports = useEarlierReports();
  if (!reports.length) return null;
  return (
    <Section title={t('payment.earlier')} className="mt-5">
      <ul className="flex flex-col divide-y divide-glass-border">
        {reports.map((r) => (
          <li key={r.id}>
            <Link
              to={`/payment/${encodeURIComponent(r.id)}`}
              className="flex min-h-tap items-center gap-3 rounded-chip py-2.5 outline-none hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{r.evidence.label}</span>
                <span className="block text-sm text-text-2">{formatTime(r.createdAt, lang)}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2">
                  <OutcomeChip outcome={r.outcome} />
                  {isSampleReceipt(r) && <SampleBadge />}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-text-2" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default function PaymentPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('nav.payment', { ns: 'translation' }));
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const handoffId = params.get('h');
  const tab: Tab = params.get('tab') === 'shop' ? 'shop' : 'screenshot';
  const [reading, setReading] = useState<{ picture: File; progress: number } | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [loading, setLoading] = useState<Sample | null>(null);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  // a check that ends after the person left is kept, but does not pull them back
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const check = useCallback(
    async (picture: File) => {
      if (!acceptableImage(picture)) {
        setProblem('payment.notPicture');
        return;
      }
      setProblem(null);
      setReading({ picture, progress: 0 });
      try {
        const { checkPayment } = await import('../payment/check');
        const report = await checkPayment(picture, useAppStore.getState().lang, {
          onProgress: (progress) => setReading((r) => (r ? { ...r, progress } : r)),
        });
        await keepReport(report, picture);
        if (here.current) void navigate(`/payment/${encodeURIComponent(report.id)}`);
      } catch {
        setProblem('payment.failed');
        setReading(null);
      }
    },
    [navigate],
  );

  // StrictMode runs effects twice, and a handoff can be taken only once
  const taken = useRef<string | null>(null);
  useEffect(() => {
    if (handoffId === null || taken.current === handoffId) return;
    taken.current = handoffId;
    const files = takeHandoff(handoffId)?.files ?? [];
    const picture = files.find((f) => f.type.startsWith('image/')) ?? files[0];
    // so that "back" from the report leads to an empty page, not to a used-up handoff
    void navigate('/payment', { replace: true });
    if (picture) void check(picture);
    else setProblem('new.expired');
  }, [handoffId, check, navigate]);

  const trySample = async (id: Sample) => {
    setLoading(id);
    setProblem(null);
    try {
      const res = await fetch(`/samples/payments/${id}.png`);
      const blob = await res.blob();
      if (!res.ok || !blob.type.startsWith('image/')) throw new Error('not a picture');
      void check(new File([blob], `${t(`paymentSample.${id}`)}.png`, { type: blob.type }));
    } catch {
      setProblem('payment.sampleFailed');
    } finally {
      setLoading(null);
    }
  };

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 pb-8 sm:px-6 lg:pt-12">
      <PageTitle nav="payment" />
      <div role="tablist" aria-label={t('shopQr.tabs')} className="mt-4 flex flex-wrap gap-2">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`payment-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`payment-panel-${id}`}
            onClick={() => setParams(id === 'shop' ? { tab: 'shop' } : {}, { replace: true })}
            className={cn(
              'inline-flex min-h-tap items-center rounded-chip border px-4 text-sm font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-brand',
              tab === id
                ? 'border-brand bg-brand/10 text-text'
                : 'border-glass-border bg-surface text-text-2 hover:bg-surface-2',
            )}
          >
            {t(`shopQr.tab.${id}`)}
          </button>
        ))}
      </div>
      {tab === 'shop' ? (
        <div role="tabpanel" id="payment-panel-shop" aria-labelledby="payment-tab-shop">
          <ShopQrGuard />
        </div>
      ) : (
        <div role="tabpanel" id="payment-panel-screenshot" aria-labelledby="payment-tab-screenshot">
          <p className="mt-4 max-w-2xl text-text-2">{t('payment.intro')}</p>
          {problem && (
            <p
              role="alert"
              className="mt-4 rounded-card border border-risk-warn/40 bg-risk-warn/10 p-3 text-sm"
            >
              {t(problem, { size: formatBytes(MAX_IMAGE_BYTES) })}
            </p>
          )}
          {reading ? (
            <Reading {...reading} />
          ) : (
            <>
              <div
                data-testid="payment-drop"
                className={cn(
                  'surface mt-5 flex flex-col items-center gap-2 border-dashed p-6 text-center transition-colors sm:p-10',
                  over && 'border-brand bg-brand/5',
                )}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(false);
                  const picture = e.dataTransfer.files[0];
                  if (picture) void check(picture);
                }}
              >
                <input
                  ref={picker}
                  type="file"
                  accept="image/*"
                  hidden
                  data-testid="payment-file"
                  onChange={(e) => {
                    const picture = e.target.files?.[0];
                    e.target.value = '';
                    if (picture) void check(picture);
                  }}
                />
                <Button type="button" size="lg" onClick={() => picker.current?.click()}>
                  <ImageUp aria-hidden />
                  {t('payment.choose')}
                </Button>
                <p className="hidden text-sm text-text-2 sm:block">{t('payment.drop')}</p>
              </div>
              <Section
                title={t('payment.samples')}
                hint={t('payment.sampleNote')}
                extra={<SampleBadge />}
                className="mt-5"
              >
                <div className="flex flex-wrap gap-2">
                  {PAYMENT_SAMPLES.map((id) => (
                    <button
                      key={id}
                      type="button"
                      disabled={loading !== null}
                      aria-busy={loading === id}
                      onClick={() => void trySample(id)}
                      className="inline-flex min-h-tap items-center gap-2 rounded-chip border border-glass-border bg-surface px-3.5 text-sm text-text transition-colors outline-none hover:border-brand/40 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
                    >
                      <Image className="size-4 text-text-2" aria-hidden />
                      {t(`paymentSample.${id}`)}
                    </button>
                  ))}
                </div>
              </Section>
              <Earlier />
            </>
          )}
          <div className="mt-5">
            <ConfirmInBank />
          </div>
        </div>
      )}
    </section>
  );
}

/** What a payment check found, for its own page and for the payment tab of a case. */
import type { PaymentScreenshotReport } from '@akshi/contracts';
import { Check, CircleHelp, Wallet, X, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Lang } from '@/lib/engine';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Chip, Facts, Note } from '../case/ui';
import { localeOf } from '../case/view';

type Checked = PaymentScreenshotReport['checks'][number];

/** The made-up app on our sample receipts (data/payments/receipt.html). */
export const isSampleReceipt = (r: PaymentScreenshotReport) => r.fields.appGuess === 'SamplePay';

const OUTCOME_COLOR: Partial<Record<PaymentScreenshotReport['outcome'], string>> = {
  issues_found: 'var(--risk-scam)',
};

export function OutcomeChip({ outcome }: { outcome: PaymentScreenshotReport['outcome'] }) {
  const { t } = useTranslation('agents');
  const color = OUTCOME_COLOR[outcome];
  return <Chip {...(color ? { color } : {})}>{t(`payment.${outcome}`)}</Chip>;
}

/** Receipts show Indian time; "2026-12-10" has no time to show. */
function formatWhen(when: string, lang: Lang): string {
  const at = new Date(when);
  if (Number.isNaN(at.getTime())) return when;
  const timed = when.includes('T');
  return at.toLocaleString(localeOf(lang), {
    dateStyle: 'medium',
    ...(timed ? { timeStyle: 'short', timeZone: 'Asia/Kolkata' } : { timeZone: 'UTC' }),
  });
}

const rupees = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function PaymentFields({ fields }: { fields: PaymentScreenshotReport['fields'] }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const { amount, utr, datetime, payee, payer, status, appGuess } = fields;
  const rows: [label: string, value: ReactNode, mono?: boolean][] = [];
  if (amount !== null) rows.push([t('payment.amount'), rupees(amount)]);
  if (status) rows.push([t('payment.status'), t(`paymentStatus.${status}`)]);
  if (utr) rows.push([t('payment.utr'), utr, true]);
  if (datetime) rows.push([t('payment.when'), formatWhen(datetime, lang)]);
  if (payee) rows.push([t('payment.payee'), payee]);
  if (payer) rows.push([t('payment.payer'), payer]);
  if (appGuess) rows.push([t('payment.app'), appGuess]);
  return rows.length ? (
    <Facts rows={rows} />
  ) : (
    <p className="text-text-2">{t('payment.noFields')}</p>
  );
}

const RESULT: Record<Checked['result'], { icon: LucideIcon; tone: string }> = {
  pass: { icon: Check, tone: 'text-text-2' },
  fail: { icon: X, tone: 'text-risk-scam' },
  unknown: { icon: CircleHelp, tone: 'text-text-2' },
};

/** Notes are written in English, with the figures; the other languages have a general sentence. */
function CheckNote({ check }: { check: Checked }) {
  const { t, i18n } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const key = `findings.note.${check.id}.${check.result}`;
  const own = lang !== 'en' && i18n.exists(key, { ns: 'agents', lng: lang, fallbackLng: [] });
  const text = own ? t(key) : check.note;
  return text ? (
    <p className="text-sm text-text-2" lang={lang === 'en' || own ? undefined : 'en'}>
      {text}
    </p>
  ) : null;
}

/** The problems first, then the rest in their usual order. */
export function PaymentChecks({ checks }: { checks: readonly Checked[] }) {
  const { t } = useTranslation('agents');
  const isFail = (c: Checked) => c.result === 'fail';
  return (
    <ul className="flex flex-col divide-y divide-glass-border">
      {[...checks.filter(isFail), ...checks.filter((c) => !isFail(c))].map((check) => {
        const { icon: Icon, tone } = RESULT[check.result];
        return (
          <li
            key={check.id}
            data-check={check.id}
            data-result={check.result}
            className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0"
          >
            <Icon className={cn('mt-1 size-4 shrink-0', tone)} aria-hidden />
            <div className="min-w-0">
              <p>
                {t(`paymentCheck.${check.id}`)}
                <span className="text-text-2"> · {t(`checkResult.${check.result}`)}</span>
              </p>
              <CheckNote check={check} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Every payment check ends with this line, whatever it found (SPEC.md §1.5). */
export function ConfirmInBank() {
  const { t } = useTranslation('agents');
  return (
    <Note icon={Wallet}>
      <p className="font-medium">{t('payment.confirm')}</p>
    </Note>
  );
}

/** Small pieces the case and payment pages share. */
import { sourceFor } from '@akshi/agents';
import type { Evidence, EvidenceKind, Finding, Lang } from '@akshi/contracts';
import {
  AudioLines,
  CircleAlert,
  CircleDashed,
  FileImage,
  FileVideo,
  FlaskConical,
  Link2,
  LoaderCircle,
  MailOpen,
  MessageSquareText,
  Phone,
  QrCode,
  ReceiptIndianRupee,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CaseFile } from '@akshi/contracts';
import { UI_LANGS } from '@/lib/langs';
import { VERDICT_COLOR, VERDICT_ICON } from '@/lib/risk';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { findingText, LEVEL_COLOR, type CaseStage } from './view';

/** The name of the section ("Cases", "Payment check") above the page's own title, in one heading. */
export function PageTitle({
  nav = 'case',
  children,
}: {
  nav?: 'case' | 'payment' | 'emailAuth' | 'apk';
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const section = t(`nav.${nav}`);
  if (!children)
    return <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{section}</h1>;
  return (
    <h1 className="text-xl font-semibold tracking-tight break-words sm:text-2xl">
      <span className="mb-1 block text-sm font-medium tracking-wide text-text-2 uppercase">
        {section}
      </span>
      {children}
    </h1>
  );
}

export function Section({
  title,
  hint,
  extra,
  className,
  children,
}: {
  title: string;
  hint?: string;
  extra?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('surface min-w-0 p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-medium tracking-wide text-text-2 uppercase">{title}</h2>
        {extra}
      </div>
      {hint && <p className="mt-1 text-sm text-text-2">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Chip({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-glass-border bg-surface-2 px-2.5 py-0.5 text-sm text-text"
      style={
        color
          ? {
              borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
              background: `color-mix(in srgb, ${color} 12%, transparent)`,
            }
          : undefined
      }
    >
      {children}
    </span>
  );
}

export function SampleBadge() {
  const { t } = useTranslation('agents');
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-glass-border px-2 py-0.5 text-xs text-text-2">
      <FlaskConical className="size-3" aria-hidden />
      {t('sample')}
    </span>
  );
}

const KIND_ICON: Record<EvidenceKind, LucideIcon> = {
  text: MessageSquareText,
  url: Link2,
  image: FileImage,
  audio: AudioLines,
  video: FileVideo,
  qr: QrCode,
  email_headers: MailOpen,
  payment_screenshot: ReceiptIndianRupee,
  upi_id: UserRound,
  phone: Phone,
};

export function KindIcon({ kind, className }: { kind: Evidence['kind']; className?: string }) {
  const Icon = KIND_ICON[kind];
  return <Icon className={cn('size-4 shrink-0 text-text-2', className)} aria-hidden />;
}

/** The verdict in a list row. Says what is known, and never more. */
export function StageChip({ c, stage }: { c: CaseFile; stage: CaseStage }) {
  const { t } = useTranslation('agents');
  if (stage === 'decided') {
    const Icon = VERDICT_ICON[c.verdict];
    const color = VERDICT_COLOR[c.verdict];
    return (
      <Chip color={color}>
        <Icon className="size-4" style={{ color }} aria-hidden />
        {t(`verdict.${c.verdict}`, { ns: 'translation' })}
      </Chip>
    );
  }
  const Icon =
    stage === 'checking' ? LoaderCircle : stage === 'stopped' ? CircleAlert : CircleDashed;
  return (
    <Chip>
      <Icon
        className={cn('size-4 text-text-2', stage === 'checking' && 'animate-spin')}
        aria-hidden
      />
      {t(`stage.${stage}`)}
    </Chip>
  );
}

export function FindingItem({ finding }: { finding: Finding }) {
  const { t, i18n } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const text = findingText(finding, lang, i18n);
  // India-specific rules cite where they come from
  const source = sourceFor(finding.id);
  return (
    <li className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
      <span
        className="mt-1.5 size-2.5 shrink-0 rounded-full"
        style={{ background: LEVEL_COLOR[finding.level] }}
        aria-hidden
      />
      <div className="min-w-0 flex-1" lang={text.lang}>
        <p className="font-medium text-text">
          <span className="sr-only">{t(`level.${finding.level}`)}: </span>
          {text.title}
        </p>
        {text.detail && <p className="mt-0.5 text-sm break-words text-text-2">{text.detail}</p>}
        {source && (
          <a
            href={source}
            target="_blank"
            rel="noreferrer"
            className="mt-0.5 inline-block text-sm text-brand underline underline-offset-2"
            aria-label={t('source.whyLabel')}
          >
            {t('source.why')}
          </a>
        )}
      </div>
    </li>
  );
}

export function FindingList({ findings }: { findings: readonly Finding[] }) {
  const { t } = useTranslation('agents');
  if (!findings.length) return <p className="text-text-2">{t('noFindings')}</p>;
  return (
    <ul className="flex flex-col divide-y divide-glass-border">
      {findings.map((f) => (
        <FindingItem key={`${f.id}:${f.title}`} finding={f} />
      ))}
    </ul>
  );
}

export function Facts({ rows }: { rows: [label: string, value: ReactNode, mono?: boolean][] }) {
  return (
    <dl className="flex flex-col">
      {rows.map(([label, value, mono]) => (
        <div
          key={label}
          className="grid grid-cols-1 gap-x-4 gap-y-0.5 border-t border-glass-border py-2.5 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]"
        >
          <dt className="text-sm text-text-2">{label}</dt>
          <dd
            className={cn('min-w-0 break-words text-text', mono && 'font-mono text-sm break-all')}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Note({ children, icon: Icon }: { children: ReactNode; icon: LucideIcon }) {
  return (
    <div className="flex items-start gap-2.5 rounded-card border border-glass-border bg-surface-2 p-3 text-sm text-text">
      <Icon className="mt-0.5 size-4 shrink-0 text-text-2" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Each language written in itself, as language pickers show them. */
const ENDONYM: Record<Lang, string> = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు', bn: 'বাংলা' };

/** Picks the language of one piece of text (a summary, the drafts), not of the whole app. */
export function LangPicker({
  value,
  onChange,
  label,
}: {
  value: Lang;
  onChange: (lang: Lang) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="text-sm text-text-2" aria-hidden>
        {label}
      </span>
      {UI_LANGS.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={value === l}
          lang={l}
          onClick={() => onChange(l)}
          className={cn(
            'inline-flex min-h-9 items-center rounded-chip border px-2.5 text-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-brand',
            value === l
              ? 'border-brand bg-brand/10 text-text'
              : 'border-glass-border bg-surface text-text-2 hover:bg-surface-2',
          )}
        >
          {ENDONYM[l]}
        </button>
      ))}
    </div>
  );
}

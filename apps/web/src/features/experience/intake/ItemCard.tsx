import {
  AudioLines,
  Check,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mail,
  PackageSearch,
  QrCode,
  Video,
  X,
  type LucideIcon,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { isImageKind, itemLabel, kindChoices, type IntakeItem, type IntakeKind } from './detect';

const ICON: Record<IntakeKind, LucideIcon> = {
  text: FileText,
  email_headers: Mail,
  qr: QrCode,
  message_shot: ImageIcon,
  payment_shot: ImageIcon,
  photo: ImageIcon,
  other_image: ImageIcon,
  audio: AudioLines,
  video: Video,
  apk: PackageSearch,
};

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Preview URL for a picture, revoked when the card goes. */
function useObjectUrl(file: File | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) return;
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

/** The type chip: the label animates when the kind changes; a menu offers the other kinds. */
export function KindChip({
  item,
  label,
  onChange,
}: {
  item: IntakeItem;
  label: string;
  onChange: (kind: IntakeKind) => void;
}) {
  const { t } = useTranslation('experience');
  const choices = kindChoices(item);
  const selectId = useId();
  const chip = (
    <span className="relative inline-flex min-h-8 items-center gap-1.5 overflow-hidden rounded-full border border-brand/35 bg-brand/10 px-3 text-xs font-medium text-brand">
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={label}
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -12, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 34 }}
          className="whitespace-nowrap"
        >
          {label}
        </m.span>
      </AnimatePresence>
      {choices.length > 1 && <ChevronDown className="size-3.5 opacity-70" aria-hidden />}
    </span>
  );
  if (choices.length <= 1) return chip;
  // a native select over the chip: one tap target, keyboard and screen reader for free
  return (
    <label htmlFor={selectId} className="relative inline-flex cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand rounded-full">
      {chip}
      <select
        id={selectId}
        value={item.kind}
        onChange={(e) => onChange(e.target.value as IntakeKind)}
        aria-label={t('check.changeKind', { kind: label })}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {choices.map((k) => (
          <option key={k} value={k}>
            {t(`check.kind.${k}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** "What is this picture?": four chips, the current answer marked. */
function PictureQuestion({ item, onChange }: { item: IntakeItem; onChange: (k: IntakeKind) => void }) {
  const { t } = useTranslation('experience');
  const choices = kindChoices(item).filter(isImageKind);
  const name = useId();
  return (
    <fieldset className="mt-3">
      <legend className="text-xs font-medium text-text-2">{t('check.whatPicture')}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {choices.map((k) => {
          const on = item.kind === k;
          return (
            <label
              key={k}
              className={cn(
                'relative inline-flex min-h-tap cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand',
                on
                  ? 'border-brand/60 bg-brand/12 text-text'
                  : 'border-glass-border bg-surface/60 text-text-2 hover:text-text',
              )}
            >
              <input
                type="radio"
                name={name}
                value={k}
                checked={on}
                onChange={() => onChange(k)}
                className="sr-only"
              />
              {on && <Check className="size-3.5 text-brand" aria-hidden />}
              {t(`check.kind.${k}`)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ItemCard({
  item,
  pending,
  textKindLabel,
  onChange,
  onRemove,
}: {
  item: IntakeItem;
  /** a picture still being read for a QR code */
  pending: boolean;
  /** label of the engine's text kind (Link, UPI ID, ...) for text items */
  textKindLabel?: string;
  onChange: (kind: IntakeKind) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation('experience');
  const thumb = useObjectUrl(item.file);
  const Icon = ICON[item.kind];
  const label = itemLabel(item);
  const kindLabel =
    item.kind === 'text' && textKindLabel ? textKindLabel : t(`check.kind.${item.kind}`);
  const askPicture = !!item.file && isImageKind(item.kind) && !pending;
  return (
    <div className="group relative flex gap-3 rounded-card border border-glass-border bg-surface/70 p-3 transition-colors hover:border-overlay/20">
      <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-chip border border-glass-border bg-surface-2 text-brand">
        {thumb ? (
          <img src={thumb} alt="" className="size-full object-cover" />
        ) : (
          <Icon className="size-6" aria-hidden />
        )}
        {pending && (
          <span className="absolute inset-0 grid place-items-center bg-bg/60">
            <Loader2 className="size-5 animate-spin text-frost" aria-hidden />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {pending ? (
            <span className="inline-flex min-h-8 items-center text-xs text-text-2" role="status">
              {t('check.checking')}
            </span>
          ) : (
            <KindChip item={item} label={kindLabel} onChange={onChange} />
          )}
          {item.sample && (
            <span className="rounded-full border border-glass-border px-2 py-0.5 text-[0.7rem] font-medium tracking-wide text-text-2 uppercase">
              {t('check.sampleBadge')}
            </span>
          )}
        </div>
        <p className="mt-1.5 truncate text-sm text-text" title={label}>
          {label}
        </p>
        {item.file && (
          <p className="font-mono text-xs text-text-2 tabular-nums">{formatBytes(item.file.size)}</p>
        )}
        {askPicture && <PictureQuestion item={item} onChange={onChange} />}
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('check.remove', { label })}
        className="-m-1 inline-flex size-tap shrink-0 items-center justify-center self-start rounded-full text-text-2 transition-colors hover:bg-overlay/6 hover:text-text outline-none focus-visible:outline-2 focus-visible:outline-brand"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

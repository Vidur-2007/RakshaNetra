/**
 * Shop QR sticker guard (a tab on /payment): save the shop's own payment QR once, then check the
 * sticker on the counter against it. The saved QR stays in this browser only.
 */
import {
  compareSticker,
  readShopQr,
  SavedShopQrSchema,
  type SavedShopQr,
  type StickerCheck,
} from '@akshi/agents';
import { LoaderCircle, QrCode, ScanLine, Trash2, type LucideIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { Facts, Note, Section } from '../case/ui';
import { formatTime } from '../case/view';

export const SHOP_QR_KEY = 'agents.shopQr';

export function readSavedQr(): SavedShopQr | null {
  try {
    const parsed = SavedShopQrSchema.safeParse(
      JSON.parse(safeLocalStorage.getItem(SHOP_QR_KEY) ?? 'null'),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The QR in a picture, as text; the decoder loads only when a picture is chosen. */
async function decodePicture(file: File): Promise<string | null> {
  const { decodeImageFile } = await import('@/lib/qr');
  return decodeImageFile(file);
}

type Problem = 'noQr' | 'notUpi' | 'failed';
type Busy = 'save' | 'check' | null;

function PicturePicker({
  label,
  icon: Icon,
  busy,
  disabled,
  onPicture,
  variant,
}: {
  label: string;
  icon: LucideIcon;
  busy: boolean;
  disabled: boolean;
  onPicture: (file: File) => void;
  variant?: 'outline';
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onPicture(file);
        }}
      />
      <Button
        type="button"
        size="lg"
        {...(variant ? { variant } : {})}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Icon aria-hidden />}
        {label}
      </Button>
    </>
  );
}

export function ShopQrGuard() {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const [saved, setSaved] = useState<SavedShopQr | null>(readSavedQr);
  const [busy, setBusy] = useState<Busy>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [check, setCheck] = useState<StickerCheck | null>(null);

  const read = async (file: File, what: Exclude<Busy, null>) => {
    setBusy(what);
    setProblem(null);
    setCheck(null);
    try {
      const payload = await decodePicture(file);
      if (!payload) return setProblem('noQr');
      const qr = readShopQr(payload);
      if (!qr) return setProblem('notUpi');
      if (what === 'save') {
        const next: SavedShopQr = { ...qr, savedAt: new Date().toISOString() };
        safeLocalStorage.setItem(SHOP_QR_KEY, JSON.stringify(next));
        setSaved(next);
      } else if (saved) {
        setCheck(compareSticker(saved, qr));
      }
    } catch {
      setProblem('failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-5 flex flex-col gap-5" data-testid="shop-qr-guard">
      <p className="max-w-2xl text-text-2">{t('shopQr.intro')}</p>

      <Section title={t('shopQr.savedTitle')} hint={t('shopQr.privacy')}>
        {saved ? (
          <div className="flex flex-col gap-3">
            <Facts
              rows={[
                [t('shopQr.vpa'), saved.vpa, true],
                ...(saved.name ? [[t('shopQr.name'), saved.name] as [string, string]] : []),
                [t('shopQr.savedAt'), formatTime(saved.savedAt, lang)],
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <PicturePicker
                label={t('shopQr.replace')}
                icon={QrCode}
                variant="outline"
                busy={busy === 'save'}
                disabled={busy !== null}
                onPicture={(f) => void read(f, 'save')}
              />
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  safeLocalStorage.removeItem(SHOP_QR_KEY);
                  setSaved(null);
                  setCheck(null);
                }}
              >
                <Trash2 aria-hidden />
                {t('shopQr.forget')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-text">{t('shopQr.none')}</p>
            <div>
              <PicturePicker
                label={t('shopQr.save')}
                icon={QrCode}
                busy={busy === 'save'}
                disabled={busy !== null}
                onPicture={(f) => void read(f, 'save')}
              />
            </div>
          </div>
        )}
      </Section>

      <Section title={t('shopQr.checkTitle')} hint={t('shopQr.checkHint')}>
        <PicturePicker
          label={t('shopQr.check')}
          icon={ScanLine}
          busy={busy === 'check'}
          disabled={busy !== null || !saved}
          onPicture={(f) => void read(f, 'check')}
        />
        {!saved && <p className="mt-2 text-sm text-text-2">{t('shopQr.saveFirst')}</p>}
      </Section>

      <div aria-live="polite">
        {problem && (
          <p
            role="alert"
            className="rounded-card border border-risk-warn/40 bg-risk-warn/10 p-3 text-sm"
          >
            {t(`shopQr.problem.${problem}`)}
          </p>
        )}
        {check && <StickerResult check={check} />}
      </div>
    </div>
  );
}

function StickerResult({ check }: { check: StickerCheck }) {
  const { t } = useTranslation('agents');
  if (check.result === 'same') {
    return (
      <div
        className="surface flex flex-col gap-1 border-risk-safe/40 p-4 sm:p-6"
        data-testid="sticker-result"
      >
        <p className="text-lg font-semibold text-text">{t('shopQr.same')}</p>
        <p className="text-sm text-text-2">{t('shopQr.sameNote')}</p>
      </div>
    );
  }
  const vpa = check.result === 'different_vpa';
  return (
    <div
      role="alert"
      className="surface flex flex-col gap-3 border-risk-scam/50 bg-risk-scam/5 p-4 sm:p-6"
      data-testid="sticker-result"
    >
      <p className="text-lg font-semibold text-text">
        {vpa ? t('shopQr.differentVpa') : t('shopQr.differentName')}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-card border border-glass-border bg-surface-2 p-3">
          <p className="text-sm text-text-2">{t('shopQr.yours')}</p>
          <p className="font-mono break-all text-text">{check.saved}</p>
        </div>
        <div className="rounded-card border border-risk-scam/40 bg-surface-2 p-3">
          <p className="text-sm text-text-2">{t('shopQr.sticker')}</p>
          <p className="font-mono break-all text-text">{check.sticker}</p>
        </div>
      </div>
      <Note icon={QrCode}>{vpa ? t('shopQr.whatNow') : t('shopQr.whatNowName')}</Note>
    </div>
  );
}

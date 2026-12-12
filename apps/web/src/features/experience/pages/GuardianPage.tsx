import { Check, Copy, Eye, EyeOff, KeyRound, Link2, MessageCircle, Trash2, UserRound } from 'lucide-react';
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { telHref } from '@/lib/dashboard';
import { useAppStore } from '@/lib/store';
import { clearSafeWord, elderLink, getSafeWord, MASKED, MAX_SAFE_WORD, setSafeWord } from '../guardian/guardian';
import { PreparednessCard } from '../guardian/PreparednessCard';
import { PauseAndAsk, usePauseMessage } from '../ui/PauseAndAsk';

const input =
  'min-h-12 w-full rounded-2xl border border-glass-border bg-surface-2 px-3 text-base text-text outline-none focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-brand';

function Block({ id, icon, title, sub, children }: { id: string; icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-3xl border border-glass-border bg-surface p-5 sm:p-6">
      <h2 id={id} className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <span className="text-brand">{icon}</span>
        {title}
      </h2>
      <p className="mt-1 text-sm text-text-2">{sub}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Copy to the clipboard with a short "Copied" state; false when the browser refuses. */
function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
    } catch {
      setCopied(null);
    }
  };
  return { copied, copy };
}

function SafeWord() {
  const { t } = useTranslation('experience');
  const id = useId();
  const [word, setWord] = useState<string | null | undefined>(undefined);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    void getSafeWord().then(setWord);
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const ok = await setSafeWord(draft);
    setError(!ok);
    if (ok) {
      setWord(draft.trim().slice(0, MAX_SAFE_WORD));
      setDraft('');
      setEditing(false);
      setShown(false);
    }
  };

  if (word === undefined) return <p className="text-sm text-text-2" aria-busy />;
  if (word && !editing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-h-12 flex-1 rounded-2xl border border-glass-border bg-surface-2 px-3 py-3 font-mono text-base" aria-live="polite">
          <span className="sr-only">{t('guardian.safeWord.current')}: </span>
          {shown ? word : <span aria-label={t('guardian.safeWord.hidden')}>{MASKED}</span>}
        </p>
        <Button variant="outline" aria-pressed={shown} onClick={() => setShown((s) => !s)}>
          {shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          {shown ? t('guardian.safeWord.hide') : t('guardian.safeWord.reveal')}
        </Button>
        <Button variant="outline" onClick={() => setEditing(true)}>
          {t('guardian.safeWord.change')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            void clearSafeWord().then(() => setWord(null));
          }}
        >
          <Trash2 aria-hidden />
          {t('guardian.safeWord.remove')}
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor={id} className="mb-1 block text-sm font-medium">
          {t('guardian.safeWord.label')}
        </label>
        <input
          id={id}
          type="password"
          autoComplete="off"
          maxLength={MAX_SAFE_WORD}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className={input}
          placeholder={t('guardian.safeWord.placeholder')}
        />
      </div>
      <Button type="submit" disabled={!draft.trim()} className="min-h-12">
        {t('guardian.safeWord.save')}
      </Button>
      {editing && (
        <Button type="button" variant="ghost" className="min-h-12" onClick={() => setEditing(false)}>
          {t('guardian.cancel')}
        </Button>
      )}
      {error && <p role="alert" className="text-sm text-risk-scam">{t('guardian.safeWord.failed')}</p>}
    </form>
  );
}

function Contact() {
  const { t } = useTranslation('experience');
  const contact = useAppStore((s) => s.trustedContact);
  const setContact = useAppStore((s) => s.setTrustedContact);
  const ids = { name: useId(), phone: useId(), err: useId() };
  const [name, setName] = useState(contact?.name ?? '');
  const [phone, setPhone] = useState(contact?.phone ?? '');
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!telHref(phone)) {
      setError(true);
      return;
    }
    setError(false);
    setContact({ name: name.trim(), phone: phone.trim() });
    setSaved(true);
  };
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div>
        <label htmlFor={ids.name} className="mb-1 block text-sm font-medium">
          {t('guardian.contact.name')}
        </label>
        <input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={input} />
      </div>
      <div>
        <label htmlFor={ids.phone} className="mb-1 block text-sm font-medium">
          {t('guardian.contact.phone')}
        </label>
        <input
          id={ids.phone}
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setSaved(false);
          }}
          aria-invalid={error || undefined}
          aria-describedby={error ? ids.err : undefined}
          autoComplete="off"
          className={input}
        />
      </div>
      <Button type="submit" className="min-h-12">
        {saved ? <Check aria-hidden /> : null}
        {saved ? t('guardian.contact.saved') : t('guardian.contact.save')}
      </Button>
      {error && (
        <p id={ids.err} role="alert" className="text-sm text-risk-scam sm:col-span-3">
          {t('guardian.contact.invalid')}
        </p>
      )}
    </form>
  );
}

function PausePreview() {
  const { t } = useTranslation('experience');
  const message = usePauseMessage();
  const { copied, copy } = useCopy();
  return (
    <>
      <div className="rounded-2xl bg-[#0b141a] p-3">
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-[#005c4b] px-3.5 py-2 text-[0.95rem] text-white">{message}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <PauseAndAsk variant="default" />
        <Button variant="outline" onClick={() => void copy('message', message)}>
          {copied === 'message' ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied === 'message' ? t('guardian.copied') : t('guardian.copyMessage')}
        </Button>
      </div>
    </>
  );
}

function ElderLink() {
  const { t } = useTranslation('experience');
  const id = useId();
  const link = elderLink(typeof location === 'undefined' ? '' : location.origin);
  const { copied, copy } = useCopy();
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor={id} className="mb-1 block text-sm font-medium">
          {t('guardian.elder.label')}
        </label>
        <input id={id} readOnly value={link} className={`${input} font-mono text-sm`} onFocus={(e) => e.currentTarget.select()} />
      </div>
      <Button variant="outline" className="min-h-12" onClick={() => void copy('elder', link)}>
        {copied === 'elder' ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied === 'elder' ? t('guardian.copied') : t('guardian.elder.copy')}
      </Button>
    </div>
  );
}

/** /guardian: safe word, guardian contact, "pause and ask", Elder mode link (§7). */
export default function GuardianPage() {
  const { t } = useTranslation('experience');
  usePageTitle(t('guardian.title'));
  return (
    <section aria-labelledby="page-title" className="mx-auto w-full max-w-3xl px-4 pt-8 pb-12 sm:px-6 lg:pt-14">
      <h1 id="page-title" className="text-[2.25rem] leading-[1.08] tracking-tight sm:text-[3rem]">
        <span className="sr-only">{t('guardian.title')}</span>
        <span aria-hidden>
          {t('guardian.titleA')} <em className="text-brand italic">{t('guardian.titleEm')}</em>
        </span>
      </h1>
      <p className="mt-3 max-w-2xl text-base text-text-2 sm:text-lg">{t('guardian.sub')}</p>

      <div className="mt-8 flex flex-col gap-4">
        <Block id="g-word" icon={<KeyRound className="size-5" aria-hidden />} title={t('guardian.safeWord.title')} sub={t('guardian.safeWord.sub')}>
          <SafeWord />
        </Block>
        <Block id="g-contact" icon={<UserRound className="size-5" aria-hidden />} title={t('guardian.contact.title')} sub={t('guardian.contact.sub')}>
          <Contact />
        </Block>
        <Block id="g-pause" icon={<MessageCircle className="size-5" aria-hidden />} title={t('guardian.pause.title')} sub={t('guardian.pause.sub')}>
          <PausePreview />
        </Block>
        <Block id="g-elder" icon={<Link2 className="size-5" aria-hidden />} title={t('guardian.elder.title')} sub={t('guardian.elder.sub')}>
          <ElderLink />
        </Block>
        <PreparednessCard />
      </div>
    </section>
  );
}

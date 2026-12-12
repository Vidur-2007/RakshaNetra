/**
 * The response agent's panel: what to do next, with drafts built from the case. The person edits,
 * copies or shares each one; nothing is ever sent by itself. When money left the account, "Call
 * 1930 now" comes first with a timer from the time it left.
 */
import {
  actionOrder,
  buildDrafts,
  goldenHour,
  HELPLINE,
  type Draft,
  type MoneyLost,
  type ResponseFacts,
} from '@akshi/agents';
import type { CaseFile, Finding, FindingLevel, Lang } from '@akshi/contracts';
import {
  CircleCheck,
  Circle,
  Copy,
  ExternalLink,
  PhoneCall,
  Share2,
  TimerReset,
  Undo2,
} from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, buttonVariants } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { LangPicker } from './ui';
import { findingText, whatsappHref } from './view';

// ───────────── money lost, kept per case on this device ─────────────

interface LostState {
  on: boolean;
  /** as typed, in rupees */
  amount: string;
  /** datetime-local value, the person's own clock */
  at: string;
}

const key = (caseId: string) => `agents.moneyLost.${caseId}`;

function localNow(d = new Date()): string {
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

export function readLost(caseId: string): LostState {
  try {
    const raw = JSON.parse(safeLocalStorage.getItem(key(caseId)) ?? 'null') as Partial<LostState>;
    if (raw && typeof raw === 'object')
      return {
        on: raw.on === true,
        amount: typeof raw.amount === 'string' ? raw.amount : '',
        at: typeof raw.at === 'string' ? raw.at : '',
      };
  } catch {
    /* start empty */
  }
  return { on: false, amount: '', at: '' };
}

export function toMoneyLost(s: LostState): MoneyLost | null {
  if (!s.on) return null;
  const amount = Number(s.amount.replace(/[,\s₹]/g, ''));
  const at = s.at ? new Date(s.at) : null;
  return {
    amount: s.amount.trim() && Number.isFinite(amount) && amount > 0 ? amount : null,
    at: at && !Number.isNaN(at.getTime()) ? at.toISOString() : null,
  };
}

function useNow(active: boolean, everyMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs]);
  return now;
}

// ───────────── one draft ─────────────

const field =
  'w-full rounded-card border border-input bg-surface-2 p-3 text-base text-text outline-none focus-visible:outline-2 focus-visible:outline-brand';

function DraftCard({ draft, step }: { draft: Draft; step: number }) {
  const { t } = useTranslation('agents');
  const id = useId();
  const [text, setText] = useState(draft.body);
  const [edited, setEdited] = useState(false);
  const [note, setNote] = useState<'copied' | 'copyFailed' | null>(null);
  useEffect(() => {
    if (!edited) setText(draft.body);
  }, [draft.body, edited]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNote('copied');
    } catch {
      setNote('copyFailed');
    }
  };
  const share = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: draft.title, text });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    window.open(whatsappHref(null, text), '_blank', 'noopener,noreferrer');
  };

  return (
    <li className="rounded-card border border-glass-border p-3 sm:p-4" data-draft={draft.id}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold text-text">
          <span className="mr-2 text-text-2 tabular-nums">{step}.</span>
          {draft.title}
        </h3>
        {draft.url && (
          <a
            href={draft.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-brand underline underline-offset-4"
          >
            {t('next.open', { site: new URL(draft.url).hostname })}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
      </div>
      {draft.checklist.length > 0 && (
        <div className="mt-3">
          <p className="text-sm font-medium text-text-2">{t('next.checklist')}</p>
          <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
            {draft.checklist.map((item) => (
              <li key={item.id} className="flex items-start gap-2 text-sm text-text">
                {item.done ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-text-2" aria-hidden />
                )}
                <span>
                  {item.label}
                  <span className="sr-only">
                    {' '}
                    ({item.done ? t('next.inCase') : t('next.youAdd')})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <label htmlFor={id} className="sr-only">
        {t('next.draftLabel', { title: draft.title })}
      </label>
      <textarea
        id={id}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setEdited(true);
          setNote(null);
        }}
        rows={8}
        className={cn(field, 'mt-3 min-h-40 resize-y font-mono text-sm')}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => void copy()}>
          <Copy aria-hidden />
          {t('next.copy')}
        </Button>
        <Button variant="outline" size="sm" onClick={() => void share()}>
          <Share2 aria-hidden />
          {t('next.share')}
        </Button>
        {edited && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEdited(false);
              setText(draft.body);
            }}
          >
            <Undo2 aria-hidden />
            {t('next.reset')}
          </Button>
        )}
        <span role="status" className="text-sm text-text-2">
          {note ? t(`next.${note}`) : ''}
        </span>
      </div>
    </li>
  );
}

// ───────────── the panel ─────────────

const LEVEL_ORDER: Record<FindingLevel, number> = { critical: 0, warning: 1, notice: 2, info: 3 };

export function NextSteps({ c }: { c: CaseFile }) {
  const { t, i18n } = useTranslation('agents');
  const appLang = useAppStore((s) => s.lang);
  // the drafts can be written in another language than the app, e.g. for a family member
  const [draftLang, setDraftLang] = useState<Lang | null>(null);
  const lang = draftLang ?? appLang;
  const [lost, setLostState] = useState<LostState>(() => readLost(c.id));
  const setLost = (next: LostState) => {
    setLostState(next);
    safeLocalStorage.setItem(key(c.id), JSON.stringify(next));
  };
  const now = useNow(lost.on);
  const ids = { amount: useId(), at: useId(), toggle: useId() };

  const moneyLost = useMemo(() => toMoneyLost(lost), [lost]);
  const facts: ResponseFacts = useMemo(() => {
    const all: Finding[] = c.steps
      .flatMap((s) => s.findings)
      .filter((f) => f.level !== 'info')
      .sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
    const titles = [...new Set(all.map((f) => findingText(f, lang, i18n).title))];
    return {
      lang,
      verdict: c.verdict,
      riskScore: c.riskScore,
      caseId: c.id,
      checkedAt: c.updatedAt,
      findings: titles,
      phones: c.entities.phones,
      upiIds: c.entities.upiIds,
      domains: c.entities.domains,
      emails: c.entities.emails,
      evidence: c.inputs.map((e) => ({ label: e.label, sha256: e.sha256 })),
      moneyLost,
      sample: c.sample,
    };
  }, [c, lang, i18n, moneyLost]);
  const drafts = useMemo(() => buildDrafts(facts), [facts]);
  const order = actionOrder(lost.on);
  const clock = goldenHour(moneyLost?.at ?? null, now);

  let step = 0;
  return (
    <div className="flex flex-col gap-4" data-testid="next-steps">
      <div className="rounded-card border border-glass-border bg-surface-2 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={ids.toggle} className="font-medium text-text">
            {t('next.moneyQuestion')}
          </label>
          <Switch
            id={ids.toggle}
            checked={lost.on}
            onCheckedChange={(on) =>
              setLost({ ...lost, on, at: on && !lost.at ? localNow() : lost.at })
            }
          />
        </div>
        {lost.on && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={ids.amount} className="text-sm text-text-2">
                {t('next.amount')}
              </label>
              <input
                id={ids.amount}
                inputMode="decimal"
                value={lost.amount}
                onChange={(e) => setLost({ ...lost, amount: e.target.value })}
                className={cn(field, 'mt-1')}
              />
            </div>
            <div>
              <label htmlFor={ids.at} className="text-sm text-text-2">
                {t('next.when')}
              </label>
              <input
                id={ids.at}
                type="datetime-local"
                value={lost.at}
                max={localNow(now)}
                onChange={(e) => setLost({ ...lost, at: e.target.value })}
                className={cn(field, 'mt-1')}
              />
            </div>
          </div>
        )}
      </div>

      <div data-testid="draft-lang">
        <LangPicker
          label={t('next.draftLang')}
          value={lang}
          onChange={(l) => setDraftLang(l === appLang ? null : l)}
        />
      </div>

      <ol className="flex flex-col gap-3">
        {order.map((action) => {
          step++;
          if (action === 'call_1930')
            return (
              <li
                key={action}
                data-draft="call_1930"
                className="rounded-card border p-3 sm:p-4"
                style={{
                  borderColor: 'color-mix(in srgb, var(--risk-scam) 55%, transparent)',
                  background: 'color-mix(in srgb, var(--risk-scam) 10%, transparent)',
                }}
              >
                <a
                  href={`tel:${HELPLINE}`}
                  className={cn(
                    buttonVariants({ variant: 'danger', size: 'lg' }),
                    'w-full justify-start text-left',
                  )}
                >
                  <PhoneCall aria-hidden />
                  <span className="mr-1 tabular-nums">{step}.</span>
                  {t('next.call', { number: HELPLINE })}
                </a>
                <p className="mt-2 text-sm text-text">{t('next.callHint', { number: HELPLINE })}</p>
                <p className="mt-2 flex items-start gap-2 text-sm text-text" role="timer">
                  <TimerReset className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    {clock
                      ? `${t('next.timer', { count: clock.elapsedMin })} ${
                          clock.within
                            ? t('next.timerWithin', { count: clock.remainingMin })
                            : t('next.timerAfter')
                        }`
                      : t('next.timerUnknown')}
                  </span>
                </p>
              </li>
            );
          const draft = drafts.find((d) => d.id === action);
          return draft ? <DraftCard key={`${action}:${lang}`} draft={draft} step={step} /> : null;
        })}
      </ol>
      <p className="text-sm text-text-2">{t('next.human')}</p>
    </div>
  );
}

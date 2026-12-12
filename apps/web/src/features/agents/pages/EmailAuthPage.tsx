/** /modules/email-auth: did this email come from the address it shows? (docs/SPEC_A_AGENTS.md §8.1) */
import {
  AUTH_METHODS,
  checkEmail,
  type AuthResult,
  type EmailCheck,
  type EmailOutcome,
} from '@akshi/agents';
import { IntelDnsResponseSchema, type IntelDnsResponse } from '@akshi/contracts';
import {
  Check,
  CircleAlert,
  CircleDashed,
  CircleHelp,
  FileText,
  LoaderCircle,
  MailCheck,
  ShieldQuestion,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { InlineResult } from '@/components/analysis/InlineResult';
import { useAnalysis } from '@/components/scan/useScan';
import { Button } from '@/components/ui/button';
import { takeHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Chip, Facts, FindingList, PageTitle, SampleBadge, Section } from '../case/ui';
import { formatBytes } from '../case/view';
import { EMAIL_SAMPLES, type EmailSample } from '../email/samples';
import { request } from '../net';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const DNS_TIMEOUT_MS = 6_000;

const OUTCOME: Record<EmailOutcome, { icon: LucideIcon; tone: string }> = {
  problems: { icon: CircleAlert, tone: 'text-risk-scam' },
  notes: { icon: ShieldQuestion, tone: 'text-risk-warn' },
  // no tick: a domain that checks out can still belong to a scammer
  confirmed: { icon: MailCheck, tone: 'text-text-2' },
  unchecked: { icon: CircleDashed, tone: 'text-text-2' },
  no_sender: { icon: CircleDashed, tone: 'text-text-2' },
};

const RESULT: Record<AuthResult, { icon: LucideIcon; color?: string }> = {
  pass: { icon: Check },
  fail: { icon: X, color: 'var(--risk-scam)' },
  weak: { icon: CircleHelp, color: 'var(--risk-warn)' },
  none: { icon: CircleDashed },
  unknown: { icon: CircleDashed },
};

/** The sender's domain, for its DMARC policy; null offline, for made-up domains or on failure. */
async function lookUp(check: EmailCheck, signal: AbortSignal): Promise<IntelDnsResponse | null> {
  const from = check.headers.from;
  if (!from?.isPublic) return null;
  const raw = await request(
    `/api/intel/dns?${new URLSearchParams({ domain: from.domain }).toString()}`,
    { method: 'GET' },
    DNS_TIMEOUT_MS,
    signal,
  );
  const parsed = IntelDnsResponseSchema.safeParse(raw);
  return parsed.success && parsed.data.domain === from.domain ? parsed.data : null;
}

function HowTo() {
  const { t } = useTranslation('agents');
  return (
    <details className="surface mt-5 p-4 sm:px-6">
      <summary className="min-h-tap cursor-pointer content-center rounded-chip font-medium outline-none focus-visible:outline-2 focus-visible:outline-brand">
        {t('emailAuth.howTo')}
      </summary>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm text-text-2">
        <li>{t('emailAuth.howGmail')}</li>
        <li>{t('emailAuth.howOutlook')}</li>
        <li>{t('emailAuth.howPhone')}</li>
      </ul>
    </details>
  );
}

function AuthTable({ check, lookingUp }: { check: EmailCheck; lookingUp: boolean }) {
  const { t } = useTranslation('agents');
  const { auth } = check.headers;
  return (
    <ul className="flex flex-col divide-y divide-glass-border">
      {AUTH_METHODS.map((method) => {
        const { result, domain } = auth[method];
        const { icon: Icon, color } = RESULT[result];
        return (
          <li
            key={method}
            data-method={method}
            data-result={result}
            className="flex flex-col gap-1 py-3 first:pt-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1 font-medium">{t(`emailAuthMethod.${method}`)}</span>
              <Chip {...(color ? { color } : {})}>
                <Icon className="size-4" style={color ? { color } : undefined} aria-hidden />
                {t(`emailAuthResult.${result}`)}
              </Chip>
            </div>
            <p className="text-sm text-text-2">{t(`emailAuthExplain.${method}.${result}`)}</p>
            {domain && <p className="font-mono text-sm break-all text-text-2">{domain}</p>}
          </li>
        );
      })}
      <li className="flex flex-wrap items-center gap-2 pt-3 pb-0">
        <span className="min-w-0 flex-1 font-medium">{t('emailAuth.policy')}</span>
        {lookingUp ? (
          <span role="status" className="inline-flex items-center gap-2 text-sm text-text-2">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            {t('emailAuth.lookingUp')}
          </span>
        ) : (
          <Chip>{t(`emailAuthPolicy.${check.policy}`)}</Chip>
        )}
      </li>
    </ul>
  );
}

function SenderResult({ check, lookingUp }: { check: EmailCheck; lookingUp: boolean }) {
  const { t } = useTranslation('agents');
  const { from, replyTo, returnPath, subject, checkedBy } = check.headers;
  const { icon: Icon, tone } = OUTCOME[check.outcome];
  const rows: [string, ReactNode, boolean?][] = [];
  if (from)
    rows.push([t('emailAuth.sender'), from.name ? `${from.name} <${from.address}>` : from.address]);
  if (replyTo) rows.push([t('emailAuth.replyTo'), replyTo.address, true]);
  if (returnPath) rows.push([t('emailAuth.returnPath'), returnPath.address, true]);
  if (subject) rows.push([t('emailAuth.subject'), subject]);
  if (checkedBy) rows.push([t('emailAuth.checkedBy'), checkedBy, true]);
  return (
    <div className="flex flex-col gap-5" data-testid="email-result">
      <section className="surface p-4 sm:p-6">
        <h2
          className="flex items-center gap-2.5 text-lg font-semibold"
          data-outcome={check.outcome}
        >
          <Icon className={cn('size-6 shrink-0', tone)} aria-hidden />
          {t(`emailAuthOutcome.${check.outcome}`)}
        </h2>
        <p className="mt-1 text-text">
          {t(`emailAuthHint.${check.outcome}`, { domain: from?.domain ?? '' })}
        </p>
        {rows.length > 0 && (
          <div className="mt-4">
            <Facts rows={rows} />
          </div>
        )}
      </section>
      {from && (
        <>
          <Section title={t('emailAuth.findingsTitle')}>
            {check.findings.length ? (
              <FindingList findings={check.findings} />
            ) : (
              <p className="text-text-2">{t('emailAuth.noFindings')}</p>
            )}
          </Section>
          <Section title={t('emailAuth.checksTitle')} hint={t('emailAuth.checksHint')}>
            <AuthTable check={check} lookingUp={lookingUp} />
          </Section>
        </>
      )}
    </div>
  );
}

export default function EmailAuthPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('nav.emailAuth', { ns: 'translation' }));
  const inputId = useId();
  const [raw, setRaw] = useState('');
  const [check, setCheck] = useState<EmailCheck | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [fileProblem, setFileProblem] = useState(false);
  const analysis = useAnalysis();
  const { run } = analysis;
  const picker = useRef<HTMLInputElement>(null);
  const current = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);
  // a new check, not the update after the lookup, brings the result into view
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown) results.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [shown]);
  useEffect(() => () => current.current?.abort(), []);

  const start = useCallback(
    async (text: string) => {
      current.current?.abort();
      const ctrl = new AbortController();
      current.current = ctrl;
      const first = checkEmail(text);
      setCheck(first);
      setShown((n) => n + 1);
      setLookingUp(false);
      if (first.message) void run({ kind: 'email', text: first.message });
      if (!first.headers.from?.isPublic || !useAppStore.getState().online) return;
      setLookingUp(true);
      const dns = await lookUp(first, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setLookingUp(false);
      if (dns) setCheck(checkEmail(text, dns));
    },
    [run],
  );

  const readFile = useCallback(
    async (file: File) => {
      setFileProblem(false);
      try {
        if (file.size > MAX_FILE_BYTES) throw new Error('too big');
        const text = await file.text();
        setRaw(text);
        void start(text);
      } catch {
        setFileProblem(true);
      }
    },
    [start],
  );

  // StrictMode runs effects twice, and a handoff can be taken only once
  const taken = useRef(false);
  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    const id = new URLSearchParams(window.location.search).get('h');
    if (!id) return;
    const input = takeHandoff(id);
    const file = input?.files?.[0];
    if (input?.text?.trim()) {
      setRaw(input.text);
      void start(input.text);
    } else if (file) void readFile(file);
  }, [start, readFile]);

  const pick = (id: EmailSample) => {
    setRaw(EMAIL_SAMPLES[id]);
    void start(EMAIL_SAMPLES[id]);
  };

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 pb-8 sm:px-6 lg:pt-12">
      <PageTitle nav="emailAuth" />
      <p className="mt-2 max-w-2xl text-text-2">{t('emailAuth.intro')}</p>
      <form
        className="surface mt-5 flex flex-col gap-4 p-4 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (raw.trim()) void start(raw);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          const file = e.dataTransfer.files[0];
          if (!file) return;
          e.preventDefault();
          void readFile(file);
        }}
      >
        <label htmlFor={inputId} className="font-medium">
          {t('emailAuth.inputLabel')}
        </label>
        <textarea
          id={inputId}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={t('emailAuth.placeholder')}
          spellCheck={false}
          rows={8}
          className="min-h-40 w-full resize-y rounded-card border border-input bg-surface-2 p-3.5 font-mono text-sm text-text outline-none placeholder:text-text-2 focus-visible:outline-2 focus-visible:outline-brand"
        />
        <input
          ref={picker}
          type="file"
          accept=".eml,.txt,message/rfc822,text/plain"
          hidden
          data-testid="email-file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void readFile(file);
          }}
        />
        {fileProblem && (
          <p role="alert" className="text-sm">
            {t('emailAuth.fileFailed', { size: formatBytes(MAX_FILE_BYTES) })}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={!raw.trim()}>
            <MailCheck aria-hidden />
            {t('emailAuth.check')}
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => picker.current?.click()}>
            <FileText aria-hidden />
            {t('emailAuth.openFile')}
          </Button>
        </div>
        <p className="text-sm text-text-2">{t('emailAuth.privacy')}</p>
      </form>

      <Section
        title={t('emailAuth.samples')}
        hint={t('emailAuth.sampleNote')}
        extra={<SampleBadge />}
        className="mt-5"
      >
        <div className="flex flex-wrap gap-2">
          {(Object.keys(EMAIL_SAMPLES) as EmailSample[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => pick(id)}
              className="inline-flex min-h-tap items-center gap-2 rounded-chip border border-glass-border bg-surface px-3.5 text-sm text-text transition-colors outline-none hover:border-brand/40 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <MailCheck className="size-4 text-text-2" aria-hidden />
              {t(`emailAuthSample.${id}`)}
            </button>
          ))}
        </div>
      </Section>

      <HowTo />

      {check && (
        <div ref={results} className="mt-6 flex scroll-mt-20 flex-col gap-5" aria-live="polite">
          <SenderResult check={check} lookingUp={lookingUp} />
          {check.message && analysis.result && !analysis.busy && (
            <div>
              <h2 className="mb-3 text-sm font-medium tracking-wide text-text-2 uppercase">
                {t('emailAuth.message')}
              </h2>
              <InlineResult result={analysis.result} />
            </div>
          )}
          {check.message && analysis.busy && (
            <p role="status" className="flex items-center gap-2 text-sm text-text-2">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              {t('loading')}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** What each agent looked at, one tab per agent (docs/SPEC_A_AGENTS.md §6). */
import type {
  AgentId,
  AuthenticityLevel,
  CaseFile,
  LinkIntel,
  MediaReport,
  PaymentScreenshotReport,
  VoiceReport,
} from '@akshi/contracts';
import {
  ArrowRight,
  Check,
  CircleHelp,
  Info,
  KeyRound,
  ShieldAlert,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ClaimVsRealityCard } from '@/components/analysis/ClaimVsRealityCard';
import { HighlightedText } from '@/components/analysis/HighlightedText';
import { ReasonList } from '@/components/analysis/ReasonList';
import { buttonVariants } from '@/components/ui/button';
import { LANGS, type AnalysisResult } from '@/lib/engine';
import { riskTone, TONE_COLOR } from '@/lib/risk';
import { useAppStore } from '@/lib/store';
import { mediaMissing } from './Timeline';
import { Chip, Facts, FindingList, Note } from './ui';
import { localeOf, stepOf } from './view';

export const SAFE_BROWSING_ADVISORY = 'https://developers.google.com/safe-browsing/v4/advisory';

type Row = [label: string, value: ReactNode, mono?: boolean];

function Card({
  title,
  extra,
  children,
}: {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="surface-raised flex min-w-0 flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 flex-1 font-medium break-words">{title}</h3>
        {extra}
      </div>
      {children}
    </article>
  );
}

function RiskChip({ risk }: { risk: number }) {
  const { t } = useTranslation('agents');
  const value = Math.round(risk);
  return (
    <Chip color={TONE_COLOR[riskTone(value)]}>
      {t('risk')} <span className="font-mono">{value}</span>
    </Chip>
  );
}

function SubTitle({ children }: { children: ReactNode }) {
  return <h4 className="mb-2 text-sm text-text-2">{children}</h4>;
}

function OpenLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className={buttonVariants({ variant: 'outline', size: 'sm', className: 'self-start' })}
    >
      {children}
      <ArrowRight aria-hidden />
    </Link>
  );
}

function AnalysedText({ result }: { result: AnalysisResult }) {
  const textLang = LANGS.find((l) => l === result.detectedLang);
  return (
    <HighlightedText
      text={result.text}
      signals={result.signals}
      {...(textLang ? { lang: textLang } : {})}
    />
  );
}

// ───────────── message ─────────────

function ScanCard({ c, result: r }: { c: CaseFile; result: AnalysisResult }) {
  const { t } = useTranslation('agents');
  return (
    <Card
      title={t(`kind.${r.kind === 'qr' ? 'qr' : 'text'}`)}
      extra={<RiskChip risk={r.riskScore} />}
    >
      <AnalysedText result={r} />
      <div>
        <SubTitle>{t('reasons')}</SubTitle>
        <ReasonList signals={r.signals} />
      </div>
      {r.claimVsReality.length > 0 && (
        <div>
          <SubTitle>{t('claims')}</SubTitle>
          <ClaimVsRealityCard claims={r.claimVsReality} />
        </div>
      )}
      {!c.sample && <OpenLink to={`/scan/${r.id}`}>{t('openFullCheck')}</OpenLink>}
    </Card>
  );
}

function MessageTab({ c, scans }: { c: CaseFile; scans: AnalysisResult[] | null }) {
  const { t } = useTranslation('agents');
  if (scans === null) return <p className="text-text-2">{t('loading')}</p>;
  if (!scans.length) return <FindingList findings={stepOf(c, 'message')?.findings ?? []} />;
  return scans.map((r) => <ScanCard key={r.id} c={c} result={r} />);
}

// ───────────── link ─────────────

const THREATS = [
  'MALWARE',
  'SOCIAL_ENGINEERING',
  'UNWANTED_SOFTWARE',
  'POTENTIALLY_HARMFUL_APPLICATION',
];

function LinkCard({ link }: { link: LinkIntel }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const { safeBrowsing, page } = link;
  const yesNo = (v: boolean | null) => (v === null ? t('unknown') : v ? t('yes') : t('no'));
  const age =
    link.ageDays === null
      ? t('unknown')
      : link.ageDays === 0
        ? t('link.today')
        : link.ageDays < 730
          ? t('link.days', { count: link.ageDays })
          : t('link.years', { count: Math.floor(link.ageDays / 365.25) });
  const certificate =
    link.certFirstSeen === null
      ? t('unknown')
      : new Date(link.certFirstSeen).toLocaleDateString(localeOf(lang), {
          dateStyle: 'medium',
          timeZone: 'UTC',
        });
  const rows: Row[] = [[t('link.address'), link.url, true]];
  if (link.finalUrl && link.finalUrl !== link.url)
    rows.push([t('link.leadsTo'), link.finalUrl, true]);
  if (link.hops > 0) rows.push([t('link.redirects'), String(link.hops)]);
  rows.push(
    [t('link.age'), age],
    [t('link.certificate'), certificate],
    [t('link.mail'), yesNo(link.dns.mx)],
    [t('link.password'), page?.fetched ? yesNo(page.hasPasswordForm) : t('link.pageNotRead')],
  );
  if (page?.fetched && page.externalFormAction) rows.push([t('link.formElsewhere'), t('yes')]);
  if (page?.brandMentions.length) rows.push([t('link.brands'), page.brandMentions.join(', ')]);
  const kinds = safeBrowsing.threats
    .map((id) => t(`threat.${THREATS.includes(id) ? id : 'other'}`))
    .join(', ');
  return (
    <Card title={link.domain} extra={<RiskChip risk={link.riskScore} />}>
      {link.findings.length > 0 && <FindingList findings={link.findings} />}
      <Facts rows={rows} />
      {safeBrowsing.checked ? (
        <Note icon={ShieldAlert}>
          <p className="font-medium">
            {kinds ? t('link.googleWarns', { kinds }) : t('link.googleNothing')}
          </p>
          {/* the Safe Browsing terms ask for these words, this link and the note */}
          <p className="mt-1 text-text-2">
            <a
              href={SAFE_BROWSING_ADVISORY}
              target="_blank"
              rel="noopener noreferrer"
              lang="en"
              className="text-brand underline underline-offset-4"
            >
              Advisory provided by Google
            </a>
            . {t('link.notPerfect')}
          </p>
        </Note>
      ) : (
        <Note icon={Info}>{t('link.googleNotChecked')}</Note>
      )}
    </Card>
  );
}

function LinkTab({ c }: { c: CaseFile }) {
  const { t } = useTranslation('agents');
  if (!c.links.length) return <p className="text-text-2">{t('link.notLookedUp')}</p>;
  return c.links.map((l) => <LinkCard key={l.url} link={l} />);
}

// ───────────── media and voice ─────────────

const LEVEL_TONE: Partial<Record<AuthenticityLevel, string>> = {
  strong_concerns: 'var(--risk-scam)',
  some_concerns: 'var(--risk-warn)',
};

const findingsFor = (c: CaseFile, agent: AgentId, evidenceId: string) =>
  (stepOf(c, agent)?.findings ?? []).filter((f) => f.evidenceIds.includes(evidenceId));

function credentialsKey({ present, aiDeclared, valid }: MediaReport['c2pa']): string {
  if (!present) return 'media.credentialsNone';
  if (aiDeclared) return 'media.credentialsAi';
  return valid === false ? 'media.credentialsInvalid' : 'media.credentialsPresent';
}

function MediaCard({ c, report: r }: { c: CaseFile; report: MediaReport }) {
  const { t } = useTranslation('agents');
  const findings = findingsFor(c, 'media', r.evidence.id);
  const color = LEVEL_TONE[r.level];
  const rows: Row[] = [];
  if (r.width && r.height) rows.push([t('media.size'), `${r.width} × ${r.height}`]);
  if (r.durationSec !== null)
    rows.push([t('duration'), t('seconds', { s: r.durationSec.toFixed(1) })]);
  rows.push(
    [t('media.credentials'), t(credentialsKey(r.c2pa))],
    [
      t('media.aiScore'),
      r.aiScore === null ? t('media.modelNotRun') : `${Math.round(r.aiScore * 100)}%`,
    ],
  );
  return (
    <Card
      title={r.evidence.label}
      extra={<Chip {...(color ? { color } : {})}>{t(`mediaLevel.${r.level}`)}</Chip>}
    >
      {r.available ? (
        <>
          {findings.length > 0 && <FindingList findings={findings} />}
          <Facts rows={rows} />
          <Note icon={Info}>{t('media.notProof')}</Note>
        </>
      ) : (
        <p className="text-text-2">
          {mediaMissing(c, 'media') ? t('notOnBranch') : t('media.unavailable')}
        </p>
      )}
      <OpenLink to={`/media/${encodeURIComponent(r.id)}`}>{t('media.open')}</OpenLink>
    </Card>
  );
}

function MediaTab({ c }: { c: CaseFile }) {
  // a screenshot of a message gets a quick look only, without a report of its own
  if (!c.media.length) return <FindingList findings={stepOf(c, 'media')?.findings ?? []} />;
  return c.media.map((r) => <MediaCard key={r.id} c={c} report={r} />);
}

function VoiceCard({ c, report: r }: { c: CaseFile; report: VoiceReport }) {
  const { t } = useTranslation('agents');
  const findings = findingsFor(c, 'voice', r.evidence.id);
  const rows: Row[] = [[t('voice.source'), t(`voiceSource.${r.transcriptSource}`)]];
  if (r.durationSec !== null)
    rows.push([t('duration'), t('seconds', { s: r.durationSec.toFixed(1) })]);
  return (
    <Card title={r.evidence.label} extra={r.analysis && <RiskChip risk={r.analysis.riskScore} />}>
      {r.available ? (
        <>
          {r.safeWordPrompt && <Note icon={KeyRound}>{t('voice.safeWord')}</Note>}
          <div>
            <SubTitle>{t('voice.transcript')}</SubTitle>
            {r.analysis ? (
              <AnalysedText result={r.analysis} />
            ) : (
              <p className="break-words whitespace-pre-wrap">{r.transcript}</p>
            )}
          </div>
          {findings.length > 0 && <FindingList findings={findings} />}
          <Facts rows={rows} />
        </>
      ) : (
        <p className="text-text-2">
          {mediaMissing(c, 'voice') ? t('notOnBranch') : t('voice.unavailable')}
        </p>
      )}
      <OpenLink to={`/voice/${encodeURIComponent(r.id)}`}>{t('voice.open')}</OpenLink>
    </Card>
  );
}

// ───────────── payment ─────────────

const CHECK_ICON: Record<'pass' | 'fail' | 'unknown', { icon: LucideIcon; tone: string }> = {
  pass: { icon: Check, tone: 'text-text-2' },
  fail: { icon: X, tone: 'text-risk-scam' },
  unknown: { icon: CircleHelp, tone: 'text-text-2' },
};

function PaymentCard({ report: r }: { report: PaymentScreenshotReport }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const { amount, utr, datetime, payee, payer } = r.fields;
  const rows: Row[] = [];
  if (amount !== null) rows.push([t('payment.amount'), `₹${amount.toLocaleString('en-IN')}`]);
  if (utr) rows.push([t('payment.utr'), utr, true]);
  if (datetime) rows.push([t('payment.when'), datetime]);
  if (payee) rows.push([t('payment.payee'), payee]);
  if (payer) rows.push([t('payment.payer'), payer]);
  return (
    <Card title={r.evidence.label} extra={<Chip>{t(`payment.${r.outcome}`)}</Chip>}>
      {rows.length > 0 && <Facts rows={rows} />}
      {r.checks.length > 0 && (
        <ul className="flex flex-col divide-y divide-glass-border">
          {r.checks.map((check) => {
            const { icon: Icon, tone } = CHECK_ICON[check.result];
            return (
              <li key={check.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <Icon className={`mt-1 size-4 shrink-0 ${tone}`} aria-hidden />
                <div className="min-w-0">
                  <p>
                    {t(`paymentCheck.${check.id}`)}
                    <span className="text-text-2"> · {t(`checkResult.${check.result}`)}</span>
                  </p>
                  {check.note && (
                    <p className="text-sm text-text-2" lang={lang === 'en' ? undefined : 'en'}>
                      {check.note}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Note icon={Wallet}>{t('payment.confirm')}</Note>
    </Card>
  );
}

// ───────────── tabs ─────────────

const TABS = ['message', 'link', 'payment', 'media', 'voice'] as const satisfies readonly AgentId[];
type TabId = (typeof TABS)[number];

/** Only agents that had something to look at get a tab. */
export function tabsFor(c: CaseFile): TabId[] {
  const started = (agent: AgentId) => !!stepOf(c, agent)?.startedAt;
  const found = (agent: AgentId) => !!stepOf(c, agent)?.findings.length;
  const has: Record<TabId, boolean> = {
    message: c.scanIds.length > 0 || found('message'),
    link: c.links.length > 0 || started('link'),
    payment: c.payments.length > 0,
    media: c.media.length > 0 || found('media'),
    voice: c.voice.length > 0,
  };
  return TABS.filter((id) => has[id]);
}

const trigger =
  'min-h-tap shrink-0 rounded-chip px-4 text-sm font-medium text-text-2 outline-none transition-colors hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand data-[state=active]:bg-surface-2 data-[state=active]:text-text';

export function AgentTabs({ c, scans }: { c: CaseFile; scans: AnalysisResult[] | null }) {
  const { t } = useTranslation('agents');
  // agents report in any order: until the person picks a tab, the first one stays open
  const [picked, setPicked] = useState<TabId | null>(null);
  const tabs = tabsFor(c);
  const first = tabs[0];
  if (!first) return <p className="text-text-2">{t('details.none')}</p>;
  const body: Record<TabId, ReactNode> = {
    message: <MessageTab c={c} scans={scans} />,
    link: <LinkTab c={c} />,
    payment: c.payments.map((p) => <PaymentCard key={p.id} report={p} />),
    media: <MediaTab c={c} />,
    voice: c.voice.map((v) => <VoiceCard key={v.id} c={c} report={v} />),
  };
  return (
    <Tabs.Root
      value={picked ?? first}
      onValueChange={(id) => setPicked(tabs.find((x) => x === id) ?? null)}
    >
      <Tabs.List
        aria-label={t('details.title')}
        className="mb-4 flex flex-wrap gap-1 rounded-card border border-glass-border bg-surface p-1"
      >
        {tabs.map((id) => (
          <Tabs.Trigger key={id} value={id} className={trigger}>
            {t(`agent.${id}`)}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((id) => (
        <Tabs.Content
          key={id}
          value={id} // long links and UPI IDs break anywhere, so the narrow claims table is never cut off
          className="flex flex-col gap-4 [overflow-wrap:anywhere] outline-none"
        >
          {body[id]}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

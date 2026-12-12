import {
  ArrowRight,
  AtSign,
  Bot,
  Camera,
  CircleCheck,
  CircleDashed,
  Eye,
  FileWarning,
  ImageIcon,
  Link2,
  Lock,
  MessageSquareText,
  Mic,
  PhoneCall,
  QrCode,
  ReceiptIndianRupee,
  Video,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { m, type MotionProps } from 'motion/react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { NumberTicker } from '../ui/NumberTicker';
import { TiltCard } from '../ui/TiltCard';
import { useMotionPrefs } from '../ui/motionPrefs';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Rise into view once; nothing moves when decorative motion is off. */
function useReveal() {
  const { animate } = useMotionPrefs();
  return (i = 0, y = 22): MotionProps =>
    animate
      ? {
          initial: { opacity: 0, y },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: '0px 0px -12% 0px' },
          transition: { duration: 0.65, delay: Math.min(i, 8) * 0.06, ease: EASE },
        }
      : {};
}

function SectionHead({ id, eyebrow, title, sub }: { id: string; eyebrow?: ReactNode; title: string; sub: string }) {
  const reveal = useReveal();
  return (
    <m.header {...reveal()} className="max-w-2xl">
      {eyebrow}
      <h2 id={id} className="text-[2rem] leading-[1.08] tracking-tight sm:text-[2.75rem]">
        {title}
      </h2>
      <p className="mt-3 text-base text-text-2 sm:text-lg">{sub}</p>
    </m.header>
  );
}

function SampleBadge() {
  const { t } = useTranslation('experience');
  return (
    <span className="mb-3 inline-flex rounded-full border border-glass-border px-2.5 py-0.5 text-xs font-medium text-text-2">
      {t('landing.sample')}
    </span>
  );
}

const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-6';

// ── 2. One place for anything suspicious ────────────────────────────────────────

export const INPUT_KINDS: { key: string; icon: LucideIcon }[] = [
  { key: 'message', icon: MessageSquareText },
  { key: 'link', icon: Link2 },
  { key: 'screenshot', icon: ImageIcon },
  { key: 'photo', icon: Camera },
  { key: 'voice', icon: Mic },
  { key: 'video', icon: Video },
  { key: 'qr', icon: QrCode },
  { key: 'payment', icon: ReceiptIndianRupee },
  { key: 'email', icon: AtSign },
];

export function InputsSection() {
  const { t } = useTranslation('experience');
  const reveal = useReveal();
  return (
    <section aria-labelledby="landing-inputs" className={cn(wrap, 'py-20 sm:py-28')}>
      <SectionHead id="landing-inputs" title={t('landing.inputs.title')} sub={t('landing.inputs.sub')} />
      <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {INPUT_KINDS.map(({ key, icon: Icon }, i) => (
          <m.li key={key} {...reveal(i, 16)}>
            <TiltCard className="h-full rounded-3xl">
              <Link
                to="/check"
                className="group flex h-full flex-col gap-3 rounded-3xl border border-glass-border bg-surface p-4 transition-colors hover:border-overlay/30 focus-visible:outline-2 focus-visible:outline-brand sm:p-5"
              >
                <span className="grid size-10 place-items-center rounded-2xl bg-overlay/6 text-brand">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="font-medium">{t(`landing.inputs.kind.${key}`)}</span>
                <span className="text-sm text-text-2">{t(`landing.inputs.hint.${key}`)}</span>
              </Link>
            </TiltCard>
          </m.li>
        ))}
      </ul>
    </section>
  );
}

// ── 3. Agents that show their work ─────────────────────────────────────────────

/**
 * The steps of the sample case (packages/contracts/fixtures/snow/case-digital-arrest.json) that
 * did something; the payment agent had nothing to check. Copied so the 21 KB fixture stays out of
 * the landing chunk; a test keeps them in step.
 */
export const AGENT_STEPS: { agent: string; risk: number | null }[] = [
  { agent: 'planner', risk: null },
  { agent: 'message', risk: 73 },
  { agent: 'link', risk: 50 },
  { agent: 'media', risk: 60 },
  { agent: 'voice', risk: 91 },
  { agent: 'intel', risk: 0 },
  { agent: 'reconciler', risk: null },
  { agent: 'summary', risk: null },
];
export const SAMPLE_CASE_RISK = 100;

const AGENT_ICON: Record<string, LucideIcon> = {
  planner: Bot,
  message: MessageSquareText,
  link: Link2,
  media: ImageIcon,
  voice: Mic,
  intel: Eye,
  reconciler: CircleCheck,
  summary: FileWarning,
};

export function AgentsSection() {
  const { t } = useTranslation('experience');
  const { t: tb } = useTranslation();
  const reveal = useReveal();
  const { animate } = useMotionPrefs();
  return (
    <section aria-labelledby="landing-agents" className="landing-band py-20 sm:py-28">
      <div className={cn(wrap, 'grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16')}>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <SectionHead
            id="landing-agents"
            eyebrow={<SampleBadge />}
            title={t('landing.agents.title')}
            sub={t('landing.agents.sub')}
          />
          <m.div {...reveal(1)} className="mt-6 rounded-3xl border border-risk-scam/40 bg-surface p-5">
            <p className="text-xs font-medium tracking-wide text-text-2 uppercase">{t('landing.agents.result')}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span className="text-2xl font-semibold text-risk-scam">{tb('verdict.scam')}</span>
              <span className="font-mono text-lg text-text-2">
                <NumberTicker value={SAMPLE_CASE_RISK} startOnView />
                /100
              </span>
            </p>
            <p className="mt-2 text-sm text-text-2">{t('landing.agents.summary')}</p>
          </m.div>
          <m.div {...reveal(2)} className="mt-5">
            <Link to="/case" className={cn(buttonVariants({ variant: 'outline' }), 'gap-2')}>
              {t('landing.agents.open')}
              <ArrowRight aria-hidden />
            </Link>
          </m.div>
        </div>

        <ol className="relative flex flex-col gap-3 before:absolute before:top-4 before:bottom-4 before:left-[1.35rem] before:w-px before:bg-glass-border">
          {AGENT_STEPS.map((s, i) => {
            const Icon = AGENT_ICON[s.agent] ?? CircleDashed;
            const tone = s.risk === null ? 'none' : s.risk >= 70 ? 'scam' : s.risk >= 40 ? 'warn' : 'none';
            return (
              <m.li
                key={s.agent}
                initial={animate ? { opacity: 0.25, x: 12 } : undefined}
                whileInView={animate ? { opacity: 1, x: 0 } : undefined}
                viewport={{ once: true, margin: '0px 0px -30% 0px' }}
                transition={{ duration: 0.5, ease: EASE }}
                className="relative flex gap-3"
              >
                <span
                  className={cn(
                    'relative z-10 grid size-11 shrink-0 place-items-center rounded-full border bg-surface',
                    tone === 'scam' ? 'border-risk-scam/60 text-risk-scam' : tone === 'warn' ? 'border-risk-warn/60 text-risk-warn' : 'border-glass-border text-brand',
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 rounded-2xl border border-glass-border bg-surface px-4 py-3">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-medium">{t(`landing.agents.name.${s.agent}`)}</span>
                    {s.risk !== null && s.risk > 0 && (
                      <span className="font-mono text-xs text-text-2">
                        {t('landing.agents.risk', { score: s.risk })}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-text-2">{t(`landing.agents.step.${s.agent}`)}</p>
                </div>
                <span className="sr-only">{i + 1}</span>
              </m.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

// ── 4. Practise before it happens ──────────────────────────────────────────────

export function RehearsalTeaser() {
  const { t } = useTranslation('experience');
  const reveal = useReveal();
  return (
    <section aria-labelledby="landing-rehearsal" className={cn(wrap, 'grid grid-cols-1 items-center gap-10 py-20 sm:py-28 md:grid-cols-2')}>
      <div>
        <SectionHead id="landing-rehearsal" title={t('landing.rehearsal.title')} sub={t('landing.rehearsal.sub')} />
        <m.div {...reveal(1)} className="mt-6">
          <Link to="/rehearsal" className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'gap-2')}>
            {t('landing.rehearsal.cta')}
            <ArrowRight aria-hidden />
          </Link>
        </m.div>
      </div>
      <div className="rounded-[2rem] border border-glass-border bg-surface-2 p-4 sm:p-5" role="img" aria-label={t('landing.rehearsal.chatLabel')}>
        <ol className="flex flex-col gap-2.5" aria-hidden>
          <m.li {...reveal(1, 14)} className="flex justify-start">
            <span className="max-w-[85%] rounded-2xl rounded-bl-md border border-glass-border bg-surface px-3.5 py-2 text-[0.95rem]">
              {t('landing.rehearsal.scammer')}
            </span>
          </m.li>
          <m.li {...reveal(4, 14)} className="flex justify-end">
            <span className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-[0.95rem] text-brand-contrast">
              {t('landing.rehearsal.you')}
            </span>
          </m.li>
          <m.li {...reveal(7, 10)} className="mt-2 flex items-center gap-2 text-sm text-text-2">
            <CircleCheck className="size-4 text-brand" />
            {t('landing.rehearsal.result')}
          </m.li>
        </ol>
      </div>
    </section>
  );
}

// ── 5. See the network behind a scam ───────────────────────────────────────────

type NodeKind = 'phone' | 'upi' | 'site' | 'scam';
/** A made-up cluster: three scams sharing one UPI ID and two numbers (Sample data). */
export const PREVIEW_NODES: { id: string; x: number; y: number; kind: NodeKind }[] = [
  { id: 's1', x: 90, y: 70, kind: 'scam' },
  { id: 's2', x: 300, y: 50, kind: 'scam' },
  { id: 's3', x: 250, y: 220, kind: 'scam' },
  { id: 'u1', x: 200, y: 130, kind: 'upi' },
  { id: 'p1', x: 120, y: 190, kind: 'phone' },
  { id: 'p2', x: 360, y: 150, kind: 'phone' },
  { id: 'w1', x: 40, y: 150, kind: 'site' },
  { id: 'w2', x: 380, y: 240, kind: 'site' },
  { id: 'w3', x: 190, y: 30, kind: 'site' },
];
export const PREVIEW_EDGES: [string, string][] = [
  ['s1', 'u1'], ['s2', 'u1'], ['s3', 'u1'], ['s1', 'p1'], ['s3', 'p1'], ['s2', 'p2'], ['s3', 'p2'],
  ['s1', 'w1'], ['s3', 'w2'], ['s2', 'w3'], ['s1', 'w3'],
];
const NODE_FILL: Record<NodeKind, string> = {
  scam: 'var(--risk-scam-solid, #e5484d)',
  upi: 'var(--brand)',
  phone: 'var(--risk-warn, #f5a524)',
  site: 'var(--frost)',
};

export function NetworkPreview() {
  const { t } = useTranslation('experience');
  const reveal = useReveal();
  const { animate } = useMotionPrefs();
  const at = (id: string) => PREVIEW_NODES.find((n) => n.id === id)!;
  return (
    <section aria-labelledby="landing-network" className="landing-band py-20 sm:py-28">
      <div className={cn(wrap, 'grid grid-cols-1 items-center gap-10 md:grid-cols-2')}>
        <div className="md:order-2">
          <SectionHead id="landing-network" eyebrow={<SampleBadge />} title={t('landing.network.title')} sub={t('landing.network.sub')} />
          <m.div {...reveal(1)} className="mt-6">
            <Link to="/graph" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'gap-2')}>
              {t('landing.network.cta')}
              <ArrowRight aria-hidden />
            </Link>
          </m.div>
        </div>
        <Link
          to="/graph"
          aria-label={t('landing.network.cta')}
          className="block rounded-[2rem] border border-glass-border bg-surface p-3 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <svg viewBox="0 0 420 270" className="h-auto w-full" aria-hidden>
            {PREVIEW_EDGES.map(([a, b], i) => {
              const p = at(a);
              const q = at(b);
              return (
                <m.line
                  key={`${a}-${b}`}
                  x1={p.x}
                  y1={p.y}
                  x2={q.x}
                  y2={q.y}
                  stroke="var(--frost-line)"
                  strokeWidth={1.5}
                  initial={animate ? { pathLength: 0 } : undefined}
                  whileInView={animate ? { pathLength: 1 } : undefined}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, delay: 0.05 * i, ease: EASE }}
                />
              );
            })}
            {PREVIEW_NODES.map((n, i) => (
              <m.circle
                key={n.id}
                cx={n.x}
                cy={n.y}
                r={n.kind === 'upi' ? 13 : n.kind === 'scam' ? 10 : 7}
                fill={NODE_FILL[n.kind]}
                initial={animate ? { scale: 0 } : undefined}
                whileInView={animate ? { scale: 1 } : undefined}
                viewport={{ once: true }}
                transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.3 + 0.04 * i }}
                style={{ transformOrigin: `${n.x}px ${n.y}px` }}
              />
            ))}
          </svg>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 px-2 pt-2 pb-1 text-xs text-text-2" aria-hidden>
            {(['scam', 'upi', 'phone', 'site'] as const).map((k) => (
              <li key={k} className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: NODE_FILL[k] }} />
                {t(`landing.network.legend.${k}`)}
              </li>
            ))}
          </ul>
        </Link>
      </div>
    </section>
  );
}

// ── 6. Privacy and truth ───────────────────────────────────────────────────────

const TRUTH: { key: string; icon: LucideIcon }[] = [
  { key: 'device', icon: WifiOff },
  { key: 'masked', icon: Lock },
  { key: 'honest', icon: Eye },
  { key: 'ai', icon: Bot },
];

export function TruthSection() {
  const { t } = useTranslation('experience');
  const reveal = useReveal();
  return (
    <section aria-labelledby="landing-truth" className={cn(wrap, 'py-20 sm:py-28')}>
      <SectionHead id="landing-truth" title={t('landing.truth.title')} sub={t('landing.truth.sub')} />
      <ul className="mt-10 grid gap-3 sm:grid-cols-2">
        {TRUTH.map(({ key, icon: Icon }, i) => (
          <m.li key={key} {...reveal(i, 14)} className="flex gap-4 rounded-3xl border border-glass-border bg-surface p-5">
            <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div>
              <h3 className="font-medium">{t(`landing.truth.${key}.title`)}</h3>
              <p className="mt-1 text-sm text-text-2">{t(`landing.truth.${key}.body`)}</p>
            </div>
          </m.li>
        ))}
      </ul>
    </section>
  );
}

// ── 7. SOS strip ───────────────────────────────────────────────────────────────

export function SosStrip() {
  const { t } = useTranslation('experience');
  const reveal = useReveal();
  return (
    <section aria-labelledby="landing-sos" className={cn(wrap, 'pb-24')}>
      <m.div
        {...reveal()}
        className="flex flex-col items-start gap-4 rounded-[2rem] border border-risk-scam/40 bg-risk-scam/8 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
      >
        <div>
          <h2 id="landing-sos" className="text-2xl tracking-tight sm:text-3xl">
            {t('landing.sos.title')}
          </h2>
          <p className="mt-1 text-text-2">{t('landing.sos.body')}</p>
        </div>
        <Link to="/sos" className={cn(buttonVariants({ variant: 'danger', size: 'lg' }), 'shrink-0 gap-2')}>
          <PhoneCall aria-hidden />
          {t('landing.sos.cta')}
        </Link>
      </m.div>
    </section>
  );
}

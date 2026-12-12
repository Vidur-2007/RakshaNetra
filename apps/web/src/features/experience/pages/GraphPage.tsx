import { Box, Circle, Diamond, Hexagon, Loader2, RotateCcw, Torus, Triangle, X, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { cn } from '@/lib/utils';
import { hasWebGL } from '../landing/sceneLoader';
import { NumberTicker } from '../ui/NumberTicker';
import { useMotionPrefs } from '../ui/motionPrefs';
import {
  applyFilters,
  chooseRenderer,
  communityColor,
  focusFor,
  NODE_TYPES,
  type NetNode,
  type NodeType,
} from '../graph/build';
import { loadNetwork, type LoadedNetwork } from '../graph/load';
import type { GraphViewProps } from '../graph/view';

const Graph3D = lazy(() => import('../graph/Graph3D'));
const Graph2D = lazy(() => import('../graph/Graph2D'));

const TYPE_ICON: Record<NodeType, LucideIcon> = {
  upi: Circle,
  phone: Diamond,
  domain: Box,
  case: Hexagon,
  scan: Triangle,
  campaign: Torus,
};

/** "kyc-block-wave" → "kyc block wave" */
const humanize = (s: string) => s.replace(/[-_]+/g, ' ');

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

type Load = { state: 'loading' } | { state: 'error' } | { state: 'ready'; net: LoadedNetwork };

/** /graph: the scam network in 3D, or 2D where 3D is not a good idea (SPEC_B_EXPERIENCE.md §6). */
export default function GraphPage() {
  const { t } = useTranslation('experience');
  usePageTitle(t('graph.title'));
  const [params] = useSearchParams();
  const caseId = params.get('case');
  const prefs = useMotionPrefs();
  const [renderer] = useState(() => chooseRenderer({ three: prefs.three, webgl: hasWebGL() }));
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [types, setTypes] = useState<Set<NodeType>>(() => new Set(NODE_TYPES));
  const [mineOnly, setMineOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stageRef, size] = useSize<HTMLDivElement>();

  useEffect(() => {
    let live = true;
    setLoad({ state: 'loading' });
    loadNetwork()
      .then((net) => live && setLoad({ state: 'ready', net }))
      .catch(() => live && setLoad({ state: 'error' }));
    return () => {
      live = false;
    };
  }, [attempt]);

  const net = load.state === 'ready' ? load.net : null;
  const shown = useMemo(() => (net ? applyFilters(net, { types, mineOnly }) : { nodes: [], links: [] }), [net, types, mineOnly]);
  const focus = useMemo(() => focusFor(shown, caseId), [shown, caseId]);
  const byId = useMemo(() => new Map(net?.nodes.map((n) => [n.id, n]) ?? []), [net]);
  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const top = useMemo(() => [...shown.nodes].sort((a, b) => b.pagerank - a.pagerank).slice(0, 8), [shown]);
  const degree = useMemo(() => {
    const d = new Map<string, number>();
    for (const l of net?.links ?? []) {
      d.set(l.source, (d.get(l.source) ?? 0) + 1);
      d.set(l.target, (d.get(l.target) ?? 0) + 1);
    }
    return d;
  }, [net]);

  const label = (n: NetNode) => (n.type === 'campaign' ? humanize(n.label) : n.label);
  const describe = (n: NetNode) => `${t(`graph.typeOne.${n.type}`)}: ${label(n)}`;
  const toggle = (type: NodeType) =>
    setTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  const viewProps: GraphViewProps = {
    nodes: shown.nodes,
    links: shown.links,
    focus,
    selectedId,
    onSelect: (n) => setSelectedId(n?.id ?? null),
    describe,
    width: size.width,
    height: size.height,
  };
  const View = renderer === '3d' ? Graph3D : Graph2D;

  return (
    <section aria-labelledby="page-title" className="mx-auto w-full max-w-7xl px-4 pt-8 pb-12 sm:px-6 lg:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <span className="mb-3 inline-flex rounded-full border border-glass-border px-2.5 py-0.5 text-xs font-medium text-text-2">
            {t('graph.sample')}
          </span>
          <h1 id="page-title" className="text-[2.25rem] leading-[1.05] tracking-tight sm:text-[3rem]">
            <span className="sr-only">{t('graph.title')}</span>
            <span aria-hidden>
              {t('graph.titleA')} <em className="text-brand italic">{t('graph.titleEm')}</em>
            </span>
          </h1>
          <p className="mt-3 text-base text-text-2 sm:text-lg">{t('graph.sub')}</p>
        </div>
        {net && (
          <dl className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-sm">
            {(
              [
                ['nodes', shown.nodes.length],
                ['links', shown.links.length],
                ['clusters', new Set(shown.nodes.map((n) => n.community)).size],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-text-2">{t(`graph.stats.${k}`)}</dt>
                <dd className="text-2xl text-text">
                  <NumberTicker value={v} />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label={t('graph.filters')}>
        {NODE_TYPES.map((type) => {
          const Icon = TYPE_ICON[type];
          const on = types.has(type);
          return (
            <button
              key={type}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(type)}
              className={cn(
                'inline-flex min-h-tap items-center gap-1.5 rounded-full border px-3 text-sm transition-colors',
                on ? 'border-brand/50 bg-brand/10 text-text' : 'border-glass-border text-text-2 opacity-70',
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {t(`graph.type.${type}`)}
            </button>
          );
        })}
        <label className="ml-auto inline-flex min-h-tap items-center gap-2 text-sm">
          <Switch checked={mineOnly} onCheckedChange={setMineOnly} aria-label={t('graph.mineOnly')} />
          {t('graph.mineOnly')}
        </label>
      </div>

      {net?.seeded && <p className="mt-3 text-sm text-text-2">{t('graph.seededNote')}</p>}
      {caseId && net && !focus && <p className="mt-3 text-sm text-risk-warn">{t('graph.caseMissing')}</p>}
      {focus && <p className="mt-3 text-sm text-text-2">{t('graph.focusNote')}</p>}

      <div className="relative mt-4 overflow-hidden rounded-[1.75rem] border border-glass-border bg-[#05070b]">
        <div
          ref={stageRef}
          className="h-[clamp(420px,68vh,760px)] w-full"
          data-renderer={renderer}
        >
          {load.state === 'loading' && (
            <p className="flex h-full items-center justify-center gap-2 text-sm text-white/70">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {t('graph.loading')}
            </p>
          )}
          {load.state === 'error' && (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-white/80">
              {t('graph.failed')}
              <Button variant="outline" onClick={() => setAttempt((a) => a + 1)}>
                <RotateCcw aria-hidden />
                {t('graph.retry')}
              </Button>
            </div>
          )}
          {net && shown.nodes.length > 0 && size.width > 0 && (
            <Suspense
              fallback={
                <p className="flex h-full items-center justify-center text-sm text-white/70">{t('graph.loading')}</p>
              }
            >
              <div aria-hidden className="h-full w-full">
                <View {...viewProps} />
              </div>
            </Suspense>
          )}
        </div>

        {net && mineOnly && shown.nodes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-white/80">
            <p className="max-w-sm">{t('graph.mineEmpty')}</p>
            <Link to="/check" className={buttonVariants({ variant: 'cyan' })}>
              {t('graph.checkNow')}
            </Link>
          </div>
        )}

        <div className="pointer-events-none absolute bottom-3 left-4 flex flex-wrap items-center gap-2 text-xs text-white/60">
          {renderer === '2d' && (
            <span className="rounded-full border border-white/20 px-2 py-0.5 text-white/80" title={t('graph.view2dHint')}>
              {t('graph.view2d')}
            </span>
          )}
          <span>{renderer === '3d' ? t('graph.hint') : t('graph.hint2d')}</span>
          {net && net.total > net.nodes.length && (
            <span>{t('graph.capped', { shown: net.nodes.length, total: net.total })}</span>
          )}
        </div>

        {selected && (
          <aside
            aria-label={describe(selected)}
            className="absolute inset-x-3 bottom-3 max-h-[60%] overflow-y-auto rounded-2xl border border-white/15 bg-black/70 p-4 text-sm text-white backdrop-blur-md sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:max-h-[calc(100%-1.5rem)] sm:w-80"
          >
            <NodePanel
              node={selected}
              label={label}
              byId={byId}
              connections={degree.get(selected.id) ?? 0}
              onClose={() => setSelectedId(null)}
            />
          </aside>
        )}
      </div>

      {net && (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-text-2 uppercase">{t('graph.top')}</h2>
            <ol className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {top.map((n) => {
                const Icon = TYPE_ICON[n.type];
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(n.id)}
                      aria-pressed={selectedId === n.id}
                      className="flex w-full min-h-tap items-center gap-2 rounded-xl border border-glass-border bg-surface px-3 py-2 text-left text-sm hover:border-overlay/30"
                    >
                      <Icon className="size-4 shrink-0" style={{ color: communityColor(n.community) }} aria-hidden />
                      <span className="min-w-0 flex-1 truncate font-mono">{label(n)}</span>
                      <span className="shrink-0 text-xs text-text-2">{t(`graph.typeOne.${n.type}`)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-text-2 uppercase">{t('graph.legend')}</h2>
            <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-1.5 text-sm">
              {NODE_TYPES.map((type) => {
                const Icon = TYPE_ICON[type];
                return (
                  <li key={type} className="inline-flex items-center gap-2">
                    <Icon className="size-4 text-text-2" aria-hidden />
                    {t(`graph.type.${type}`)}
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-text-2">{t('graph.sampleNote')}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function NodePanel({
  node,
  label,
  byId,
  connections,
  onClose,
}: {
  node: NetNode;
  label: (n: NetNode) => string;
  byId: Map<string, NetNode>;
  connections: number;
  onClose: () => void;
}) {
  const { t } = useTranslation('experience');
  const caseIds = node.type === 'case' ? [node.id.slice(5)] : node.cases;
  const scanIds = node.type === 'scan' ? [node.id.slice(5)] : node.scans;
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-white/60">{t(`graph.typeOne.${node.type}`)}</p>
          <p className="mt-0.5 font-mono break-words">{label(node)}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t('graph.panel.close')} className="-m-1 rounded-full p-1.5 hover:bg-white/10">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full px-2 py-0.5" style={{ background: `${communityColor(node.community)}33`, color: communityColor(node.community) }}>
          {t('graph.panel.cluster', { n: node.community + 1 })}
        </span>
        <span className="rounded-full border border-white/20 px-2 py-0.5">
          {node.mine ? t('graph.panel.yours') : t('graph.panel.sampleData')}
        </span>
        <span className="rounded-full border border-white/20 px-2 py-0.5">{t('graph.panel.connections', { count: connections })}</span>
      </p>
      {node.messages > 0 && <p className="mt-2 text-white/80">{t('graph.panel.messages', { count: node.messages })}</p>}
      {node.campaigns.length > 0 && (
        <>
          <h3 className="mt-3 text-xs font-semibold text-white/60">{t('graph.panel.campaigns')}</h3>
          <p className="mt-0.5">{node.campaigns.map(humanize).join(', ')}</p>
        </>
      )}
      {scanIds.length > 0 && (
        <>
          <h3 className="mt-3 text-xs font-semibold text-white/60">{t('graph.panel.scans')}</h3>
          <ul className="mt-1 space-y-1">
            {scanIds.map((id) => (
              <li key={id}>
                <Link to={`/scan/${encodeURIComponent(id)}`} className="text-cyan underline-offset-4 hover:underline">
                  {byId.get(`scan:${id}`)?.label ?? t('graph.panel.openScan')}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {caseIds.length > 0 && (
        <>
          <h3 className="mt-3 text-xs font-semibold text-white/60">{t('graph.panel.cases')}</h3>
          <ul className="mt-1 space-y-1">
            {caseIds.map((id) => (
              <li key={id}>
                <Link to={`/case/${encodeURIComponent(id)}`} className="text-cyan underline-offset-4 hover:underline">
                  {byId.get(`case:${id}`)?.label ?? t('graph.panel.openCase')}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/**
 * The scam network behind /graph (SPEC_B_EXPERIENCE.md §6). Pure: give it scans, cases, the
 * sample indicators and the campaign samples, get nodes and links with Louvain communities and
 * PageRank sizes. Node types: phone, UPI ID, domain, case, scan, campaign. Two entities are joined
 * when they appear in the same message, scan, case or campaign.
 */
import type { AnalysisResult, CaseFile, Indicator } from '@akshi/contracts';
import Graph from 'graphology';
import louvain from 'graphology-communities-louvain';
import pagerank from 'graphology-metrics/centrality/pagerank';

export const NODE_TYPES = ['phone', 'upi', 'domain', 'case', 'scan', 'campaign'] as const;
export type NodeType = (typeof NODE_TYPES)[number];
type EntityType = 'phone' | 'upi' | 'domain';

/** Above this the graph keeps its highest-PageRank nodes (and always the user's own). */
export const MAX_NODES = 1500;

export interface NetNode {
  id: string;
  type: NodeType;
  label: string;
  /** from the user's own scans or cases */
  mine: boolean;
  /** from sample data (indicators, campaign samples, fixtures) */
  sample: boolean;
  community: number;
  pagerank: number;
  /** pagerank scaled to 0..1 within the graph, for node size */
  rank: number;
  scans: string[];
  cases: string[];
  campaigns: string[];
  /** sample messages that mention it */
  messages: number;
}

export interface NetLink {
  source: string;
  target: string;
  weight: number;
}

export interface Network {
  nodes: NetNode[];
  links: NetLink[];
  /** nodes before the cap */
  total: number;
  communities: number;
}

export interface CampaignInput {
  campaignOf: Partial<Record<string, string>>;
  /** [category, lang, text, channel] */
  samples: readonly (readonly [string, string, string, string])[];
}

export interface ScanInput {
  id: string;
  label: string;
  entities: Pick<AnalysisResult['entities'], 'urls' | 'upiIds' | 'phones'> | undefined;
}

export interface NetworkInput {
  scans: readonly ScanInput[];
  cases: readonly Pick<CaseFile, 'id' | 'title' | 'entities' | 'scanIds' | 'sample'>[];
  indicators: readonly Pick<Indicator, 'value' | 'type' | 'campaign'>[];
  campaign?: CampaignInput | null;
}

/** One spelling per entity, as the kit's normaliseEntity does. */
export function normalise(type: EntityType, value: string): string {
  const v = value.trim().toLowerCase();
  if (type === 'phone') {
    const digits = v.replace(/\D/g, '');
    return digits.length >= 10 ? `+91${digits.slice(-10)}` : '';
  }
  if (type === 'domain') {
    return v
      .replace(/^[a-z]+:\/\//, '')
      .replace(/^www\./, '')
      .replace(/[/?#:].*$/, '')
      .replace(/\.$/, '');
  }
  return v;
}

// Real, official sites named in sample messages are not part of a scam network.
const OFFICIAL = /(?:^|\.)(?:gov\.in|nic\.in|sbi\.co\.in|rbi\.org\.in|npci\.org\.in|google\.com|youtube\.com|whatsapp\.com)$/;
const UPI_RE = /\b[a-z0-9][a-z0-9._-]{1,}@[a-z]{2,}\b(?!\.[a-z])/gi;
const URL_RE = /\bhttps?:\/\/([^\s/?#"')]+)/gi;
const DOMAIN_RE =
  /\b((?:[a-z0-9-]+\.)+(?:xyz|top|site|online|info|in|com|net|org|co|link|click|live|app|shop|example|icu|vip|club))\b(?!@)/gi;
const PHONE_RE = /(?:\+91[\s-]?)?(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/g;

/** Phone numbers, UPI IDs and domains in a sample message. */
export function extractEntities(text: string): { type: EntityType; value: string }[] {
  const out: { type: EntityType; value: string }[] = [];
  const seen = new Set<string>();
  const push = (type: EntityType, raw: string) => {
    const value = normalise(type, raw);
    if (!value || (type === 'domain' && OFFICIAL.test(value))) return;
    const key = `${type}:${value}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ type, value });
    }
  };
  const upis = new Set<string>();
  for (const m of text.matchAll(UPI_RE)) {
    upis.add(m[0].toLowerCase());
    push('upi', m[0]);
  }
  for (const m of text.matchAll(URL_RE)) push('domain', m[1]!);
  for (const m of text.matchAll(DOMAIN_RE)) {
    // the handle of a UPI ID ("x@okaxis") or an email's domain is not a website here
    const before = text[m.index! - 1];
    if (before === '@' || [...upis].some((u) => u.endsWith(`@${m[1]!.toLowerCase()}`))) continue;
    push('domain', m[1]!);
  }
  for (const m of text.matchAll(PHONE_RE)) push('phone', m[0]);
  return out;
}

interface Draft {
  type: NodeType;
  label: string;
  mine: boolean;
  sample: boolean;
  scans: Set<string>;
  cases: Set<string>;
  campaigns: Set<string>;
  messages: number;
}

/** Same Louvain partition on every run: a small seeded random generator. */
function seeded(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function buildNetwork(input: NetworkInput, maxNodes = MAX_NODES): Network {
  const drafts = new Map<string, Draft>();
  const weights = new Map<string, number>();

  const node = (type: NodeType, label: string, origin: { mine?: boolean; sample?: boolean }): string | null => {
    if (!label) return null;
    const id = `${type}:${label}`;
    let d = drafts.get(id);
    if (!d) {
      d = { type, label, mine: false, sample: false, scans: new Set(), cases: new Set(), campaigns: new Set(), messages: 0 };
      drafts.set(id, d);
    }
    if (origin.mine) d.mine = true;
    if (origin.sample) d.sample = true;
    return id;
  };
  const entity = (type: EntityType, raw: string, origin: { mine?: boolean; sample?: boolean }) =>
    node(type, normalise(type, raw), origin);
  const link = (a: string | null, b: string | null) => {
    if (!a || !b || a === b) return;
    const key = a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
    weights.set(key, (weights.get(key) ?? 0) + 1);
  };
  const clique = (ids: (string | null)[]) => {
    const list = [...new Set(ids.filter((x): x is string => !!x))];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) link(list[i]!, list[j]!);
    return list;
  };

  // the user's scans
  const scanIds = new Set<string>();
  for (const scan of input.scans) {
    const scanNode = node('scan', scan.id, { mine: true });
    scanIds.add(scan.id);
    drafts.get(scanNode!)!.label = scan.label || scan.id;
    const e = scan.entities;
    if (!e) continue;
    const ids = [
      ...(e.upiIds ?? []).map((u) => entity('upi', u.raw, { mine: true })),
      ...(e.phones ?? []).map((p) => entity('phone', p.e164 ?? p.raw, { mine: true })),
      ...(e.urls ?? []).filter((u) => !u.isOfficial).map((u) => entity('domain', u.registrableDomain || u.host, { mine: true })),
    ];
    for (const id of clique(ids)) {
      drafts.get(id)!.scans.add(scan.id);
      link(scanNode, id);
    }
  }

  // cases (A's, or the fixtures until they exist)
  for (const c of input.cases) {
    const origin = c.sample ? { sample: true } : { mine: true };
    const caseNode = node('case', c.id, origin);
    drafts.get(caseNode!)!.label = c.title || c.id;
    const ids = [
      ...c.entities.phones.map((p) => entity('phone', p, origin)),
      ...c.entities.upiIds.map((u) => entity('upi', u, origin)),
      ...c.entities.domains.filter((d) => !OFFICIAL.test(normalise('domain', d))).map((d) => entity('domain', d, origin)),
    ];
    for (const id of clique(ids)) {
      drafts.get(id)!.cases.add(c.id);
      link(caseNode, id);
    }
    for (const s of c.scanIds) {
      if (!scanIds.has(s)) continue;
      link(caseNode, `scan:${s}`);
      drafts.get(`scan:${s}`)!.cases.add(c.id);
    }
  }

  // sample indicators and their campaigns
  for (const ind of input.indicators) {
    const id = entity(ind.type, ind.value, { sample: true });
    if (!id || !ind.campaign) continue;
    const camp = node('campaign', ind.campaign, { sample: true });
    drafts.get(id)!.campaigns.add(ind.campaign);
    link(id, camp);
  }

  // campaign samples: entities in the same message are joined, and joined to the campaign
  if (input.campaign) {
    for (const [category, , text] of input.campaign.samples) {
      const found = extractEntities(text);
      if (found.length === 0) continue;
      const campaign = input.campaign.campaignOf[category];
      const ids = clique(found.map((f) => node(f.type, f.value, { sample: true })));
      const camp = campaign ? node('campaign', campaign, { sample: true }) : null;
      for (const id of ids) {
        const d = drafts.get(id)!;
        d.messages++;
        if (campaign) {
          d.campaigns.add(campaign);
          link(id, camp);
        }
      }
    }
  }

  const graph = new Graph({ type: 'undirected', multi: false });
  for (const id of drafts.keys()) graph.addNode(id);
  for (const [key, weight] of weights) {
    const [a, b] = key.split('\u0000') as [string, string];
    graph.addEdge(a, b, { weight });
  }

  const ranks: Record<string, number> =
    graph.order > 0 ? pagerank(graph, { getEdgeWeight: 'weight', maxIterations: 200 }) : {};
  const communities: Record<string, number> =
    graph.size > 0 ? louvain(graph, { getEdgeWeight: 'weight', rng: seeded() }) : {};

  let ids = [...drafts.keys()];
  const total = ids.length;
  if (ids.length > maxNodes) {
    const keep = new Set(ids.filter((id) => drafts.get(id)!.mine || drafts.get(id)!.type === 'case'));
    for (const id of [...ids].sort((a, b) => (ranks[b] ?? 0) - (ranks[a] ?? 0))) {
      if (keep.size >= maxNodes) break;
      keep.add(id);
    }
    ids = ids.filter((id) => keep.has(id));
  }
  const kept = new Set(ids);
  const maxRank = Math.max(1e-12, ...ids.map((id) => ranks[id] ?? 0));
  // isolated nodes get their own community numbers after Louvain's
  let next = Math.max(-1, ...Object.values(communities)) + 1;

  const nodes: NetNode[] = ids.map((id) => {
    const d = drafts.get(id)!;
    return {
      id,
      type: d.type,
      label: d.label,
      mine: d.mine,
      sample: d.sample && !d.mine,
      community: communities[id] ?? next++,
      pagerank: ranks[id] ?? 0,
      rank: (ranks[id] ?? 0) / maxRank,
      scans: [...d.scans],
      cases: [...d.cases],
      campaigns: [...d.campaigns],
      messages: d.messages,
    };
  });
  const links: NetLink[] = [];
  for (const [key, weight] of weights) {
    const [source, target] = key.split('\u0000') as [string, string];
    if (kept.has(source) && kept.has(target)) links.push({ source, target, weight });
  }
  return { nodes, links, total, communities: new Set(nodes.map((n) => n.community)).size };
}

export interface Filters {
  types: ReadonlySet<NodeType>;
  mineOnly: boolean;
}

export function applyFilters(net: Network, f: Filters): Pick<Network, 'nodes' | 'links'> {
  const nodes = net.nodes.filter((n) => f.types.has(n.type) && (!f.mineOnly || n.mine));
  const ids = new Set(nodes.map((n) => n.id));
  const id = (end: string | { id: string }) => (typeof end === 'string' ? end : end.id);
  return { nodes, links: net.links.filter((l) => ids.has(id(l.source)) && ids.has(id(l.target))) };
}

/** ?case=<id>: the case node, its neighbours and the rest of its community. Null when unknown. */
export function focusFor(net: Pick<Network, 'nodes' | 'links'>, caseId: string | null): { center: string; ids: Set<string> } | null {
  if (!caseId) return null;
  const center = `case:${caseId}`;
  const node = net.nodes.find((n) => n.id === center);
  if (!node) return null;
  const ids = new Set(net.nodes.filter((n) => n.community === node.community).map((n) => n.id));
  const id = (end: string | { id: string }) => (typeof end === 'string' ? end : end.id);
  for (const l of net.links) {
    if (id(l.source) === center) ids.add(id(l.target));
    if (id(l.target) === center) ids.add(id(l.source));
  }
  ids.add(center);
  return { center, ids };
}

/** 3D when the motion prefs allow it and WebGL exists; otherwise the 2D graph (§6). */
export function chooseRenderer({ three, webgl }: { three: boolean; webgl: boolean }): '3d' | '2d' {
  return three && webgl ? '3d' : '2d';
}

/** Community colours that read on the dark graph background. */
export const COMMUNITY_COLORS = [
  '#3de0ff', '#ff6b8a', '#f5a524', '#7cf29a', '#b49cff', '#ff9f5a', '#5ab8ff', '#f2e96b', '#ff7ae0', '#6ef0d2',
];
export const communityColor = (c: number) => COMMUNITY_COLORS[((c % COMMUNITY_COLORS.length) + COMMUNITY_COLORS.length) % COMMUNITY_COLORS.length]!;

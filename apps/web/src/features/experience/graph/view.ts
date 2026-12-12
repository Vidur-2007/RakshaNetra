/** Shared between the 3D and 2D graph views. */
import type { NetLink, NetNode, NodeType } from './build';

export interface GraphViewProps {
  nodes: NetNode[];
  links: NetLink[];
  /** ?case= focus: the case node and its cluster, pulsed */
  focus: { center: string; ids: Set<string> } | null;
  selectedId: string | null;
  onSelect: (node: NetNode | null) => void;
  /** "Phone number: +91…" for the hover label, already translated */
  describe: (node: NetNode) => string;
  width: number;
  height: number;
}

/** Node size from PageRank, with cases and campaigns a little larger. */
export function nodeSize(n: Pick<NetNode, 'rank' | 'type'>): number {
  const base = 1.2 + n.rank * 9;
  return n.type === 'case' || n.type === 'campaign' ? base + 2 : base;
}

/** Label text is untrusted (it can come from a scanned message): escape it for the HTML tooltip. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Shape per node type, used by both views and the legend. */
export const SHAPE: Record<NodeType, 'sphere' | 'box' | 'octahedron' | 'icosahedron' | 'tetrahedron' | 'torus'> = {
  upi: 'sphere',
  phone: 'octahedron',
  domain: 'box',
  case: 'icosahedron',
  scan: 'tetrahedron',
  campaign: 'torus',
};

export const GRAPH_BG = '#05070b';
export const LINK_COLOR = 'rgba(207,233,255,0.22)';

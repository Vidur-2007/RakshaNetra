/**
 * The 2D network (react-force-graph-2d): same data, colours and shapes as the 3D view, for low
 * tier, reduced motion or no WebGL. The ?case= cluster is outlined, not pulsed, when motion is off.
 */
import { useMemo, useRef } from 'react';
import ForceGraph2D, { type ForceGraphMethods, type NodeObject } from 'react-force-graph-2d';
import { communityColor, type NetLink, type NetNode } from './build';
import { escapeHtml, GRAPH_BG, LINK_COLOR, nodeSize, SHAPE, type GraphViewProps } from './view';

type N = NodeObject<NetNode>;

function drawShape(ctx: CanvasRenderingContext2D, shape: (typeof SHAPE)[keyof typeof SHAPE], x: number, y: number, r: number) {
  ctx.beginPath();
  switch (shape) {
    case 'box':
      ctx.rect(x - r, y - r, r * 2, r * 2);
      break;
    case 'octahedron':
      ctx.moveTo(x, y - r * 1.3);
      ctx.lineTo(x + r * 1.1, y);
      ctx.lineTo(x, y + r * 1.3);
      ctx.lineTo(x - r * 1.1, y);
      ctx.closePath();
      break;
    case 'tetrahedron':
      ctx.moveTo(x, y - r * 1.3);
      ctx.lineTo(x + r * 1.2, y + r);
      ctx.lineTo(x - r * 1.2, y + r);
      ctx.closePath();
      break;
    case 'icosahedron':
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = x + Math.cos(a) * r * 1.3;
        const py = y + Math.sin(a) * r * 1.3;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    case 'torus':
      ctx.arc(x, y, r * 1.2, 0, Math.PI * 2);
      ctx.moveTo(x + r * 0.55, y);
      ctx.arc(x, y, r * 0.55, 0, Math.PI * 2, true);
      break;
    default:
      ctx.arc(x, y, r, 0, Math.PI * 2);
  }
}

export default function Graph2D({ nodes, links, focus, selectedId, onSelect, describe, width, height }: GraphViewProps) {
  const fg = useRef<ForceGraphMethods<N, NetLink> | undefined>(undefined);
  const focused = useRef(false);
  const data = useMemo(() => ({ nodes: nodes.map((n) => ({ ...n })), links: links.map((l) => ({ ...l })) }), [nodes, links]);

  return (
    <ForceGraph2D<NetNode, NetLink>
      ref={fg}
      graphData={data}
      width={width}
      height={height}
      backgroundColor={GRAPH_BG}
      nodeId="id"
      nodeVal={(n) => nodeSize(n)}
      nodeLabel={(n) => `<div class="graph-tip">${escapeHtml(describe(n))}</div>`}
      linkColor={() => LINK_COLOR}
      linkWidth={(l) => (l.weight > 2 ? 1.5 : 0.6)}
      cooldownTicks={150}
      nodeCanvasObject={(n, ctx, scale) => {
        const r = Math.sqrt(nodeSize(n)) * 2.4;
        const x = n.x ?? 0;
        const y = n.y ?? 0;
        const dim = focus && !focus.ids.has(n.id);
        ctx.globalAlpha = dim ? 0.3 : n.sample ? 0.85 : 1;
        drawShape(ctx, SHAPE[n.type], x, y, r);
        ctx.fillStyle = communityColor(n.community);
        ctx.fill('evenodd');
        if (n.id === selectedId || n.id === focus?.center) {
          ctx.lineWidth = 2 / scale;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }}
      nodePointerAreaPaint={(n, color, ctx) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x ?? 0, n.y ?? 0, Math.sqrt(nodeSize(n)) * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }}
      onEngineStop={() => {
        if (focused.current) return;
        focused.current = true;
        // frame the ?case= cluster, or the whole network
        fg.current?.zoomToFit(700, 40, focus ? (n: N) => focus.ids.has(n.id) : undefined);
      }}
      onNodeClick={(n) => {
        onSelect(n);
        fg.current?.centerAt(n.x, n.y, 600);
      }}
      onBackgroundClick={() => onSelect(null)}
    />
  );
}

/**
 * The 3D network (react-force-graph-3d, lazy chunk): glowing nodes in community colours, a shape
 * per type, slow auto-rotate until the user touches it, hover labels, click to focus, and a pulse
 * on the ?case= cluster.
 */
import { useEffect, useMemo, useRef } from 'react';
import ForceGraph3D, { type ForceGraphMethods, type NodeObject } from 'react-force-graph-3d';
import * as THREE from 'three';
import { communityColor, type NetLink, type NetNode } from './build';
import { escapeHtml, GRAPH_BG, LINK_COLOR, nodeSize, SHAPE, type GraphViewProps } from './view';

type N = NodeObject<NetNode>;

let glowTexture: THREE.Texture | null = null;
function glow(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(c);
  return glowTexture;
}

function geometry(shape: (typeof SHAPE)[keyof typeof SHAPE], r: number): THREE.BufferGeometry {
  switch (shape) {
    case 'box':
      return new THREE.BoxGeometry(r * 1.5, r * 1.5, r * 1.5);
    case 'octahedron':
      return new THREE.OctahedronGeometry(r * 1.1);
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(r * 1.2);
    case 'tetrahedron':
      return new THREE.TetrahedronGeometry(r * 1.3);
    case 'torus':
      return new THREE.TorusGeometry(r, r * 0.32, 8, 24);
    default:
      return new THREE.SphereGeometry(r, 16, 12);
  }
}

export default function Graph3D({ nodes, links, focus, selectedId, onSelect, describe, width, height }: GraphViewProps) {
  const fg = useRef<ForceGraphMethods<N, NetLink> | undefined>(undefined);
  const glows = useRef(new Map<string, THREE.Sprite>());
  const focused = useRef(false);

  // the graph library mutates node objects (x, y, z): give it copies, rebuilt when the data changes
  const data = useMemo(() => ({ nodes: nodes.map((n) => ({ ...n })), links: links.map((l) => ({ ...l })) }), [nodes, links]);

  const objectFor = (n: N): THREE.Object3D => {
    const color = communityColor(n.community);
    const r = Math.cbrt(nodeSize(n)) * 2.2;
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      geometry(SHAPE[n.type], r),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: n.sample ? 0.85 : 1 }),
    );
    group.add(mesh);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }),
    );
    sprite.scale.setScalar(r * 5);
    sprite.userData.base = r * 5;
    group.add(sprite);
    glows.current.set(n.id, sprite);
    return group;
  };

  // auto-rotate until the first touch, drag or wheel
  useEffect(() => {
    const controls = fg.current?.controls() as { autoRotate?: boolean; autoRotateSpeed?: number; addEventListener?: (e: string, fn: () => void) => void } | undefined;
    if (!controls) return;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.6;
    controls.addEventListener?.('start', () => {
      controls.autoRotate = false;
    });
  }, []);

  // pulse the ?case= cluster and the selected node
  useEffect(() => {
    let raf = 0;
    const tick = (t: number) => {
      const s = 1 + 0.35 * Math.sin(t / 260);
      for (const [id, sprite] of glows.current) {
        const base = sprite.userData.base as number;
        const on = id === selectedId || (focus?.ids.has(id) ?? false);
        sprite.scale.setScalar(on ? base * s * 1.4 : base);
        (sprite.material as THREE.SpriteMaterial).opacity = focus && !focus.ids.has(id) && id !== selectedId ? 0.2 : 0.55;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [focus, selectedId]);

  useEffect(() => () => glows.current.clear(), [data]);

  const flyTo = (n: N, ms = 1200) => {
    const g = fg.current;
    if (!g || n.x === undefined) return;
    const dist = 140;
    const len = Math.hypot(n.x, n.y ?? 0, n.z ?? 0) || 1;
    const k = 1 + dist / len;
    g.cameraPosition({ x: n.x * k, y: (n.y ?? 0) * k, z: (n.z ?? 0) * k }, { x: n.x, y: n.y ?? 0, z: n.z ?? 0 }, ms);
  };

  const extra = { controlType: 'orbit' } as Record<string, unknown>;

  return (
    <ForceGraph3D<NetNode, NetLink>
      ref={fg}
      {...extra}
      graphData={data}
      width={width}
      height={height}
      backgroundColor={GRAPH_BG}
      showNavInfo={false}
      nodeId="id"
      nodeVal={(n) => nodeSize(n)}
      nodeLabel={(n) => `<div class="graph-tip">${escapeHtml(describe(n))}</div>`}
      nodeThreeObject={objectFor}
      linkColor={() => LINK_COLOR}
      linkOpacity={0.5}
      linkWidth={(l) => (l.weight > 2 ? 0.8 : 0)}
      warmupTicks={60}
      cooldownTicks={120}
      d3VelocityDecay={0.3}
      onEngineStop={() => {
        if (focused.current || !focus) return;
        focused.current = true;
        // frame the ?case= cluster; it keeps turning slowly around it
        fg.current?.zoomToFit(1400, 60, (n: N) => focus.ids.has(n.id));
      }}
      onNodeClick={(n) => {
        onSelect(n);
        flyTo(n);
      }}
      onBackgroundClick={() => onSelect(null)}
    />
  );
}

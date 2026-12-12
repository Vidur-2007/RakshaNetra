/**
 * The hero's crystal shield (SPEC_B_EXPERIENCE.md §4.1): thin cyan lines and drifting frost
 * particles, turning slowly and leaning toward the cursor and the scroll. Loaded only through
 * sceneLoader.ts (dynamic import), so three and @react-three/fiber never reach the first chunks.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

export interface ShieldSceneProps {
  /** line colour, from the theme */
  color: string;
  /** frost particle colour */
  frost: string;
  /** fewer particles on mid tier */
  particles: number;
  /** false while the hero is off screen: no frames are drawn */
  active: boolean;
  onReady?: () => void;
}

/** The kit's shield outline (logoPaths.ts), as points in a 2 × 2.4 box centred on 0. */
function shieldShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 1.2);
  s.bezierCurveTo(0.45, 1.0, 0.8, 0.95, 1.0, 0.9);
  s.lineTo(1.0, 0.1);
  s.bezierCurveTo(1.0, -0.55, 0.55, -0.95, 0, -1.2);
  s.bezierCurveTo(-0.55, -0.95, -1.0, -0.55, -1.0, 0.1);
  s.lineTo(-1.0, 0.9);
  s.bezierCurveTo(-0.8, 0.95, -0.45, 1.0, 0, 1.2);
  return s;
}

function Shield({ color }: { color: string }) {
  const group = useRef<THREE.Group>(null);
  const { pointer } = useThree();
  const geo = useMemo(() => {
    const shape = shieldShape();
    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
      curveSegments: 18,
    });
    extruded.center();
    const shell = new THREE.EdgesGeometry(extruded, 18);
    extruded.dispose();
    // the eye: a faceted crystal inside the shield
    const crystal = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.42, 1));
    const ring = new THREE.EdgesGeometry(new THREE.TorusGeometry(0.62, 0.012, 3, 64));
    return { shell, crystal, ring };
  }, []);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  const crystalRef = useRef<THREE.LineSegments>(null);
  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const scroll = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
    const t = state.clock.elapsedTime;
    // slow turn, a lean toward the cursor, a tilt back and a step away with the scroll
    const targetY = Math.sin(t * 0.25) * 0.35 + pointer.x * 0.35;
    const targetX = -pointer.y * 0.2 + scroll * 0.5;
    g.rotation.y += (targetY - g.rotation.y) * Math.min(1, delta * 2.5);
    g.rotation.x += (targetX - g.rotation.x) * Math.min(1, delta * 2.5);
    g.position.y = Math.sin(t * 0.6) * 0.05 + scroll * 0.6;
    g.scale.setScalar(1 - scroll * 0.18);
    if (crystalRef.current) crystalRef.current.rotation.y = t * 0.4;
  });

  return (
    <group ref={group}>
      <lineSegments geometry={geo.shell}>
        <lineBasicMaterial color={color} transparent opacity={0.55} />
      </lineSegments>
      <lineSegments geometry={geo.ring}>
        <lineBasicMaterial color={color} transparent opacity={0.25} />
      </lineSegments>
      <lineSegments ref={crystalRef} geometry={geo.crystal}>
        <lineBasicMaterial color={color} transparent opacity={0.35} />
      </lineSegments>
    </group>
  );
}

/** Keep the shield behind the headline, not across it: further away on narrow screens. */
export function cameraDistance(aspect: number): number {
  return aspect < 0.8 ? 7.4 : aspect < 1.25 ? 6.2 : 5;
}

function CameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    camera.position.z = cameraDistance(size.width / Math.max(1, size.height));
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

/** Fine particles drifting slowly upward around the shield, wrapping at the top. */
function Frost({ color, count }: { color: string; count: number }) {
  const ref = useRef<THREE.Points>(null);
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 7;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3 - 0.5;
      speeds[i] = 0.03 + Math.random() * 0.08;
    }
    return { positions, speeds };
  }, [count]);
  useFrame((_, delta) => {
    const pts = ref.current;
    if (!pts) return;
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      let y = arr[i * 3 + 1]! + speeds[i]! * delta;
      if (y > 2.5) y = -2.5;
      arr[i * 3 + 1] = y;
    }
    attr.needsUpdate = true;
    pts.rotation.y += delta * 0.02;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.018} sizeAttenuation transparent opacity={0.75} depthWrite={false} />
    </points>
  );
}

export default function ShieldScene({ color, frost, particles, active, onReady }: ShieldSceneProps) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 5], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      onCreated={() => onReady?.()}
      style={{ pointerEvents: 'none' }}
      eventSource={typeof document === 'undefined' ? undefined : document.body}
      eventPrefix="client"
    >
      <CameraRig />
      <Shield color={color} />
      {particles > 0 && <Frost color={frost} count={particles} />}
    </Canvas>
  );
}

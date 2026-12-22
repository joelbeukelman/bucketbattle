import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURB_HEIGHT } from '@bb/world';
import { usePlay } from '../play-world';
import { live } from '../store';
import { audio } from '../sound';
import { PropKit } from './props';

/** Small life around the corner (F4): pigeons that scatter when you walk at them, steam, changing signals. */
export function Ambient() {
  return (
    <>
      <Pigeons />
      <Scenery />
    </>
  );
}

/** The part of it that needs no player, so battles show it too. */
export function Scenery() {
  return (
    <>
      <Steam />
      <Signals />
      <Flags />
      <Fountains />
    </>
  );
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e3 = new THREE.Euler();
const p3 = new THREE.Vector3();
const s3 = new THREE.Vector3();

const FLOCK = 9;
function Pigeons() {
  const bodies = useRef<THREE.InstancedMesh>(null!);
  const wings = useRef<THREE.InstancedMesh>(null!);
  const at = usePlay().encounters[0]?.at;
  const [cx, cz] = at ? [at[0] + 6.4, at[1] + 0.5] : [0, 0];
  const { bodyGeo, wingGeo } = useMemo(() => {
    const k = new PropKit();
    k.add(new THREE.IcosahedronGeometry(0.13, 0).scale(0.8, 0.8, 1.3), '#8a8fa3', [0, 0.15, 0]);
    k.add(new THREE.IcosahedronGeometry(0.07, 0), '#5a6a7c', [0, 0.29, 0.13]);
    k.box(0.02, 0.02, 0.06, '#e0a04a', [0, 0.27, 0.2]);
    k.box(0.09, 0.02, 0.14, '#5a5f73', [0, 0.14, -0.2], [0.2, 0, 0]);
    k.box(0.015, 0.08, 0.015, '#d9705a', [0.03, 0, 0]);
    k.box(0.015, 0.08, 0.015, '#d9705a', [-0.03, 0, 0]);
    const w = new PropKit();
    w.box(0.28, 0.015, 0.16, '#a9adbd', [0.15, 0, 0]);
    return { bodyGeo: k.build().lit, wingGeo: w.build().lit };
  }, []);
  useEffect(() => () => {
    bodyGeo.dispose();
    wingGeo.dispose();
  }, [bodyGeo, wingGeo]);
  const birds = useRef(
    Array.from({ length: FLOCK }, (_, i) => {
      const a = i * 2.4;
      const r = 0.5 + (i % 4) * 0.32;
      return { hx: cx + Math.cos(a) * r * 1.9, hz: cz + Math.sin(a) * r * 0.55, a: i * 1.9, fly: 0, dir: a, ph: i * 1.31 };
    }),
  );
  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const { x, z } = live.player;
    let startled = false;
    birds.current.forEach((b, i) => {
      if (b.fly <= 0 && Math.hypot(b.hx - x, b.hz - z) < 2) {
        b.fly = 0.001;
        b.dir = Math.atan2(b.hx - x, b.hz - z);
        startled = true;
      }
      if (b.fly > 0) {
        b.fly += dt;
        // Come home once they've been gone a while and the coast is clear.
        if (b.fly > 7 && Math.hypot(b.hx - x, b.hz - z) > 4) b.fly = -1.4;
      } else if (b.fly < 0) b.fly = Math.min(0, b.fly + dt);
      const away = b.fly > 0 ? b.fly : b.fly < 0 ? -b.fly * 1.1 : 0;
      const out = Math.min(away, 5);
      const airborne = away > 0;
      // Potter and peck: short walks with pauses, heads dipping.
      const walk = airborne ? 0 : Math.sin(t * 0.5 + b.ph) * 0.35;
      const px = b.hx + Math.sin(b.a) * walk + Math.sin(b.dir) * out * 3.4;
      const pz = b.hz + Math.cos(b.a) * walk + Math.cos(b.dir) * out * 3.4;
      const y = CURB_HEIGHT + out * 2.3 + out * out * 0.35;
      const yaw = airborne ? b.dir + (b.fly < 0 ? Math.PI : 0) : b.a + Math.sin(t * 0.31 + b.ph) * 1.2;
      const peck = airborne ? -0.2 : Math.max(0, Math.sin(t * 2.6 + b.ph * 3)) ** 6 * 0.7;
      const visible = away < 4.8 ? 1.25 : 0;
      q.setFromEuler(e3.set(peck, yaw, 0, 'YXZ'));
      bodies.current.setMatrixAt(i, m4.compose(p3.set(px, y, pz), q, s3.setScalar(visible)));
      const flap = airborne ? Math.sin(t * 26 + b.ph) * 0.9 : -1.25;
      for (const side of [0, 1]) {
        q.setFromEuler(e3.set(peck, yaw + side * Math.PI, side ? flap : flap, 'YXZ'));
        wings.current.setMatrixAt(i * 2 + side, m4.compose(p3.set(px, y + 0.21 * visible, pz), q, s3.setScalar(airborne ? visible : visible * 0.72)));
      }
    });
    if (startled) audio.flutter();
    bodies.current.instanceMatrix.needsUpdate = true;
    wings.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={bodies} args={[bodyGeo, undefined, FLOCK]} castShadow frustumCulled={false}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={wings} args={[wingGeo, undefined, FLOCK * 2]} castShadow frustumCulled={false}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </instancedMesh>
    </>
  );
}

const PUFFS = 9;
function Steam() {
  const { layout } = usePlay();
  const ref = useRef<THREE.InstancedMesh>(null!);
  const vents = useMemo(() => layout.props.filter((p) => p.kind === 'steam-grate'), [layout]);
  useFrame(({ clock }) => {
    if (!ref.current) return; // nothing of the kind on this map
    const t = clock.elapsedTime;
    vents.forEach((v, n) => {
      for (let i = 0; i < PUFFS; i++) {
        const k = (t * 0.22 + i / PUFFS) % 1;
        const size = Math.sin(Math.PI * Math.sqrt(k)) * (0.25 + k * 0.85);
        q.setFromEuler(e3.set(i, t * 0.4 + i * 2, i * 0.7));
        ref.current.setMatrixAt(n * PUFFS + i, m4.compose(p3.set(v.x + k * k * 1.8 + Math.sin(i * 5 + t * 0.6) * (0.12 + k * 0.4), 0.1 + k * 3.4, v.z - k * 0.6), q, s3.setScalar(Math.max(0.001, size))));
      }
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  if (!vents.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, vents.length * PUFFS]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#fff4e4" emissive="#b9a6c8" emissiveIntensity={0.25} flatShading transparent opacity={0.09} depthWrite={false} />
    </instancedMesh>
  );
}

const DROPS = 26;
/** Water arcing out of every pond's fountain. */
function Fountains() {
  const { layout } = usePlay();
  const ref = useRef<THREE.InstancedMesh>(null!);
  const ponds = useMemo(() => layout.props.filter((p) => p.kind === 'pond'), [layout]);
  useFrame(({ clock }) => {
    if (!ref.current) return; // nothing of the kind on this map
    const t = clock.elapsedTime;
    ponds.forEach((p, n) => {
      for (let i = 0; i < DROPS; i++) {
        const k = (t * 0.75 + i / DROPS) % 1;
        const a = i * 2.4;
        const out = 0.1 + k * 1.05;
        ref.current.setMatrixAt(n * DROPS + i, m4.compose(p3.set(p.x + Math.cos(a) * out, p.y + 1.55 + k * 1.9 - k * k * 3.1, p.z + Math.sin(a) * out), q.identity(), s3.setScalar(0.09 * (1 - k * 0.4))));
      }
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  if (!ponds.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, ponds.length * DROPS]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#cfeef0" emissive="#6fb0b8" emissiveIntensity={0.4} flatShading />
    </instancedMesh>
  );
}

/** School flags rippling on their poles. */
function Flags() {
  const { layout } = usePlay();
  const poles = useMemo(() => layout.props.filter((p) => p.kind === 'flagpole'), [layout]);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(2.1, 1.25, 7, 2).toNonIndexed().translate(1.05, 0, 0);
    const c = new THREE.Color();
    const pos = g.attributes.position!;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 3) {
      c.set((pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 > 0 ? '#e0a63f' : '#2f7f86');
      for (let j = 0; j < 3; j++) c.toArray(colors, (i + j) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.userData.rest = Float32Array.from(pos.array);
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const rest = geo.userData.rest as Float32Array;
    const pos = geo.attributes.position!;
    const t = clock.elapsedTime;
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3]!;
      const wave = Math.sin(t * 4.2 - x * 2.6) * 0.17 * x;
      pos.setXYZ(i, x * 0.96, rest[i * 3 + 1]! - x * x * 0.05 + Math.sin(t * 2.1 - x) * 0.03 * x, wave);
    }
    pos.needsUpdate = true;
  });
  return (
    <>
      {poles.map((p) => (
        <mesh key={`${p.x},${p.z}`} geometry={geo} position={[p.x + 0.05, p.y + 7.4, p.z]} rotation-y={-0.35} castShadow>
          <meshStandardMaterial vertexColors flatShading side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      ))}
    </>
  );
}

const LENS = [
  { on: new THREE.Color('#ff4a3a').multiplyScalar(2), off: new THREE.Color('#5a2622') },
  { on: new THREE.Color('#ffc23a').multiplyScalar(2), off: new THREE.Color('#5a4520') },
  { on: new THREE.Color('#4affa0').multiplyScalar(1.6), off: new THREE.Color('#1f4a36') },
];
/** Traffic lights actually cycle; colours are only uploaded when they change. */
function Signals() {
  const { layout } = usePlay();
  const ref = useRef<THREE.InstancedMesh>(null!);
  const signals = useMemo(() => layout.props.filter((p) => p.kind === 'signal'), [layout]);
  const phase = useRef(-1);
  useEffect(() => {
    if (!ref.current) return;
    signals.forEach((p, n) => {
      for (let i = 0; i < 3; i++) {
        q.setFromEuler(e3.set(Math.PI / 2, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.facing));
        p3.set(p.x + Math.sin(p.facing) * 0.27, p.y + 3.68 - i * 0.35, p.z + Math.cos(p.facing) * 0.27);
        ref.current.setMatrixAt(n * 3 + i, m4.compose(p3, q, s3.setScalar(1)));
      }
    });
    ref.current.instanceMatrix.needsUpdate = true;
    phase.current = -1;
  }, [signals]);
  useFrame(({ clock }) => {
    const c = clock.elapsedTime % 14;
    const now = c < 6 ? 2 : c < 7.5 ? 1 : 0;
    if (now === phase.current || !ref.current) return;
    phase.current = now;
    signals.forEach((_, n) => LENS.forEach((l, i) => ref.current.setColorAt(n * 3 + i, i === now ? l.on : l.off)));
    ref.current.instanceColor!.needsUpdate = true;
  });
  if (!signals.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, signals.length * 3]} frustumCulled={false}>
      <cylinderGeometry args={[0.12, 0.12, 0.06, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

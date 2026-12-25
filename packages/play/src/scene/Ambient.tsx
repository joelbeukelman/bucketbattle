import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURB_HEIGHT, resolveCircle } from '@bb/world';
import { usePlay } from '../play-world';
import { live } from '../store';
import { audio } from '../sound';
import { PropKit } from './props';
import { buildHen } from './garden-props';

/** Small life around the corner (F4): pigeons that scatter when you walk at them, steam, changing signals. */
export function Ambient() {
  return (
    <>
      <Pigeons />
      <Balls />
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
      <Hens />
    </>
  );
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e3 = new THREE.Euler();
const p3 = new THREE.Vector3();
const s3 = new THREE.Vector3();

const HENS = 6;
/** Hens strolling and pecking round every coop. */
function Hens() {
  const { layout } = usePlay();
  const ref = useRef<THREE.InstancedMesh>(null!);
  const coops = useMemo(() => layout.props.filter((p) => p.kind === 'coop'), [layout]);
  const { geometry, material } = useMemo(() => {
    const k = new PropKit();
    buildHen(k);
    return { geometry: k.build().lit, material: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }) };
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    coops.forEach((c, n) => {
      for (let i = 0; i < HENS; i++) {
        // Walk a slow loop, stopping for a peck: phase eases forward in steps.
        const t = clock.elapsedTime * 0.16 + i * 1.7;
        const step = Math.floor(t) + THREE.MathUtils.smoothstep(t % 1, 0, 0.5);
        const a = step * 1.15 + i * 2.1;
        const [rx, rz] = [0.7 + (i % 3) * 0.35, 0.6 + (i % 2) * 0.3];
        const x = c.x + 0.9 + (i % 3) * 1.25 + Math.cos(a) * rx;
        const z = c.z + 2.4 + (i % 2) * 1.6 + Math.sin(a) * rz;
        const still = t % 1 > 0.5;
        const peck = still ? Math.max(0, Math.sin(clock.elapsedTime * 7 + i)) * 0.75 : 0;
        const bob = still ? 0 : Math.abs(Math.sin(clock.elapsedTime * 9 + i)) * 0.04;
        q.setFromEuler(e3.set(peck, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), 0, 'YXZ'));
        ref.current.setMatrixAt(n * HENS + i, m4.compose(p3.set(x, c.y + bob, z), q, s3.setScalar(1.15 + (i % 3) * 0.12)));
      }
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  if (!coops.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, coops.length * HENS]} castShadow receiveShadow frustumCulled={false} />;
}

const FLOCK = 9;
function Pigeons() {
  const bodies = useRef<THREE.InstancedMesh>(null!);
  const wings = useRef<THREE.InstancedMesh>(null!);
  const { encounters, layout } = usePlay();
  // One flock by the first musician, one picking at crumbs in every school yard.
  const homes = useMemo(() => {
    const at = encounters[0]?.at;
    const yards = layout.props.filter((p) => p.kind === 'yard-paint');
    return [...(at ? [[at[0] + 6.4, at[1] + 0.5]] : []), ...yards.map((p) => [p.x + 2.4, p.z - 0.4])] as [number, number][];
  }, [encounters, layout]);
  const count = homes.length * FLOCK;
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
  const birds = useMemo(
    () => Array.from({ length: count }, (_, i) => {
      const [cx, cz] = homes[Math.floor(i / FLOCK)]!;
      const a = i * 2.4;
      const r = 0.5 + (i % 4) * 0.32;
      return { hx: cx + Math.cos(a) * r * 1.9, hz: cz + Math.sin(a) * r * 0.55, a: i * 1.9, fly: 0, dir: a, ph: i * 1.31, landed: true };
    }),
    [homes, count],
  );
  useFrame(({ clock, camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const { x, z } = live.player;
    if (!bodies.current) return;
    /** Birds that went up this frame, flock by flock. */
    const startled = new Array<number>(homes.length).fill(0);
    birds.forEach((b, i) => {
      if (b.fly <= 0 && Math.hypot(b.hx - x, b.hz - z) < 2) {
        b.fly = 0.001;
        b.dir = Math.atan2(b.hx - x, b.hz - z);
        startled[Math.floor(i / FLOCK)]!++;
      }
      if (b.fly > 0) {
        b.fly += dt;
        // Come home once they've been gone a while and the coast is clear.
        if (b.fly > 7 && Math.hypot(b.hx - x, b.hz - z) > 4) b.fly = -1.4;
      } else if (b.fly < 0) {
        b.fly = Math.min(0, b.fly + dt);
        // Feet down: each one lands with its own braking flutter.
        if (b.fly > -0.45 && !b.landed) {
          b.landed = true;
          audio.settle(heard(b.hx, b.hz, camera, x, z));
        }
      }
      if (b.fly > 0) b.landed = false;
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
      // In step with what you hear (wings.ts): about nine beats a second going up, easing to seven; slower coming down.
      const cycles = b.fly > 0 ? (b.fly < 1.1 ? 9.6 * b.fly - 1.18 * b.fly ** 2 : 9.13 + 7 * (b.fly - 1.1)) : 6.5 * t;
      const flap = airborne ? Math.sin(cycles * Math.PI * 2 + b.ph) * 0.9 : -1.25;
      for (const side of [0, 1]) {
        q.setFromEuler(e3.set(peck, yaw + side * Math.PI, side ? flap : flap, 'YXZ'));
        wings.current.setMatrixAt(i * 2 + side, m4.compose(p3.set(px, y + 0.21 * visible, pz), q, s3.setScalar(airborne ? visible : visible * 0.72)));
      }
    });
    startled.forEach((n, f) => n && audio.flutter(n, heard(homes[f]![0], homes[f]![1], camera, x, z)));
    bodies.current.instanceMatrix.needsUpdate = true;
    wings.current.instanceMatrix.needsUpdate = true;
  });
  if (!count) return null;
  return (
    <>
      <instancedMesh ref={bodies} args={[bodyGeo, undefined, count]} castShadow frustumCulled={false}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={wings} args={[wingGeo, undefined, count * 2]} frustumCulled={false}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </instancedMesh>
    </>
  );
}

const seen = new THREE.Vector3();
/** Where a sound at (`sx`, `sz`) on the ground is heard: left or right as the camera looks, and softer with distance from you. */
function heard(sx: number, sz: number, camera: THREE.Camera, x: number, z: number) {
  seen.set(sx, CURB_HEIGHT + 0.3, sz).project(camera);
  const pan = Math.max(-1, Math.min(1, seen.x)) * 0.8 * (seen.z > 1 ? -1 : 1);
  return { pan, near: 1 / (1 + (Math.hypot(sx - x, sz - z) / 7) ** 2) };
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

/** The school flag, rippling out from its pole. All flags share one cloth. */
function Flags() {
  const { layout } = usePlay();
  const poles = useMemo(() => layout.props.filter((p) => p.kind === 'flagpole'), [layout]);
  const cloth = useMemo(() => {
    const g = new THREE.PlaneGeometry(2.6, 1.5, 9, 3).translate(1.35, 0, 0);
    const colors = new Float32Array(g.attributes.position!.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < colors.length / 3; i++) {
      const row = Math.floor(i / 10);
      c.set(row < 1 ? '#e9ad45' : row < 3 ? '#3b5a86' : '#f3e6cb').toArray(colors, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);
  useEffect(() => () => cloth.dispose(), [cloth]);
  useFrame(({ clock }) => {
    if (!poles.length) return;
    const p = cloth.attributes.position!;
    const t = clock.elapsedTime;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const row = Math.floor(i / 10);
      p.setZ(i, Math.sin(x * 2.4 - t * 5 + row * 0.35) * 0.14 * x);
      p.setY(i, 0.75 - row * 0.5 - x * x * 0.05 + Math.sin(x * 1.7 - t * 4) * 0.04 * x);
    }
    p.needsUpdate = true;
  });
  return (
    <>
      {poles.map((p) => (
        <mesh key={`${p.x},${p.z}`} geometry={cloth} position={[p.x, p.y + 6.5, p.z]} rotation-y={-0.35} castShadow>
          <meshStandardMaterial vertexColors flatShading side={THREE.DoubleSide} roughness={0.85} />
        </mesh>
      ))}
    </>
  );
}

const BALL = 0.34;
const PAD = CURB_HEIGHT + 0.06;
/** A basketball on every court. Walk into it and it goes; it finds its way home once you've left. */
function Balls() {
  const { layout } = usePlay();
  const ref = useRef<THREE.InstancedMesh>(null!);
  const balls = useMemo(
    () => layout.props.filter((p) => p.kind === 'court-paint').map((p) => {
      const home: [number, number] = [p.x + 4.2, p.z + 4.6];
      return { home, x: home[0], y: 0, z: home[1], vx: 0, vy: 0, vz: 0, spin: new THREE.Quaternion() };
    }),
    [layout],
  );
  const geo = useMemo(() => {
    const k = new PropKit();
    k.add(new THREE.IcosahedronGeometry(BALL, 1), '#e07a32');
    for (const r of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]] as [number, number, number][]) k.add(new THREE.TorusGeometry(BALL * 0.97, 0.022, 3, 14), '#3a2a2c', [0, 0, 0], r);
    return k.build().lit;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, rawDt) => {
    if (!balls.length) return;
    const dt = Math.min(rawDt, 0.05);
    const { x: px, z: pz } = live.player;
    balls.forEach((b, i) => {
      const dx = b.x - px;
      const dz = b.z - pz;
      const near = Math.hypot(dx, dz);
      if (near < BALL + 0.55 && b.y < 1.2) {
        const [ux, uz] = near > 0.01 ? [dx / near, dz / near] : [1, 0];
        b.vx = ux * 8;
        b.vz = uz * 8;
        b.vy = 3.4;
        audio.bounce(1);
      }
      if (b.vx || b.vz || b.vy || b.y > 0) {
        b.vy -= 14 * dt;
        b.y += b.vy * dt;
        if (b.y <= 0) {
          b.y = 0;
          if (b.vy < -1.2) {
            if (near < 20) audio.bounce(Math.min(1, -b.vy / 5));
            b.vy *= -0.62;
          } else b.vy = 0;
        }
        const drag = Math.exp(-dt * (b.y > 0 ? 0.25 : 0.9));
        b.vx *= drag;
        b.vz *= drag;
        if (Math.hypot(b.vx, b.vz) < 0.15 && b.y === 0) b.vx = b.vz = 0;
        const [wx, wz] = [b.x + b.vx * dt, b.z + b.vz * dt];
        [b.x, b.z] = resolveCircle(wx, wz, BALL, layout.colliders, layout.bounds);
        // Pushed out of a wall: come back off it.
        if (Math.abs(b.x - wx) > 1e-4) b.vx = Math.abs(b.vx) * Math.sign(b.x - wx) * 0.7;
        if (Math.abs(b.z - wz) > 1e-4) b.vz = Math.abs(b.vz) * Math.sign(b.z - wz) * 0.7;
        const speed = Math.hypot(b.vx, b.vz);
        if (speed > 0) b.spin.premultiply(q.setFromAxisAngle(p3.set(b.vz / speed, 0, -b.vx / speed), (speed * dt) / BALL));
      } else if (Math.hypot(b.x - b.home[0], b.z - b.home[1]) > 9 && Math.hypot(px - b.home[0], pz - b.home[1]) > 45 && near > 45) {
        [b.x, b.z] = b.home;
      }
      ref.current.setMatrixAt(i, m4.compose(p3.set(b.x, PAD + BALL + b.y, b.z), b.spin, s3.setScalar(1)));
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  if (!balls.length) return null;
  return (
    <instancedMesh ref={ref} args={[geo, undefined, balls.length]} castShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors flatShading roughness={0.7} />
    </instancedMesh>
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

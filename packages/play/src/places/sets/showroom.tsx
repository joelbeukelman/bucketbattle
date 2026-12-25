import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PropKit } from '../../scene/props';
import { MACHINE_MADE, RoomKit } from './craft';
import { measure, model, shell, shelves, type StopSet } from './kit';

const [WHITE, PALE, BLUE, SCREEN, GREY, LINE] = ['#f7fafc', '#dbe6ee', '#a9c3d6', '#7cc4ee', '#93a5b4', '#c3d2dd'] as const;

/** One of the Constant's speakers. They are all the same one. */
function speaker(k: PropKit, x: number, y: number, z: number, s: number) {
  k.box(0.3 * s, 0.42 * s, 0.22 * s, WHITE, [x, y, z]);
  for (const [r, at] of [[0.1, 0.15], [0.05, 0.33]] as const) {
    k.add(new THREE.CylinderGeometry(r * s, r * s, 0.012, 20).rotateX(Math.PI / 2), LINE, [x, y + at * s, z + 0.112 * s]);
    k.add(new THREE.CylinderGeometry(r * 0.78 * s, r * 0.78 * s, 0.014, 20).rotateX(Math.PI / 2), GREY, [x, y + at * s, z + 0.114 * s]);
  }
}

/** Seamless white, one screen, and the same speaker over and over. Nothing here is worn, because nobody has touched it. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit(MACHINE_MADE);
  const calm = new RoomKit(MACHINE_MADE);
  const m = measure(plan);
  const { west, east, left, right, low, high, room, middle, top, tall, deep } = m;
  shell(calm, m, { wall: '#eaf1f6', side: '#dfe9f0', ceiling: '#ffffff', grout: '#ccd9e3', tile: () => '#f3f7fa', tiles: 1.2, lamps: '#ffffff', trim: '#f7fafc' });
  // Panels, exactly alike, with a seam of light round the wall.
  const n = tall ? 4 : 8;
  for (let i = 1; i < n; i++) calm.box(0.012, top, 0.01, LINE, [west + (room / n) * i, 0, -0.06]);
  calm.box(room, 0.03, 0.02, '#cdeaff', [middle, 1.12, -0.05], undefined, 1.15);
  for (const x of [west + 0.06, east - 0.06]) calm.box(0.02, 0.03, deep, '#cdeaff', [x, 1.12, deep / 2], undefined, 1.15);
  shelves(calm, m, { back: '#ffffff', wood: PALE, edge: '#8fd0f0' });
  for (const s of [left, right]) calm.box(0.012, high - low, 0.012, '#cdeaff', [s, low, 0.275], undefined, 1.2);

  // Speakers down both sides, in rows, on plinths.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    for (let r = 0; r < 3; r++) {
      calm.box(8, 0.03, 0.3, WHITE, [s * 4.4, 1.45 + r * 0.72, 0.15]);
      calm.box(8, 0.012, 0.012, '#cdeaff', [s * 4.4, 1.437 + r * 0.72, 0.29], undefined, 1.15);
      for (let i = 0; i < 12; i++) speaker(calm, s * (0.7 + i * 0.6), 1.48 + r * 0.72, 0.15, 0.9);
    }
  }
  calm.at(0, 0, 0);

  // The desk: one white block with a slot of light and nothing on it but a small slab of glass.
  const { x, width: w } = plan.counter;
  solid.box(w, 0.86, 0.46, WHITE, [x, 0.03, 0.88]);
  solid.box(w - 0.08, 0.03, 0.4, GREY, [x, 0, 0.88]);
  solid.box(w + 0.02, 0.025, 0.48, PALE, [x, 0.88, 0.88]);
  calm.box(w - 0.24, 0.018, 0.01, '#cdeaff', [x, 0.72, 1.112], undefined, 1.2);
  solid.add(new THREE.TorusGeometry(0.07, 0.008, 5, 24), BLUE, [x, 0.45, 1.115]);
  solid.box(0.3, 0.012, 0.2, '#3a4a58', [x + 0.2, 0.905, 0.9]);
  // One speaker, on show, under its own line.
  if (!tall) {
    const [rx, rz] = plan.rug;
    for (const i of [-1, 0, 1]) {
      solid.box(0.52, 0.8, 0.52, WHITE, [rx + 0.4 + i * 1.15, 0, rz]);
      solid.box(0.53, 0.015, 0.53, BLUE, [rx + 0.4 + i * 1.15, 0.74, rz]);
      speaker(solid, rx + 0.4 + i * 1.15, 0.8, rz, 1);
    }
  }
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

/** What each one plays, as its maker sees it: a flat sign on the front, and nothing else to tell them apart. */
const SIGNS: Record<string, (k: PropKit) => void> = {
  hum: (k) => k.box(0.16, 0.02, 0.008, BLUE, [0, 0.03, 0.137]),
  blip: (k) => k.box(0.035, 0.035, 0.008, BLUE, [0, 0.022, 0.137]),
  tick: (k) => [-1, 0, 1].forEach((i) => k.box(0.012, 0.035, 0.008, BLUE, [i * 0.04, 0.022, 0.137])),
  chime: (k) => [-1, 0, 1].forEach((i) => k.box(0.035, 0.012 + (i + 1) * 0.012, 0.008, BLUE, [i * 0.045, 0.022, 0.137])),
  clap: (k) => [-1, 1].forEach((i) => k.box(0.045, 0.035, 0.008, BLUE, [i * 0.03, 0.022, 0.137])),
  swell: (k) => [0, 1, 2, 3].forEach((i) => k.box(0.016, 0.01 + i * 0.009, 0.008, BLUE, [-0.04 + i * 0.027, 0.022, 0.137])),
};
const things: StopSet['things'] = Object.fromEntries(
  Object.entries(SIGNS).map(([id, sign]) => [
    id,
    {
      body(k: PropKit) {
        k.box(0.4, 0.56, 0.26, WHITE, [0, 0, 0]);
        k.box(0.36, 0.52, 0.01, '#eef4f8', [0, 0.02, 0.127]);
        k.add(new THREE.TorusGeometry(0.135, 0.012, 6, 28), LINE, [0, 0.215, 0.134]);
        k.add(new THREE.CylinderGeometry(0.06, 0.06, 0.014, 22).rotateX(Math.PI / 2), LINE, [0, 0.44, 0.13]);
        k.add(new THREE.SphereGeometry(0.035, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), GREY, [0, 0.44, 0.135]);
        k.add(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 8).rotateX(Math.PI / 2), '#8fe0ff', [0.15, 0.51, 0.135], undefined, 1.3);
        sign(k);
      },
      part: {
        at: [0, 0.215, 0.13] as [number, number, number],
        swing: [0, 0, 0.055] as [number, number, number],
        draw(k: PropKit) {
          k.add(new THREE.CylinderGeometry(0.125, 0.125, 0.01, 28).rotateX(Math.PI / 2), '#7d909f');
          k.add(new THREE.ConeGeometry(0.125, 0.045, 28, 1, true).rotateX(-Math.PI / 2), '#93a5b4', [0, 0, 0.006]);
          k.add(new THREE.SphereGeometry(0.045, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), PALE, [0, 0, 0.004]);
        },
      },
    },
  ]),
);

/** The one screen, always busy. Once you have been, somebody has taped a poster over it, painted by hand. */
const Extra: StopSet['Extra'] = ({ plan, step, done }) => {
  const m = useMemo(() => measure(plan), [plan]);
  const [sx, sy, sw, sh] = m.tall ? [0.62, 1.3, 1.1, 0.56] : [m.left - 1.15, 1.42, 1.7, 0.9];
  const made = useMemo(
    () => ({
      screen: model((k) => {
        k.box(sw + 0.06, sh + 0.06, 0.05, '#ffffff', [0, -0.03, 0]);
        k.box(sw, sh, 0.01, SCREEN, [0, 0, 0.025], undefined, 0.95);
      }, MACHINE_MADE),
      poster: model((k) => {
        k.box(0.62, 0.82, 0.012, '#f7ead0', [0, 0, 0], [0, 0, 0.05]);
        k.add(new THREE.CircleGeometry(0.2, 9), '#f0a63a', [0.03, 0.5, 0.012]);
        // A bucket, two sticks, and paint that ran.
        k.add(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 9, 1, true).scale(1, 1, 0.12), '#d8433a', [0, 0.27, 0.018]);
        k.box(0.27, 0.03, 0.012, '#8f2a24', [0, 0.36, 0.03], [0, 0, 0.03]);
        for (const s of [-1, 1]) k.box(0.028, 0.34, 0.012, '#2b2836', [s * 0.13, 0.42, 0.035], [0, 0, s * 0.55]);
        for (let i = 0; i < 5; i++) k.box(0.075, 0.075, 0.012, ['#3d5f9a', '#4fb8a8', '#d8433a', '#7a4a8a', '#3f8a4a'][i]!, [-0.2 + i * 0.1, 0.07 + (i % 2) * 0.015, 0.012], [0, 0, (i % 3) * 0.12 - 0.1]);
        for (const [x, h] of [[-0.05, 0.05], [0.06, 0.08]] as const) k.box(0.012, h, 0.01, '#d8433a', [x, 0.17 - h, 0.02]);
        for (const x of [-0.27, 0.25]) k.box(0.13, 0.045, 0.014, '#ffd23f', [x, 0.78 - (x > 0 ? 0 : 0.03), 0.01], [0, 0, x > 0 ? -0.6 : 0.7]);
      }),
    }),
    [sw, sh],
  );
  useEffect(() => () => Object.values(made).forEach((g) => (g.lit.dispose(), g.glow?.dispose())), [made]);
  const bars = useRef<THREE.InstancedMesh>(null!);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const count = 24;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime / step;
    for (let i = 0; i < count; i++) {
      // Always the same wave.
      const h = sh * (0.14 + 0.26 * (0.5 + 0.5 * Math.sin(i * 0.52 - t * 0.785)));
      m4.makeScale((sw / count) * 0.5, h, 0.01).setPosition(-sw / 2 + (i + 0.5) * (sw / count), sh / 2, 0.035);
      bars.current.setMatrixAt(i, m4);
    }
    bars.current.instanceMatrix.needsUpdate = true;
  });
  const paint = (g: ReturnType<typeof model>) => (
    <>
      <mesh geometry={g.lit} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.7} />
      </mesh>
      {g.glow && (
        <mesh geometry={g.glow}>
          <meshBasicMaterial vertexColors />
        </mesh>
      )}
    </>
  );
  return (
    <>
      <group position={[sx, sy, 0]}>
        {paint(made.screen)}
        <instancedMesh ref={bars} args={[undefined, undefined, count]} frustumCulled={false}>
          <boxGeometry />
          <meshBasicMaterial color="#f4fbff" />
        </instancedMesh>
      </group>
      {done && <group position={[sx - sw * 0.24, sy - sh * 0.12, 0.06]} scale={(sh * 1.3) / 0.82}>{paint(made.poster)}</group>}
    </>
  );
};

export const showroom: StopSet = { furnish, things, light: 'cool', hand: MACHINE_MADE, Extra };

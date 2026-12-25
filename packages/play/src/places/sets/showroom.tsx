import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { between, planOf } from '../plan';
import type { PropKit } from '../../scene/props';
import { MACHINE_MADE, RoomKit } from './craft';
import { measure, model, shell, type StopSet } from './kit';

const [WHITE, PALE, BLUE, SCREEN, GREY, LINE] = ['#f7fafc', '#dbe6ee', '#a9c3d6', '#7cc4ee', '#93a5b4', '#c3d2dd'] as const;

/** Six in a ring, clockwise from the top left. */
const ring = (x: number, y: number, r: number): [number, number][] => [120, 60, 0, -60, -120, 180].map((a) => [x + Math.cos((a * Math.PI) / 180) * r, y + Math.sin((a * Math.PI) / 180) * r]);
const [TALL, WIDE] = [{ x: 0, y: 2.78, r: 0.84 }, { x: 1.35, y: 1.62, r: 0.92 }];
const plan = planOf(
  { pegs: ring(TALL.x, TALL.y, TALL.r), cell: [0.76, 0.72], counter: { x: -0.62, width: 1 }, keeper: [-0.64, 0.4], you: [0.66, 1.05], walls: [-2, 2], view: between(-1.26, 1.26, 0, 3.95), eye: [0, 0] },
  { pegs: ring(WIDE.x, WIDE.y, WIDE.r), cell: [0.84, 0.79], size: 1.08, counter: { x: -1.3, width: 1.1 }, keeper: [-1.32, 0.4], you: [-2.45, 1.05], view: between(-2.95, 2.95, 0, 2.95), eye: [0, 0] },
);
const centre = (m: { tall: boolean }) => (m.tall ? TALL : WIDE);

/** Seamless white, one ring of light, and the same speaker six times. Nothing here is worn, because nobody has touched it; nothing stands on a shelf, because nothing is for you. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit(MACHINE_MADE);
  const calm = new RoomKit(MACHINE_MADE);
  const m = measure(plan);
  const { west, east, room, middle, top, tall } = m;
  shell(calm, m, { wall: '#e9f0f5', side: '#dfe9f0', ceiling: '#ffffff', grout: '#d3dfe8', tile: () => '#f3f7fa', tiles: 2, lamps: null });
  // The same doorway of light over and over, coming towards you.
  for (let i = 0; i < 10; i++) {
    const z = 0.5 + i * 1.5;
    for (const s of [west + 0.11, east - 0.11]) {
      calm.box(0.12, top, 0.42, WHITE, [s, 0, z]);
      calm.box(0.025, top - 0.05, 0.05, '#cdeaff', [s + (s < middle ? 0.07 : -0.07), 0, z], undefined, 1.2);
    }
    calm.box(room, 0.12, 0.42, WHITE, [middle, top - 0.14, z]);
    calm.box(room - 0.2, 0.025, 0.05, '#cdeaff', [middle, top - 0.165, z], undefined, 1.2);
    calm.box(room - 0.2, 0.006, 0.03, '#cdeaff', [middle, -0.004, z], undefined, 1.1);
  }
  // The ring they hang on, a spoke to each, and a dish of shadow in the wall behind.
  const { x: cx, y: cy, r } = centre(m);
  const round = (rr: number, d: number, c: string, z: number, glow = 0) => calm.add(new THREE.CylinderGeometry(rr, rr, d, 64).rotateX(Math.PI / 2), c, [cx, cy, z], undefined, glow);
  round(r * 1.5, 0.02, '#d9e5ee', -0.055);
  round(r * 1.46, 0.02, '#f4f8fb', -0.045);
  calm.add(new THREE.TorusGeometry(r * 1.48, 0.018, 8, 72), '#bfe6ff', [cx, cy, -0.03], undefined, 1.25);
  calm.add(new THREE.TorusGeometry(r, 0.02, 8, 72), LINE, [cx, cy, 0.0]);
  for (const [x, y] of plan.pegs) calm.add(new THREE.CylinderGeometry(0.012, 0.012, r * 0.62, 8).rotateZ(Math.atan2(y - cy, x - cx) + Math.PI / 2), LINE, [cx + (x - cx) * 0.66, cy + (y - cy) * 0.66, 0]);

  // The desk: a drum of white with a line of light round it and nothing on it but a slab of glass.
  const { x, width: w } = plan.counter;
  const puck = (rr: number, h: number, c: string, y: number, glow = 0) => (glow ? calm : solid).add(new THREE.CylinderGeometry(rr, rr, h, 48).scale(1, 1, 0.42), c, [x, y + h / 2, 0.92], undefined, glow);
  puck(w / 2 - 0.05, 0.06, GREY, 0);
  puck(w / 2, 0.62, WHITE, 0.05);
  puck(w / 2 - 0.015, 0.03, '#cdeaff', 0.67, 1.2);
  puck(w / 2, 0.17, WHITE, 0.7);
  puck(w / 2 + 0.015, 0.02, PALE, 0.87);
  solid.box(0.26, 0.012, 0.17, '#3a4a58', [x + 0.16, 0.895, 0.95]);
  if (!tall) {
    // Along the wall: five trees, clipped to the same cube.
    for (let i = 0; i < 4; i++) {
      const at = west + 0.55 + i * 0.72;
      solid.box(0.3, 0.3, 0.3, WHITE, [at, 0, 0.26]);
      solid.box(0.03, 0.42, 0.03, GREY, [at, 0.3, 0.26]);
      solid.box(0.42, 0.42, 0.42, '#8fb8a4', [at, 0.72, 0.26]);
    }
    // One word nobody can read, in light.
    for (let i = 0; i < 9; i++) calm.box(0.14, 0.02, 0.012, '#bfe6ff', [west + 0.55 + i * 0.27, 2.2, -0.05], undefined, 1.2);
  }
  // Marks on the floor for where to stand.
  for (const [sx, sz] of [plan.you, plan.rug]) {
    calm.add(new THREE.TorusGeometry(0.4, 0.012, 6, 40).rotateX(Math.PI / 2), '#8fd0f0', [sx, 0.004, sz], undefined, 1.05);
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

/** In the middle of the ring, the one thing that moves: always the same wave. Once you have been, somebody has taped a poster over it, painted by hand. */
const Extra: StopSet['Extra'] = ({ plan, step, done }) => {
  const { x, y, r } = centre(useMemo(() => measure(plan), [plan]));
  const made = useMemo(
    () =>
      model((k) => {
        k.box(0.62, 0.82, 0.012, '#f7ead0', [0, 0, 0], [0, 0, 0.05]);
        k.add(new THREE.CircleGeometry(0.2, 9), '#f0a63a', [0.03, 0.5, 0.012]);
        // A bucket, two sticks, and paint that ran.
        k.add(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 9, 1, true).scale(1, 1, 0.12), '#d8433a', [0, 0.27, 0.018]);
        k.box(0.27, 0.03, 0.012, '#8f2a24', [0, 0.36, 0.03], [0, 0, 0.03]);
        for (const s of [-1, 1]) k.box(0.028, 0.34, 0.012, '#2b2836', [s * 0.13, 0.42, 0.035], [0, 0, s * 0.55]);
        for (let i = 0; i < 5; i++) k.box(0.075, 0.075, 0.012, ['#3d5f9a', '#4fb8a8', '#d8433a', '#7a4a8a', '#3f8a4a'][i]!, [-0.2 + i * 0.1, 0.07 + (i % 2) * 0.015, 0.012], [0, 0, (i % 3) * 0.12 - 0.1]);
        for (const [dx, h] of [[-0.05, 0.05], [0.06, 0.08]] as const) k.box(0.012, h, 0.01, '#d8433a', [dx, 0.17 - h, 0.02]);
        for (const dx of [-0.27, 0.25]) k.box(0.13, 0.045, 0.014, '#ffd23f', [dx, 0.78 - (dx > 0 ? 0 : 0.03), 0.01], [0, 0, dx > 0 ? -0.6 : 0.7]);
      }),
    [],
  );
  useEffect(() => () => made.lit.dispose(), [made]);
  const bars = useRef<THREE.InstancedMesh>(null!);
  const [m4, turn, at, size] = useMemo(() => [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()], []);
  const axis = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const count = 48;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime / step;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const long = r * (0.07 + 0.13 * (0.5 + 0.5 * Math.sin(i * 0.7854 - t * 0.785)));
      const mid = r * 0.24 + long / 2;
      m4.compose(at.set(x + Math.cos(a) * mid, y + Math.sin(a) * mid, 0.02), turn.setFromAxisAngle(axis, a), size.set(long, r * 0.018, 0.01));
      bars.current.setMatrixAt(i, m4);
    }
    bars.current.instanceMatrix.needsUpdate = true;
  });
  const s = (r * 0.86) / 0.82;
  return (
    <>
      <instancedMesh ref={bars} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial color={SCREEN} />
      </instancedMesh>
      {done && (
        <mesh geometry={made.lit} position={[x + 0.02, y - 0.41 * s, 0.07]} scale={s} castShadow>
          <meshStandardMaterial vertexColors flatShading roughness={0.7} />
        </mesh>
      )}
    </>
  );
};

export const showroom: StopSet = { furnish, things, light: 'cool', hand: MACHINE_MADE, Extra, plan };

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import { between, planOf } from '../plan';
import { RoomKit } from './craft';
import type { PropKit } from '../../scene/props';
import { dice, measure, model, shell, type StopSet } from './kit';

const [TEAL, TEAL_DARK, CORAL, CREAM, STEEL, GLASS, INK, YELLOW, WOOD] = ['#4fb8b4', '#2c7f82', '#e0735c', '#f6efe0', '#c3c9ce', '#2f5a6a', '#2b2836', '#f0c75a', '#c08a56'] as const;
const CLOTHES = ['#e58aa8', '#f0c75a', '#3d5f9a', '#d8433a', '#f6efe0', '#7a4a8a', '#4fb8a8'];

/** A front loader, `s` metres wide, standing at y with its door to the room. */
function machine(k: PropKit, x: number, y: number, s: number, color: string, wash: string, z = 0.2) {
  const disc = (r: number, h: number, c: string, at: number, seg = 18) => k.add(new THREE.CylinderGeometry(r * s, r * s, h, seg).rotateX(Math.PI / 2), c, [x, y + s * 0.47, z + at]);
  k.box(s, s * 1.1, 0.4, color, [x, y, z - 0.16]);
  k.box(s * 0.94, s * 0.15, 0.02, STEEL, [x, y + s * 0.91, z + 0.05]);
  k.box(s * 0.3, s * 0.06, 0.02, INK, [x - s * 0.22, y + s * 0.955, z + 0.063]);
  for (const i of [0, 1]) k.add(new THREE.CylinderGeometry(s * 0.04, s * 0.04, 0.03, 8).rotateX(Math.PI / 2), i ? CORAL : YELLOW, [x + s * (0.18 + i * 0.14), y + s * 0.985, z + 0.065]);
  disc(0.36, 0.05, STEEL, 0.055);
  disc(0.29, 0.02, GLASS, 0.085);
  // Hinge, handle, feet, a kick plate and a sticker.
  k.box(s * 0.05, s * 0.16, 0.05, STEEL, [x - s * 0.37, y + s * 0.39, z + 0.045]);
  k.box(s * 0.07, s * 0.13, 0.05, INK, [x + s * 0.34, y + s * 0.405, z + 0.075]);
  k.box(s * 0.86, s * 0.05, 0.015, STEEL, [x, y + s * 0.025, z + 0.05]);
  k.box(s * 0.13, s * 0.08, 0.01, YELLOW, [x + s * 0.36, y + s * 0.79, z + 0.045], [0, 0, 0.12]);
  k.add(new THREE.TorusGeometry(s * 0.3, s * 0.02, 5, 18), INK, [x, y + s * 0.47, z + 0.085]);
  k.blob(s * 0.15, wash, [x + s * 0.05, y + s * 0.38, z + 0.03]);
  k.blob(s * 0.11, CREAM, [x - s * 0.1, y + s * 0.5, z + 0.04]);
}

const plan = planOf(
  { pegs: [[-0.84, 2.42], [0, 2.42], [0.84, 2.42]], cell: [0.84, 0.94], size: 1.34, out: 0.1, counter: { x: -0.62, width: 1.2 }, keeper: [-0.66, 0.5], you: [0.72, 1.1], walls: [-2.1, 2.1], view: between(-1.28, 1.28, 0, 3.3), eye: [-0.05, 0.02] },
  { pegs: [[0.4, 1.62], [1.4, 1.62], [2.4, 1.62]], cell: [1, 1.08], size: 1.55, out: 0.1, counter: { x: -1.35, width: 1.3 }, keeper: [-1.4, 0.5], you: [-2.45, 1.1], view: between(-2.95, 2.95, 0, 2.95), eye: [-0.08, 0.03] },
);

/** The wall is the machines: they go from the floor to the ceiling, and three of them are yours. No counter, only somebody ironing. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, left, room, middle, tall, deep, high } = m;
  const pick = dice(41);
  shell(calm, m, { wall: '#9fd2cc', side: '#b9e0d8', ceiling: '#eef4ee', trim: TEAL_DARK, grout: '#8fc4bd', tile: (i, j) => ((i * 5 + j * 3) % 11 === 0 ? CORAL : (i + j) % 2 ? '#eef3e8' : '#8ed0c8'), tiles: 0.34 });

  // The bank. Every machine but yours is the colour of the wall.
  const [w, h] = plan.cell;
  const size = w * 0.9;
  const from = plan.pegs[0]!;
  for (let c = -8; c < 9; c++)
    for (let r = -2; r < 3; r++) {
      const [x, y] = [from[0] + c * w, from[1] - 0.27 * plan.size! + r * h];
      if (x < west + size / 2 || x > east - size / 2 + 0.2 || y < -0.1 || (!tall && x < left - 0.1)) continue;
      const yours = r === 0 && c >= 0 && c < 3;
      calm.box(w, 0.07, 0.34, TEAL_DARK, [x, y - 0.08, 0.1]);
      calm.box(0.05, h, 0.34, TEAL_DARK, [x - w / 2, y - 0.08, 0.1]);
      if (yours) {
        // Lit from inside the wall.
        calm.box(w - 0.06, h - 0.09, 0.02, '#ffe08a', [x, y, -0.03], undefined, 1.05);
        continue;
      }
      machine(calm, x, y, size, (c + r) % 3 ? '#a8d8d2' : '#94ccc6', CLOTHES[pick(7)]!, 0.1);
      // A number on each, and now and then a note: out of order.
      if (pick(5) === 0) calm.box(0.2, 0.16, 0.01, CREAM, [x + 0.05, y + size * 0.4, 0.24], [0, 0, 0.1]);
    }
  if (!tall) {
    // The rest of the wall is a window on the street at night, with a bench under it.
    const [a, b] = [west + 0.35, left - 0.35];
    const [mid, wide] = [(a + b) / 2, b - a];
    calm.box(wide, 1.75, 0.03, '#2d3f73', [mid, 1.05, -0.04], undefined, 0.9);
    for (let i = 0; i < 7; i++) {
      const [bw, bh] = [wide / 7, 0.6 + ((i * 5) % 4) * 0.24];
      calm.box(bw - 0.02, bh, 0.01, ['#1f2a52', '#283463', '#1a2347'][i % 3]!, [a + bw * (i + 0.5), 1.05, -0.018], undefined, 1);
      for (let n = 0; n < 6; n++) if ((i * 3 + n * 5) % 4) calm.box(0.06, 0.08, 0.006, n % 3 ? '#ffd27a' : '#ff9a6a', [a + bw * (i + 0.3 + (n % 2) * 0.35), 1.15 + Math.floor(n / 2) * 0.2, -0.01], undefined, 1);
    }
    calm.add(new THREE.CylinderGeometry(0.17, 0.17, 0.01, 20).rotateX(Math.PI / 2), '#fff3cf', [b - 0.5, 2.5, -0.02], undefined, 1);
    for (let i = 0; i <= 3; i++) calm.box(0.07, 1.85, 0.1, CREAM, [a + (wide / 3) * i, 1, 0]);
    for (const y of [1, 2.8]) calm.box(wide + 0.14, 0.08, 0.16, CREAM, [mid, y, 0.02]);
    calm.box(wide, 0.1, 0.4, CORAL, [mid, 0.44, 0.16]);
    for (const s of [-1, 1]) calm.box(0.08, 0.44, 0.34, TEAL_DARK, [mid + s * (wide / 2 - 0.2), 0, 0.16]);
    // Left behind on it: a glove, a bag, a sports sock.
    calm.box(0.34, 0.26, 0.2, YELLOW, [a + 0.5, 0.54, 0.16]);
    calm.box(0.2, 0.05, 0.1, '#d8433a', [a + 0.95, 0.54, 0.2], [0, 0.4, 0]);
  }
  // Soap bars, a tube of light and a row of hooks round the sides.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    if (turn < 0) for (let i = 0; i < 5; i++) {
      // Dryers with great round doors.
      const at = s * (1.35 + i * 1.7);
      calm.box(1.6, 2.5, 0.3, i % 2 ? '#f0e2b8' : '#f6d98e', [at, 0.05, 0.1]);
      for (const y of [0.72, 1.9]) {
        calm.add(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 22).rotateX(Math.PI / 2), STEEL, [at, y, 0.27]);
        calm.add(new THREE.CylinderGeometry(0.41, 0.41, 0.03, 22).rotateX(Math.PI / 2), '#5a3a34', [at, y, 0.3]);
        for (let n = 0; n < 4; n++) calm.blob(0.17, CLOTHES[pick(7)]!, [at - 0.2 + n * 0.13, y - 0.18 + (n % 2) * 0.12, 0.25]);
      }
    } else {
      calm.box(9, 0.07, 0.4, CREAM, [s * 4.9, 0.95, 0.2]);
      for (let i = 0; i < 16; i++) {
        const at = s * (0.8 + i * 0.5);
        calm.box(0.32, 0.4 + (i % 3) * 0.08, 0.22, [CORAL, TEAL, YELLOW, '#3d5f9a'][i % 4]!, [at, 1.02, 0.2]);
        calm.box(0.22, 0.17, 0.01, CREAM, [at, 1.12, 0.316]);
      }
      for (let i = 0; i < 5; i++) {
        const at = s * (1.2 + i * 1.7);
        calm.box(1.3, 0.9, 0.04, '#2d3f73', [at, 1.9, 0.02], undefined, 0.9);
        for (const x of [-0.66, 0, 0.66]) calm.box(0.06, 0.96, 0.08, CREAM, [at + x, 1.87, 0.04]);
        for (const y of [1.86, 2.8]) calm.box(1.38, 0.06, 0.08, CREAM, [at, y, 0.04]);
      }
    }
  }
  calm.at(0, 0, 0);
  // Two tubes of light and the pipes that feed it all.
  for (const x of tall ? [-0.7, 0.7] : [-1.8, 0, 1.8]) calm.box(0.09, 0.05, deep * 0.5, '#ffffff', [middle + x, m.top - 0.12, deep * 0.28], undefined, 1.4);
  for (const [i, c] of ['#aeb6bf', '#c9953a'].entries()) calm.add(new THREE.CylinderGeometry(0.04, 0.04, room, 8).rotateZ(Math.PI / 2), c, [middle, high + 0.62 + i * 0.12, 0.28]);

  // An ironing board on crossed legs, a shirt over it and the iron standing on its heel.
  const { x, width } = plan.counter;
  const bz = 0.98;
  solid.box(width * 0.82, 0.055, 0.34, YELLOW, [x - width * 0.06, 0.82, bz]);
  solid.add(new THREE.CylinderGeometry(0.17, 0.17, 0.055, 16).scale(1.7, 1, 1), YELLOW, [x + width * 0.35, 0.847, bz]);
  for (let i = 0; i < 6; i++) solid.box(0.05, 0.006, 0.345, CREAM, [x - width * 0.4 + i * width * 0.14, 0.876, bz]);
  for (const z of [-0.12, 0.12]) for (const s of [-1, 1]) solid.box(0.035, 1.02, 0.035, STEEL, [x + s * 0.32, -0.02, bz + z], [0, 0, s * 0.66]);
  solid.box(0.34, 0.02, 0.38, '#e58aa8', [x + 0.02, 0.88, bz], [0, 0.06, 0]);
  solid.box(0.34, 0.3, 0.018, '#e58aa8', [x + 0.02, 0.59, bz + 0.185], [0.05, 0, 0]);
  for (const i of [0, 1, 2]) solid.add(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 8).rotateX(Math.PI / 2), CREAM, [x + 0.02, 0.65 + i * 0.08, bz + 0.2]);
  solid.box(0.12, 0.2, 0.12, STEEL, [x + width * 0.36, 0.875, bz], [0.12, 0.3, 0]);
  solid.box(0.05, 0.16, 0.05, CORAL, [x + width * 0.34, 0.9, bz - 0.09], [0.12, 0.3, 0]);
  // A basket of what is still to do.
  const bx = x - width * 0.32;
  solid.cyl(0.25, 0.2, 0.34, TEAL, [bx, 0, bz + 0.32], undefined, 14);
  solid.cyl(0.265, 0.265, 0.045, CREAM, [bx, 0.31, bz + 0.32], undefined, 14);
  for (let i = 0; i < 6; i++) solid.blob(0.12, CLOTHES[i]!, [bx + Math.cos(i * 1.05) * 0.12, 0.4 + (i % 2) * 0.05, bz + 0.32 + Math.sin(i * 1.05) * 0.1]);
  // A trolley out in the aisle.
  const [rx, rz] = plan.rug;
  solid.at(rx - 0.4, 0, rz, 0.25);
  solid.box(1.1, 0.05, 0.7, STEEL, [0, 0.16, 0]);
  for (const s of [-1, 1]) {
    solid.box(0.04, 0.42, 0.7, CORAL, [s * 0.55, 0.18, 0]);
    solid.box(1.1, 0.42, 0.04, CORAL, [0, 0.18, s * 0.34]);
  }
  for (let i = 0; i < 12; i++) solid.blob(0.2, CLOTHES[i % 7]!, [-0.36 + (i % 4) * 0.24, 0.5 + (i % 3) * 0.05, -0.2 + Math.floor(i / 4) * 0.2], [i, i * 2, 0]);
  solid.at(0, 0, 0);
  // Mind the wet floor, and where it is wet.
  solid.at(rx - (tall ? 0.6 : 1.5), 0, rz + 1.3, 0.35);
  for (const s of [-1, 1]) solid.box(0.4, 0.66, 0.03, YELLOW, [0, 0, s * 0.12], [s * -0.19, 0, 0]);
  solid.box(0.24, 0.2, 0.012, INK, [0, 0.26, 0.145], [-0.19, 0, 0]);
  solid.at(0, 0, 0);
  for (const [dx, dz, r] of [[0.1, 2, 0.5], [0.6, 2.25, 0.34], [-0.45, 2.3, 0.26]] as const) calm.add(new THREE.CylinderGeometry(r, r, 0.006, 18).scale(1.3, 1, 0.8), '#c9f2f4', [rx + dx, 0.008, rz + dz]);
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

const drum = (body: string, trim: string, wash: [string, string, string]): StopSet['things'][string] => ({
  body(k) {
    k.box(0.56, 0.6, 0.26, body, [0, 0, -0.03]);
    k.box(0.52, 0.09, 0.01, STEEL, [0, 0.495, 0.105]);
    for (const i of [0, 1, 2]) k.add(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 8).rotateX(Math.PI / 2), [trim, YELLOW, INK][i]!, [0.05 + i * 0.075, 0.54, 0.115]);
    k.add(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 22).rotateX(Math.PI / 2), trim, [0, 0.25, 0.11]);
    k.add(new THREE.CylinderGeometry(0.175, 0.175, 0.02, 22).rotateX(Math.PI / 2), GLASS, [0, 0.25, 0.135]);
  },
  part: {
    at: [0, 0.25, 0.14],
    turn: [0, 0, 1.6],
    draw(k) {
      for (const [i, c] of wash.entries()) k.add(new THREE.SphereGeometry(0.066, 8, 6).scale(1.2, 0.9, 0.4), c, [Math.cos(i * 2.1) * 0.08, Math.sin(i * 2.1) * 0.08, 0.01]);
    },
  },
});
const things: StopSet['things'] = {
  washer: drum('#ffffff', CORAL, ['#3d5f9a', '#f6efe0', '#e58aa8']),
  dryer: drum('#f3e2b8', TEAL_DARK, ['#d8433a', '#f0c75a', '#7a4a8a']),
  coins: {
    body(k) {
      k.box(0.42, 0.62, 0.2, CORAL, [0, 0, -0.03]);
      k.box(0.34, 0.2, 0.01, CREAM, [0, 0.36, 0.075]);
      for (const i of [0, 1, 2]) k.add(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 12).rotateX(Math.PI / 2), YELLOW, [-0.1 + i * 0.1, 0.46, 0.085]);
      k.box(0.24, 0.12, 0.012, INK, [0, 0.09, 0.075]);
      k.box(0.28, 0.03, 0.09, STEEL, [0, 0.07, 0.11]);
    },
    part: {
      at: [0, 0.1, 0.12],
      swing: [0, 0.14, 0.02],
      draw(k) {
        for (const i of [0, 1, 2]) k.cyl(0.042, 0.042, 0.014, YELLOW, [-0.06 + i * 0.06, i * 0.01, 0], [0.2, 0, 0.1], 12);
      },
    },
  },
};

/** What hangs on the line, from the pegs down. */
const WASHING: ((k: PropKit) => void)[] = [
  (k) => {
    k.box(0.34, 0.4, 0.03, '#d8433a', [0, -0.42, 0]);
    for (const s of [-1, 1]) k.box(0.14, 0.2, 0.028, '#d8433a', [s * 0.21, -0.22, 0], [0, 0, s * 0.5]);
    k.box(0.35, 0.07, 0.034, CREAM, [0, -0.25, 0]);
  },
  (k) => [-0.07, 0.07].forEach((x) => (k.box(0.075, 0.26, 0.04, CREAM, [x, -0.27, 0]), k.box(0.14, 0.075, 0.04, CREAM, [x + 0.03, -0.31, 0]), k.box(0.08, 0.035, 0.044, '#3d5f9a', [x, -0.07, 0]))),
  (k) => {
    k.box(0.36, 0.5, 0.025, YELLOW, [0, -0.5, 0]);
    for (const y of [-0.42, -0.34, -0.14]) k.box(0.365, 0.035, 0.03, CORAL, [0, y, 0]);
  },
  (k) => {
    k.box(0.3, 0.12, 0.04, '#3d5f9a', [0, -0.14, 0]);
    for (const s of [-1, 1]) k.box(0.13, 0.36, 0.04, '#3d5f9a', [s * 0.08, -0.48, 0], [0, 0, s * 0.05]);
  },
];

/** Washing on a line across the room, and suds once the machines are in step. */
const Extra: StopSet['Extra'] = ({ plan: { walls, view, tall }, step, done }) => {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const bubbles = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: walls[0] + 0.4 + ((i * 0.618) % 1) * (walls[1] - walls[0] - 0.8), z: 1.3 + ((i * 0.37) % 1) * 1.6, r: 0.03 + ((i * 0.77) % 1) * 0.06, from: (i * 0.29) % 1, pace: 0.05 + ((i * 0.53) % 1) * 0.05 })), [walls]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const made = useMemo(() => WASHING.map((draw) => model((k) => (draw(k), [-0.1, 0.1].forEach((x) => k.box(0.022, 0.075, 0.05, WOOD, [x, -0.045, 0]))))), []);
  useEffect(() => () => made.forEach((g) => g.lit.dispose()), [made]);
  const hung = useRef<(THREE.Group | null)[]>([]);
  const [from, to, y] = tall ? [-1.7, 1.7, view.y + view.height / 2 + 0.02] : [-3.3, 0.05, 2.86];
  const count = tall ? 6 : 6;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // They swing with the machines, once those agree.
    if (!reducedMotion()) hung.current.forEach((g, i) => g && (g.rotation.set(Math.sin(t * 1.1 + i * 1.3) * 0.08, 0, done ? Math.sin((t / step / 2) * Math.PI + (i % 2) * 0.3) * 0.11 : Math.sin(t * 0.8 + i * 2.1) * 0.05)));
    if (!ref.current) return;
    bubbles.forEach((b, i) => {
      const up = (b.from + t * b.pace) % 1;
      m4.makeScale(b.r, b.r, b.r).setPosition(b.x + Math.sin(t * 0.8 + i) * 0.12, up * (view.y + view.height * 0.6), b.z);
      ref.current.setMatrixAt(i, m4);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <mesh position={[(from + to) / 2, y, 0.62]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.008, 0.008, to - from, 5]} />
        <meshBasicMaterial color={CREAM} />
      </mesh>
      {Array.from({ length: count }, (_, i) => (
        <group key={i} ref={(g) => void (hung.current[i] = g)} position={[from + ((i + 0.5) * (to - from)) / count, y, 0.62]}>
          <mesh geometry={made[(i * 3 + 1) % made.length]!.lit} castShadow>
            <meshStandardMaterial vertexColors flatShading roughness={0.9} />
          </mesh>
        </group>
      ))}
      {done && (
        <instancedMesh ref={ref} args={[undefined, undefined, bubbles.length]} frustumCulled={false}>
          <sphereGeometry args={[1, 12, 9]} />
          <meshStandardMaterial color="#f4fdff" transparent opacity={0.55} roughness={0.15} />
        </instancedMesh>
      )}
    </>
  );
};

export const laundromat: StopSet = { furnish, things, Extra, plan, light: 'bright' };

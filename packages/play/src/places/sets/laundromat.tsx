import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomKit } from './craft';
import type { PropKit } from '../../scene/props';
import { dice, measure, picture, shell, shelves, type StopSet } from './kit';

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

/** Teal and coral tiles, machines to the ceiling, a folding table, and a shelf of things nobody came back for. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, left, high, room, middle, tall } = m;
  const pick = dice(41);
  shell(calm, m, { wall: '#d6eee8', side: '#c4e4de', ceiling: '#eef4ee', trim: TEAL_DARK, grout: '#a9d2cc', tile: (i, j) => ((i + j) % 2 ? '#f3f4ea' : (i * 3 + j) % 7 === 0 ? CORAL : TEAL), tiles: 0.5 });
  // A band of coral tiles round the room.
  calm.box(room, 0.12, 0.04, CORAL, [middle, 1.32, -0.05]);
  for (let i = 0; i < room / 0.3; i++) calm.box(0.02, 1.32, 0.02, '#bfe0da', [west + i * 0.3, 0, -0.06]);
  // Machines down both sides, two high.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    for (let i = 0; i < 10; i++) for (let r = 0; r < (tall ? 4 : 3); r++) machine(calm, (turn > 0 ? -1 : 1) * (0.9 + i * 0.86), 0.06 + r * 0.92, 0.8, r % 2 ? CREAM : '#ffffff', CLOTHES[pick(CLOTHES.length)]!);
  }
  calm.at(0, 0, 0);
  shelves(calm, m, { back: '#fff3d6', wood: TEAL_DARK, edge: CORAL });
  // Lost property, under the things or beside them.
  const [sx, sw, sy] = tall ? [0.62, 1.5, 1.5] : [Math.max(left - 1.05, west + 0.9), 1.5, 2.35];
  calm.box(sw, 0.05, 0.3, WOOD, [sx, sy, 0.08]);
  calm.box(0.62, 0.17, 0.02, YELLOW, [sx, sy - 0.2, 0.1]);
  for (const i of [0, 1, 2]) calm.box(0.34 - i * 0.06, 0.02, 0.01, INK, [sx, sy - 0.08 - i * 0.045, 0.115]);
  // One glove, one shoe, nine odd drumsticks.
  calm.box(0.13, 0.17, 0.06, '#d8433a', [sx - 0.58, sy + 0.05, 0.1]);
  for (let i = 0; i < 4; i++) calm.box(0.026, 0.09, 0.05, '#d8433a', [sx - 0.63 + i * 0.034, sy + 0.21, 0.1]);
  calm.box(0.32, 0.1, 0.13, '#3d5f9a', [sx - 0.25, sy + 0.08, 0.1]);
  calm.box(0.34, 0.04, 0.14, CREAM, [sx - 0.25, sy + 0.05, 0.1]);
  calm.box(0.14, 0.14, 0.13, '#3d5f9a', [sx - 0.34, sy + 0.15, 0.1]);
  calm.cyl(0.13, 0.11, 0.2, TEAL_DARK, [sx + 0.42, sy + 0.05, 0.1], undefined, 12);
  for (let i = 0; i < 9; i++) calm.cyl(0.011, 0.014, 0.42, ['#d9a860', '#b5713a', '#e8c890'][i % 3]!, [sx + 0.42 + ((i % 5) - 2) * 0.035, sy + 0.12, 0.08 + (i % 3) * 0.03], [0, 0, ((i % 5) - 2) * -0.1], 6);
  if (tall) {
    // Behind you, more machines.
    for (let i = 0; i < 4; i++) machine(calm, west + 0.42 + i * 0.8, 0.06, 0.72, CREAM, CLOTHES[(i * 2) % 7]!, 0.12);
  } else {
    for (let i = 0; i < Math.floor((room - 0.6) / 0.84); i++) if (i < 1 || i > 2) machine(calm, west + 0.7 + i * 0.84, 0.06, 0.78, i % 2 ? CREAM : '#ffffff', CLOTHES[(i * 2) % 7]!, 0.12);
    picture(calm, sx, 3.0, 0.62, 0.5, CREAM, CORAL, [[0, 0.3, 0.7, 0.12, CREAM], [0, 0.55, 0.5, 0.12, YELLOW]]);
  }
  // Water and power: pipes along the wall, with brackets and a red valve.
  for (const [i, c] of (['#aeb6bf', '#c9953a'] as const).entries()) {
    calm.add(new THREE.CylinderGeometry(0.035, 0.035, room, 8).rotateZ(Math.PI / 2), c, [middle, high + (tall ? 0.14 : 0.2) + i * 0.11, -0.0]);
    for (let n = 0; n < room / 1.3; n++) calm.box(0.05, 0.1, 0.05, INK, [west + 0.6 + n * 1.3, high + (tall ? 0.09 : 0.15) + i * 0.11, -0.02]);
  }
  calm.add(new THREE.TorusGeometry(0.075, 0.018, 6, 12), '#d8433a', [left - 0.28, high + (tall ? 0.25 : 0.31), 0.07]);
  // A round clock over it all.
  const cy = high + 0.5;
  calm.add(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 24).rotateX(Math.PI / 2), CORAL, [middle, cy, -0.03]);
  calm.add(new THREE.CylinderGeometry(0.225, 0.225, 0.02, 24).rotateX(Math.PI / 2), CREAM, [middle, cy, 0]);
  for (let i = 0; i < 12; i++) calm.box(0.012, i % 3 ? 0.02 : 0.04, 0.008, INK, [middle + Math.sin(i * 0.5236) * 0.19, cy + Math.cos(i * 0.5236) * 0.19 - 0.01, 0.012], [0, 0, -i * 0.5236]);
  calm.box(0.022, 0.14, 0.01, INK, [middle, cy, 0.015]);
  calm.box(0.018, 0.18, 0.01, INK, [middle, cy, 0.018], [0, 0, -2]);

  // The folding table: steel legs, a wooden top, towels in piles.
  const { x, width: w } = plan.counter;
  for (const s of [-1, 1]) for (const z of [0.72, 1.04]) solid.box(0.05, 0.84, 0.05, STEEL, [x + s * (w / 2 - 0.05), 0, z]);
  solid.box(w - 0.1, 0.04, 0.34, STEEL, [x, 0.24, 0.88]);
  solid.box(w + 0.06, 0.07, 0.5, WOOD, [x, 0.83, 0.88]);
  for (let p = 0; p < 2; p++) for (let i = 0; i < 4 - p; i++) {
    const [at, turn] = [[x + (p ? w / 2 - 0.2 : -w / 2 + 0.2), 0.9 + i * 0.078, 0.9] as const, ((i * 7) % 3) * 0.05 - 0.05];
    solid.box(0.3, 0.075, 0.24, CLOTHES[(i + p * 3) % 7]!, [...at], [0, turn, 0]);
    // The fold.
    solid.box(0.285, 0.008, 0.012, INK, [at[0], at[1] + 0.034, at[2] + 0.118], [0, turn, 0]);
  }
  // Soap in boxes, each with its label and a scoop's worth of suds on it.
  for (let i = 0; i < 3; i++) {
    const at = x + (i - 1) * 0.38;
    solid.box(0.32, 0.27, 0.2, [CORAL, TEAL, YELLOW][i]!, [at, 0.28, 0.88], [0, (i - 1) * 0.08, 0]);
    solid.box(0.22, 0.13, 0.012, CREAM, [at, 0.34, 0.99], [0, (i - 1) * 0.08, 0]);
    for (const b of [0, 1, 2]) solid.add(new THREE.CylinderGeometry(0.028 - b * 0.005, 0.028 - b * 0.005, 0.012, 9).rotateX(Math.PI / 2), [TEAL_DARK, CORAL, '#3d5f9a'][i]!, [at - 0.045 + b * 0.05, 0.4 + (b % 2) * 0.03, 1.0]);
  }
  // On the table: an iron on its heel, and clothes pegs.
  solid.box(0.1, 0.17, 0.13, STEEL, [x - 0.06, 0.9, 0.8], [0.15, 0.4, 0]);
  solid.box(0.06, 0.13, 0.05, CORAL, [x - 0.04, 0.93, 0.72], [0.15, 0.4, 0]);
  for (let i = 0; i < 4; i++) solid.box(0.02, 0.014, 0.08, ['#d9a860', CORAL, '#d9a860', TEAL_DARK][i]!, [x + 0.1 + i * 0.035, 0.9, 1.05], [0, 0.4 - i * 0.3, 0]);
  // A basket on wheels out in the aisle, full.
  const [rx, rz] = plan.rug;
  solid.at(rx - 0.5, 0, rz, 0.25);
  solid.box(1, 0.05, 0.7, STEEL, [0, 0.16, 0]);
  for (const s of [-1, 1]) {
    solid.box(0.04, 0.42, 0.7, TEAL, [s * 0.5, 0.18, 0]);
    solid.box(1, 0.42, 0.04, TEAL, [0, 0.18, s * 0.34]);
    for (const t of [-1, 1]) solid.cyl(0.05, 0.05, 0.06, INK, [s * 0.4, 0.04, t * 0.26], [Math.PI / 2, 0, 0]);
  }
  for (let i = 0; i < 12; i++) solid.blob(0.2, CLOTHES[i % 7]!, [-0.33 + (i % 4) * 0.22, 0.5 + (i % 3) * 0.05, -0.2 + Math.floor(i / 4) * 0.2], [i, i * 2, 0]);
  solid.at(rx + 1, 0, rz + 0.3, -0.3);
  solid.box(0.42, 0.56, 0.24, YELLOW, [0, 0, 0]);
  solid.box(0.3, 0.2, 0.01, CORAL, [0, 0.24, 0.125]);
  solid.at(0, 0, 0);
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

/** Suds, once the machines are in step. */
const Extra: StopSet['Extra'] = ({ plan: { walls, view }, done }) => {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const bubbles = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: walls[0] + 0.4 + ((i * 0.618) % 1) * (walls[1] - walls[0] - 0.8), z: 1.3 + ((i * 0.37) % 1) * 1.6, r: 0.03 + ((i * 0.77) % 1) * 0.055, from: (i * 0.29) % 1, pace: 0.05 + ((i * 0.53) % 1) * 0.05 })), [walls]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    bubbles.forEach((b, i) => {
      const up = (b.from + t * b.pace) % 1;
      m4.makeScale(b.r, b.r, b.r).setPosition(b.x + Math.sin(t * 0.8 + i) * 0.12, up * (view.y + view.height * 0.6), b.z);
      ref.current.setMatrixAt(i, m4);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return done ? (
    <instancedMesh ref={ref} args={[undefined, undefined, bubbles.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 12, 9]} />
      <meshStandardMaterial color="#f4fdff" transparent opacity={0.55} roughness={0.15} />
    </instancedMesh>
  ) : null;
};

export const laundromat: StopSet = { furnish, things, Extra };

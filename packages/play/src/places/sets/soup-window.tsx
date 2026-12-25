import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import { alongAt, type Course } from '../board';
import { between, planOf, type RoomPlan } from '../plan';
import type { PropKit } from '../../scene/props';
import { RoomKit } from './craft';
import { dice, measure, model, shell, type Show, type StopSet } from './kit';

const [RUST, CREAM, HONEY, WOOD, WOOD_DARK, STEEL, INK, SCALLION] = ['#c25a2a', '#f6efe0', '#f0a63a', '#c08a50', '#6a3f24', '#aeb6bf', '#2b2836', '#5f9a4a'] as const;

/** Something round, turned from its outline, bottom to top. */
const turned = (outline: [r: number, y: number][], seg = 16) => new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function pot(k: PropKit, [x, y, z]: [number, number, number], s: number, color: string, { lid = true, soup = HONEY }: { lid?: boolean; soup?: string } = {}) {
  k.add(turned([[0, 0], [0.24 * s, 0], [0.29 * s, 0.04 * s], [0.31 * s, 0.3 * s], [0.335 * s, 0.32 * s], [0.335 * s, 0.345 * s], [0.29 * s, 0.345 * s], [0.28 * s, 0.3 * s]], 18), color, [x, y, z]);
  for (const t of [-1, 1]) k.add(new THREE.TorusGeometry(0.055 * s, 0.018 * s, 5, 10).rotateX(Math.PI / 2), INK, [x + t * 0.345 * s, y + 0.24 * s, z]);
  if (lid) {
    k.add(turned([[0.335 * s, 0], [0.32 * s, 0.03 * s], [0.18 * s, 0.085 * s], [0, 0.1 * s]], 18), color, [x, y + 0.345 * s, z]);
    k.cyl(0.045 * s, 0.03 * s, 0.05 * s, INK, [x, y + 0.44 * s, z], undefined, 10);
  } else k.add(new THREE.CylinderGeometry(0.285 * s, 0.285 * s, 0.01, 18), soup, [x, y + 0.31 * s, z]);
}
function bowl(k: PropKit, [x, y, z]: [number, number, number], s: number, color: string) {
  k.add(turned([[0, 0], [0.07 * s, 0], [0.075 * s, 0.02 * s], [0.13 * s, 0.06 * s], [0.155 * s, 0.115 * s], [0.14 * s, 0.115 * s], [0.11 * s, 0.06 * s], [0, 0.04 * s]], 14), color, [x, y, z]);
  k.add(new THREE.CylinderGeometry(0.158 * s, 0.152 * s, 0.016 * s, 14, 1, true), CREAM, [x, y + 0.1 * s, z]);
}
function onion(k: PropKit, [x, y, z]: [number, number, number], s: number, color = '#d99a4a') {
  k.add(turned([[0, 0], [0.05 * s, 0.01 * s], [0.085 * s, 0.06 * s], [0.075 * s, 0.11 * s], [0.03 * s, 0.145 * s], [0.012 * s, 0.19 * s], [0, 0.19 * s]], 10), color, [x, y, z]);
}
const scallion = (k: PropKit, [x, y, z]: [number, number, number], turn: number) => {
  k.at(x, y, z, turn);
  k.cyl(0.013, 0.018, 0.13, CREAM, [0, 0.018, 0], [0, 0, -Math.PI / 2], 7);
  for (const s of [-1, 0, 1]) k.cyl(0.006, 0.014, 0.24, SCALLION, [0.12, 0.018 + s * 0.004, s * 0.012], [0, s * 0.1, -Math.PI / 2 + s * 0.05], 6);
  k.at(0, 0, 0);
};

const plan = planOf(
  { pegs: [[-0.7, 2.36], [0.06, 2.36], [0.82, 2.03]], cell: [0.76, 0.86], size: 1.05, out: 0.6, counter: { x: 0, width: 3.5 }, keeper: [-0.62, 0.36], you: [0.74, 1.62], walls: [-1.75, 1.75], view: between(-1.25, 1.25, 0.12, 3.14), eye: [0.04, 0.05] },
  { pegs: [[0.3, 1.5], [1.3, 1.5], [2.3, 1.12]], cell: [1, 0.98], size: 1.22, out: 0.32, counter: { x: 0, width: 7 }, keeper: [-1.15, 0.36], you: [-2.35, 1.62], view: between(-2.95, 2.95, 0.1, 2.75), eye: [0.05, 0.06] },
);

/** A long bar from wall to wall with the kitchen behind it: dark tiles, a copper hood, fire under the pots, stools. You stay on your side. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, left, right, low, room, tall, top } = m;
  const pick = dice(61);
  shell(calm, m, { wall: '#1f4a4c', side: '#24585a', ceiling: '#2a1a16', grout: '#3a2620', tile: (i, j) => ['#7a4030', '#8a4a36', '#6e382a'][(i * 7 + j * 3) % 3]!, tiles: 0.4, lamps: null });
  // Glazed tiles, small and upright; the light catches some of them.
  const [tw, th] = [0.2, 0.32];
  for (let r = 0; r < (top - 0.7) / th; r++)
    for (let i = 0; i < room / tw; i++) calm.box(tw - 0.014, th - 0.014, 0.03, pick(8) ? ['#2f6f6c', '#357a75', '#2a6462', '#3d857e'][pick(4)]! : '#58a398', [west + (i + 0.5) * tw, 0.7 + r * th, -0.065]);

  const base = plan.pegs[0]![1] - 0.27 * (plan.size ?? 1);
  const [hx, hw] = [(left + right) / 2, right - left];
  if (tall) {
    // The hood: copper, riveted, and wide enough to stand things on.
    const [y0, y1] = [base - 0.5, base - 0.05];
    const front = new THREE.Shape([[-hw / 2 - 0.05, 0], [hw / 2 + 0.05, 0], [hw / 2 - 0.12, y1 - y0], [-hw / 2 + 0.12, y1 - y0]].map(([x, y]) => new THREE.Vector2(x!, y!)));
    calm.add(new THREE.ExtrudeGeometry(front, { depth: 0.5, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), '#c9753a', [hx, y0, -0.02]);
    calm.box(hw + 0.16, 0.07, 0.62, '#e09a55', [hx, y0 - 0.05, 0.24]);
    calm.box(hw + 0.02, 0.06, 0.62, '#e09a55', [hx, y1 + 0.0, 0.3]);
    for (let i = 0; i < 15; i++) calm.add(new THREE.SphereGeometry(0.018, 6, 4), '#f0b878', [hx - hw / 2 + 0.06 + (i * (hw - 0.12)) / 14, y0 + 0.05, 0.505]);
    // Hammered: brighter patches where the light rolls over it.
    for (let i = 0; i < 26; i++) calm.add(new THREE.CircleGeometry(0.03 + (i % 3) * 0.012, 6), i % 2 ? '#d98a4c' : '#bd6a32', [hx + (((i * 0.618) % 1) - 0.5) * (hw - 0.5), y0 + 0.12 + ((i * 0.37) % 1) * 0.26, 0.503]);
    // Hung from it: ladles, a sieve, a cloth.
    for (let i = 0; i < 9; i++) {
      const at = hx - hw / 2 + 0.12 + i * ((hw - 0.24) / 8);
      const l = 0.15 + (i % 3) * 0.04;
      if (Math.abs(at - plan.keeper[0]) < 0.32) continue;
      if (i % 4 === 2) calm.box(0.18, 0.24, 0.02, CREAM, [at, y0 - 0.29, 0.5]).box(0.182, 0.03, 0.024, '#c8342a', [at, y0 - 0.25, 0.5]);
      else {
        calm.box(0.02, l, 0.016, i % 2 ? WOOD : STEEL, [at, y0 - 0.05 - l, 0.5]);
        calm.add(new THREE.SphereGeometry(0.055, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), STEEL, [at, y0 - 0.05 - l, 0.51]);
      }
    }
  } else {
    // The hood hangs over the stove; the range runs under all three.
    const y0 = m.high + 0.1;
    const front = new THREE.Shape([[-hw / 2 - 0.1, 0], [hw / 2 + 0.1, 0], [hw * 0.24, 0.62], [-hw * 0.24, 0.62]].map(([x, y]) => new THREE.Vector2(x!, y!)));
    calm.add(new THREE.ExtrudeGeometry(front, { depth: 0.6, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), '#c9753a', [hx, y0, -0.02]);
    calm.box(hw * 0.48, 1.2, 0.5, '#bd6a32', [hx, y0 + 0.6, 0.2]);
    calm.box(hw + 0.26, 0.08, 0.72, '#e09a55', [hx, y0 - 0.06, 0.28]);
    for (let i = 0; i < 19; i++) calm.add(new THREE.SphereGeometry(0.02, 6, 4), '#f0b878', [hx - hw / 2 + (i * hw) / 18, y0 + 0.07, 0.61]);
    calm.box(hw - 0.92, base - 0.08, 0.4, INK, [hx - 0.5, 0, 0.1]);
    for (let i = 0; i < 6; i++) calm.add(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10).rotateX(Math.PI / 2), RUST, [hx - hw * 0.42 + (i * hw) / 9.5, base - 0.2, 0.31]);
    // Left of it, where they work: shelves of bowls, a rail of pans, and the menu, one line painted out.
    const sx = (west + left) / 2;
    calm.box(1.5, 0.78, 0.04, WOOD_DARK, [sx - 0.1, 2.12, -0.04]);
    calm.box(1.38, 0.66, 0.02, '#26332e', [sx - 0.1, 2.18, -0.01]);
    for (let i = 0; i < 4; i++) {
      const l = [0.72, 0.84, 0.6, 0.78][i]!;
      calm.box(l, 0.05, 0.01, i === 2 ? '#4d6259' : CREAM, [sx - 0.72 + l / 2, 2.7 - i * 0.14, 0.005], [0, 0, 0.012 * (i - 1)]);
      if (i !== 2) calm.box(0.16, 0.05, 0.01, HONEY, [sx + 0.42, 2.7 - i * 0.14, 0.005]);
    }
    for (const y of [1.2, 1.66]) {
      calm.box(west - left > -2.4 ? 2 : 2.6, 0.05, 0.3, WOOD, [sx, y, 0.08]);
      for (let i = 0; i < 9; i++) {
        const at = sx - 1.1 + i * 0.27;
        if (i % 4 === 3) calm.cyl(0.08, 0.08, 0.2, ['#b5432c', '#e8c25a', '#7a9a4a'][pick(3)]!, [at, y + 0.05, 0.09], undefined, 12).cyl(0.085, 0.085, 0.04, WOOD_DARK, [at, y + 0.25, 0.09], undefined, 12);
        else for (let b = 0; b < 2 + (i % 3); b++) bowl(calm, [at, y + 0.05 + b * 0.05, 0.09], 0.76, [RUST, CREAM, '#e8b04a', '#3f8a7c'][(i + b) % 4]!);
      }
    }
  }
  // The stove behind the bar: steel, fire, and the pots that never come off.
  if (tall) {
    const sy = 1.0;
    calm.box(1.5, sy, 0.42, INK, [0.68, 0, 0.13]);
    calm.box(1.56, 0.06, 0.48, STEEL, [0.68, sy - 0.04, 0.14]);
    for (const [i, x] of [0.28, 0.98].entries()) {
      for (let f = 0; f < 9; f++) calm.add(new THREE.ConeGeometry(0.024, 0.09, 5), f % 2 ? '#ffb43a' : '#ff7a2a', [x - 0.18 + f * 0.045, sy + 0.05, 0.3], undefined, 1.25);
      pot(calm, [x, sy + 0.06, 0.14], 0.74, ['#e8b04a', RUST][i]!, { lid: i === 0 });
    }
  }
  void low;
  // The board they ride along: planks between two rails, on rollers, as far as the pot. It comes in from the left, out of the store room.
  {
    const s = plan.size!;
    const z = 0.11 + plan.out!;
    const [px, py] = plan.pegs[2]!;
    const [from, to] = [tall ? west : plan.pegs[0]![0] - 1.35, px - 0.34 * s];
    const n = Math.round((to - from) / 0.1);
    for (let i = 0; i < n; i++) solid.box((to - from) / n - 0.004, 0.05, 0.3, i % 2 ? '#e0b478' : '#cf9c5e', [from + ((i + 0.5) * (to - from)) / n, base - 0.05, z]);
    for (const d of [-1, 1]) solid.box(to - from + 0.04, 0.075, 0.03, WOOD_DARK, [(from + to) / 2, base - 0.062, z + d * 0.165]);
    for (let i = 0; i < 5; i++) solid.add(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 10).rotateX(Math.PI / 2), '#c9953a', [from + 0.16 + (i * (to - from - 0.24)) / 4, base - 0.095, z]);
    for (const x of [plan.pegs[0]![0], plan.pegs[1]![0]]) {
      // Where each knife comes down.
      solid.box(0.02, 0.012, 0.3, '#8a5a30', [x, base - 0.004, z]);
      solid.box(0.05, 0.05, z - 0.05, STEEL, [x, base - 0.16, z / 2]);
    }
    // A ring of fire for the pot.
    const foot = py - 0.27 * s;
    solid.cyl(0.27 * s, 0.27 * s, 0.03, INK, [px, foot - 0.09, z], undefined, 18);
    solid.box(0.06, 0.06, z, STEEL, [px, foot - 0.13, z / 2]);
    if (!tall) solid.box(0.12, foot - 0.12, 0.12, INK, [px, 0, z]);
    for (let f = 0; f < 11; f++) calm.add(new THREE.ConeGeometry(0.026, 0.085, 5), f % 2 ? '#ffb43a' : '#ff7a2a', [px + Math.sin((f / 11) * Math.PI * 2) * 0.17 * s, foot - 0.06, z + Math.cos((f / 11) * Math.PI * 2) * 0.17 * s], undefined, 1.25);
  }

  // Sides: noodles drying in curtains on the left, jars of pickles lit from behind on the right.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    calm.box(12, 0.95, 0.04, WOOD_DARK, [s * 6.4, 0, 0.02]);
    calm.box(12, 0.06, 0.09, '#c9753a', [s * 6.4, 0.95, 0.04]);
    for (let i = 0; i < 7; i++) {
      const at = s * (1.6 + i * 1.1);
      if (turn > 0) {
        for (const y of [2.75]) {
          calm.cyl(0.022, 0.022, 0.96, WOOD, [at - 0.48, y, 0.26], [0, 0, -Math.PI / 2], 8);
          for (let n = 0; n < 17; n++) calm.box(0.03, 1.0 + ((n * 5) % 4) * 0.05, 0.018, n % 3 ? '#f2dca6' : '#e6c884', [at - 0.44 + n * 0.055, y - 1.02 - ((n * 5) % 4) * 0.05, 0.26 + (n % 2) * 0.02]);
        }
      } else {
        calm.box(1, 1.5, 0.02, '#ffbe62', [at, 1.25, 0.02], undefined, 0.9);
        for (let r = 0; r < 3; r++) {
          calm.box(1.04, 0.05, 0.28, WOOD_DARK, [at, 1.25 + r * 0.5, 0.15]);
          for (let j = 0; j < 4; j++) {
            const c = ['#c8342a', '#7a9a4a', '#e8a63a', '#8a3f6a', '#d9d08a'][pick(5)]!;
            calm.cyl(0.09, 0.09, 0.28, c, [at - 0.36 + j * 0.24, 1.3 + r * 0.5, 0.15], undefined, 12);
            calm.cyl(0.075, 0.075, 0.05, '#e09a55', [at - 0.36 + j * 0.24, 1.58 + r * 0.5, 0.15], undefined, 12);
          }
        }
      }
    }
  }
  calm.at(0, 0, 0);

  // The bar: boards underneath, one thick plank on top, a brass rail for your feet.
  const { x, width: w } = plan.counter;
  const n = Math.round(w / 0.24);
  solid.box(w, 0.86, 0.4, WOOD_DARK, [x, 0, 0.88]);
  for (let i = 0; i < n; i++) solid.box(w / n - 0.016, 0.68, 0.035, ['#a8431c', '#98391a', '#b54e24'][(i * 5) % 3]!, [x - w / 2 + (w / n) * (i + 0.5), 0.14, 1.09]);
  solid.box(w, 0.075, 0.6, '#d9a05c', [x, 0.84, 0.92]);
  for (let i = 0; i < w / 0.5; i++) solid.box(0.28 + (i % 3) * 0.08, 0.005, 0.012, '#b87c40', [x - w / 2 + 0.3 + i * 0.5, 0.914, 0.8 + ((i * 7) % 5) * 0.08]);
  solid.add(new THREE.CylinderGeometry(0.022, 0.022, w, 8).rotateZ(Math.PI / 2), '#e6b64a', [x, 0.17, 1.22]);
  for (let i = 0; i <= w / 0.9; i++) solid.box(0.04, 0.05, 0.14, '#c9953a', [x - w / 2 + 0.2 + i * 0.9, 0.145, 1.16]);
  // In front of Inez: the board, an onion half done, scallions.
  const kx = plan.keeper[0];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) solid.box(0.098, 0.075, 0.098, (i + j) % 2 ? '#e8bd80' : '#c08a50', [kx - 0.25 + i * 0.1, 0.915, 0.82 + j * 0.1]);
  for (const i of [0, 1, 2]) scallion(solid, [kx - 0.2, 0.99, 0.82 + i * 0.05], 0.12 - i * 0.1);
  for (let i = 0; i < 9; i++) solid.add(new THREE.TorusGeometry(0.014, 0.006, 4, 7).rotateX(Math.PI / 2), i % 3 ? SCALLION : '#b8d49a', [kx + 0.05 + (i % 4) * 0.045, 0.997, 0.94 + (i % 3) * 0.04]);
  onion(solid, [kx + 0.24, 0.99, 0.86], 0.75);
  // Places laid along it: a bowl with something in it, a spoon, sauce, chopsticks in a jar.
  for (const [i, at] of (tall ? [0.12, 1.32] : [-0.2, 1.0, 2.3]).entries()) {
    bowl(solid, [at, 0.915, 1.0], 1.05, ['#c8342a', '#e8b04a', CREAM][i]!);
    solid.add(new THREE.CylinderGeometry(0.12, 0.12, 0.008, 14), HONEY, [at, 1.01, 1.0]);
    onion(solid, [at + 0.02, 0.985, 1.0], 0.3, CREAM);
    for (const d of [0, 1]) solid.box(0.3, 0.012, 0.012, '#8a4a34', [at + 0.03, 1.036 + d * 0.004, 0.985 + d * 0.035], [0, 0.35 + d * 0.06, 0.05]);
    solid.cyl(0.035, 0.045, 0.13, ['#c8342a', INK, '#c8342a'][i]!, [at + 0.27, 0.915, 0.86], undefined, 10);
    solid.cyl(0.012, 0.03, 0.05, CREAM, [at + 0.27, 1.045, 0.86], undefined, 8);
  }
  // On the floor: a mat at the way in, and what came from the market this morning.
  const [rx, rz] = plan.rug;
  calm.box(1.5, 0.03, 0.8, '#3f8a7c', [rx, 0, rz]);
  calm.box(1.3, 0.012, 0.6, '#e8c890', [rx, 0.028, rz]);
  calm.add(new THREE.CylinderGeometry(0.2, 0.2, 0.01, 20), '#c8342a', [rx, 0.042, rz]);
  for (const [i, [dx, dz, dy]] of ([[-1, -0.9, 0], [-1.06, -0.35, 0], [-1.02, -0.65, 0.3]] as const).entries()) {
    solid.at((tall ? 2.35 : 2.6) + dx, dy, rz + dz, [0.1, -0.12, 0.3][i]!);
    solid.box(0.56, 0.26, 0.42, WOOD, [0, 0, 0]);
    for (const y of [0.05, 0.16]) solid.box(0.58, 0.06, 0.44, '#d9a868', [0, y, 0]);
    for (let n = 0; n < 9; n++) onion(solid, [-0.18 + (n % 3) * 0.18, 0.22, -0.12 + Math.floor(n / 3) * 0.12], 1, ['#d99a4a', '#a8486a', '#7a9a4a'][i]!);
  }
  solid.at(0, 0, 0);
  // Stools, one of them mended.
  for (const [i, px] of (tall ? [-0.98, -0.24] : [-1.35, -0.35, 0.65, 1.65, 2.65]).entries()) {
    const pz = 1.6;
    solid.cyl(0.21, 0.19, 0.08, ['#c8342a', '#e8b04a', '#3f8a7c'][i % 3]!, [px, 0.58, pz], undefined, 16);
    solid.cyl(0.2, 0.2, 0.03, '#c9953a', [px, 0.56, pz], undefined, 16);
    solid.cyl(0.04, 0.05, 0.54, INK, [px, 0.03, pz], undefined, 10);
    solid.cyl(0.18, 0.2, 0.04, INK, [px, 0, pz], undefined, 16);
    solid.add(new THREE.TorusGeometry(0.13, 0.014, 5, 16).rotateX(Math.PI / 2), '#c9953a', [px, 0.22, pz]);
    if (i === 1) solid.box(0.16, 0.012, 0.06, CREAM, [px + 0.05, 0.655, pz + 0.05], [0, 0.5, 0]);
  }
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

/** A post with an arm, for a knife to hang from. */
const post = (k: PropKit) => {
  k.box(0.03, 0.62, 0.03, '#c9953a', [0, 0, -0.2]);
  k.box(0.03, 0.03, 0.24, '#c9953a', [0, 0.6, -0.1]);
};
/** A knife is held across the board, and turned a little so you can see it. */
const HELD = 0.95;
const things: StopSet['things'] = {
  cleaver: {
    body: post,
    part: {
      at: [0, 0.3, 0],
      swing: [0, -0.27, 0],
      draw(k) {
        k.at(0, 0, 0, HELD);
        k.box(0.36, 0.22, 0.022, STEEL, [-0.04, 0, 0]);
        k.box(0.36, 0.035, 0.012, '#f1f4f7', [-0.04, -0.025, 0]);
        k.add(new THREE.TorusGeometry(0.022, 0.006, 5, 10), INK, [-0.18, 0.17, 0.014]);
        k.box(0.2, 0.06, 0.045, WOOD_DARK, [0.24, 0.13, 0]);
        for (const i of [0, 1]) k.add(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 6).rotateX(Math.PI / 2), '#c9953a', [0.2 + i * 0.08, 0.16, 0]);
        k.at(0, 0, 0);
      },
    },
  },
  knife: {
    body: post,
    part: {
      at: [0, 0.33, 0],
      swing: [0, -0.3, 0],
      draw(k) {
        k.at(0, 0, 0, HELD);
        const blade = new THREE.Shape([[0, 0], [0.26, 0], [0.3, 0.075], [0, 0.09]].map(([x, y]) => new THREE.Vector2(x! - 0.18, y!)));
        k.add(new THREE.ExtrudeGeometry(blade, { depth: 0.01, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), '#ffd54a');
        k.box(0.17, 0.05, 0.04, RUST, [0.21, 0.03, 0.005]);
        k.box(0.025, 0.055, 0.045, '#c9953a', [0.13, 0.028, 0.005]);
        k.at(0, 0, 0);
      },
    },
  },
  pot: {
    body: (k) => pot(k, [0, 0, 0], 0.88, '#c8342a', { lid: false }),
    part: {
      // Held open, and down with a bang.
      at: [0, 0.5, -0.06],
      swing: [0, -0.19, 0.06],
      turn: [-0.85, 0, 0],
      draw(k) {
        k.add(turned([[0.295, 0], [0.28, 0.028], [0.16, 0.075], [0, 0.09]], 18).rotateX(0.85), CREAM);
        k.add(new THREE.CylinderGeometry(0.03, 0.042, 0.05, 10).translate(0, 0.11, 0).rotateX(0.85), INK);
      },
    },
  },
};

/** What each is like from the front, 0, to the back, 1: how thick, and what colour. */
const VEG: Record<Course[number]['kind'], (p: number) => [r: number, color: string]> = {
  carrot: (p) => (p > 0.94 ? [0.03, '#5f9a4a'] : [0.045 + p * 0.05, Math.round(p * 12) % 3 ? '#f08a2c' : '#e67a1e']),
  leek: (p) => [0.062 + (p > 0.7 ? (p - 0.7) * 0.08 : 0), p < 0.35 ? '#f7f3df' : p < 0.6 ? '#cfe3a2' : p < 0.8 ? '#8dbb5c' : '#4f8f42'],
  cucumber: (p) => [0.085 * Math.sqrt(1 - (Math.abs(p - 0.5) * 1.75) ** 4), Math.round(p * 12) % 2 ? '#3f8a48' : '#4d9a52'],
  aubergine: (p) => (p > 0.9 ? [0.05, '#5f9a4a'] : [0.05 + 0.065 * Math.sin(Math.min(1, (1 - p) * 1.25) * Math.PI * 0.72), '#6a3a7e']),
};
const PIECES = 130;
/** What is on the board now: slices, held together until you cut between them, and a dash on every mark. White is for the big knife, yellow for the small one. */
function Board({ plan, show }: { plan: RoomPlan; show: NonNullable<Show['board']> }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const [m4, color] = useMemo(() => [new THREE.Matrix4(), new THREE.Color()], []);
  const s = plan.size!;
  const [x0, across] = [plan.pegs[0]![0], plan.pegs[1]![0] - plan.pegs[0]![0]];
  const base = plan.pegs[0]![1] - 0.27 * s;
  const z = 0.11 + plan.out!;
  useFrame(() => {
    let n = 0;
    const b = show.current;
    const put = (x: number, y: number, w: number, r: number, c: string) => {
      if (n >= PIECES) return;
      m4.makeScale(w, r, r).setPosition(x, y, z);
      mesh.current.setMatrixAt(n, m4);
      mesh.current.setColorAt(n++, color.set(c));
    };
    b?.course.forEach((v, i) => {
      const wide = across / b.across / 2;
      const marks = [...v.big.map((mark) => ({ mark, who: 0 })), ...v.small.map((mark) => ({ mark, who: 1 }))];
      const cuts = marks.filter(({ mark, who }) => b.cut(i, mark, who));
      /** Every cut behind it lets it go on a little. */
      const loose = (mark: number) => cuts.filter((c) => c.mark > mark).length * 0.022;
      const spot = (mark: number): [number, number] | null => {
        const at = alongAt(v, mark, b.t, b.across);
        if (at < -1.35 * (6 / 8)) return null;
        const over = Math.max(0, at - 1.93) * b.across;
        const drop = over * over * 0.05;
        return drop > 0.24 ? null : [x0 + Math.min(at, 1.97) * across + loose(mark), base - drop];
      };
      for (let k = 0; k < v.long * 2; k++) {
        const mark = (k + 0.5) / 2;
        const at = spot(mark);
        if (!at) continue;
        const [r, c] = VEG[v.kind]((mark) / v.long);
        put(at[0], at[1] + r * s, wide * 0.98, r * s, c);
      }
      for (const { mark, who } of marks) {
        const at = cuts.some((c) => c.mark === mark && c.who === who) ? null : spot(mark);
        if (!at) continue;
        const r = VEG[v.kind](mark / v.long)[0] * s;
        put(at[0], at[1] + r, who ? 0.014 : 0.024, r + 0.012, who ? '#ffd54a' : '#ffffff');
      }
    });
    mesh.current.count = n;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  const drum = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2), []);
  useEffect(() => () => drum.dispose(), [drum]);
  return (
    <instancedMesh ref={mesh} args={[drum, undefined, PIECES]} frustumCulled={false} castShadow>
      <meshStandardMaterial roughness={0.7} flatShading />
    </instancedMesh>
  );
}

/** Steam off the open pot, lanterns that sway; and once you have been, Tuesday's pot: the big one, back on. */
const Extra: StopSet['Extra'] = ({ plan, done, show }) => {
  const m = useMemo(() => measure(plan), [plan]);
  const made = useMemo(
    () => ({
      lantern: model((k) => {
        k.box(0.012, 0.3, 0.012, INK, [0, -0.02, 0]);
        k.cyl(0.07, 0.07, 0.03, WOOD_DARK, [0, -0.05, 0], undefined, 12);
        for (let i = 0; i < 4; i++) k.add(new THREE.CylinderGeometry([0.12, 0.165, 0.165, 0.12][i], [0.165, 0.18, 0.165, 0.09][i], 0.075, 12, 1, true), ['#ffb04a', '#ff9f38', '#ffab44', '#ff9a34'][i]!, [0, -0.088 - i * 0.075, 0], undefined, 1.15);
        k.cyl(0.06, 0.06, 0.03, WOOD_DARK, [0, -0.385, 0], undefined, 12);
        for (const s of [-1, 0, 1]) k.box(0.014, 0.12, 0.014, '#c8342a', [s * 0.022, -0.5, 0]);
      }),
      // Cloths over the way in: a bowl, a moon, a flame, painted by whoever was around.
      cloth: [0, 1, 2].map((n) =>
        model((k) => {
          k.box(0.5, 0.46, 0.016, ['#b8322a', '#a82c26', '#c23a2c'][n]!, [0, -0.46, 0]);
          k.box(0.5, 0.03, 0.02, CREAM, [0, -0.44, 0]);
          if (n === 0) {
            k.add(new THREE.CircleGeometry(0.12, 14, Math.PI, Math.PI), CREAM, [0, -0.2, 0.014]);
            for (const s of [-1, 0, 1]) k.box(0.014, 0.09, 0.006, CREAM, [s * 0.05, -0.17, 0.012], [0, 0, s * 0.15]);
          } else if (n === 1) k.add(new THREE.CircleGeometry(0.105, 18), '#ffd27a', [0, -0.23, 0.014]);
          else k.add(new THREE.ConeGeometry(0.085, 0.22, 5).scale(1, 1, 0.1), '#ffb43a', [0, -0.23, 0.014]);
        }),
      ),
      tuesday: model((k) => {
        pot(k, [0, 0, 0], 1.04, '#e0a92e', { lid: false, soup: '#d8662a' });
        for (let i = 0; i < 7; i++) k.add(new THREE.TorusGeometry(0.022, 0.009, 4, 7).rotateX(Math.PI / 2), i % 2 ? SCALLION : CREAM, [Math.cos(i * 2.4) * 0.16, 0.33, Math.sin(i * 2.4) * 0.16]);
        // Stars painted round it, by hand.
        for (const a of [-0.6, 0, 0.6]) k.add(new THREE.CircleGeometry(0.045, 5).translate(0, 0, 0.318), '#c8342a', [0, 0.17, 0], [0, a, 0]);
        k.box(0.022, 0.42, 0.022, WOOD, [0.12, 0.26, 0.06], [0, 0, -0.35]);
      }),
    }),
    [],
  );
  useEffect(() => () => Object.values(made).flat().forEach((g) => (g.lit.dispose(), g.glow?.dispose())), [made]);
  const steam = useRef<THREE.InstancedMesh>(null!);
  const hung = useRef<(THREE.Group | null)[]>([]);
  const cloths = useRef<(THREE.Group | null)[]>([]);
  const flags = useMemo(() => Array.from({ length: m.tall ? 6 : 13 }, (_, i, n = m.tall ? 6 : 13) => (i - (n - 1) / 2) * 0.53), [m]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const [sx, sy] = m.tall ? [0.98, 1.34] : [plan.pegs[2]![0], plan.pegs[2]![1] + 0.1];
  const [tx, tz] = m.tall ? [-0.16, 0.9] : [-0.55, 0.9];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!reducedMotion()) cloths.current.forEach((g, i) => g && (g.rotation.x = Math.sin(t * 1.2 + i * 0.7) * 0.06 + 0.03));
    if (!reducedMotion()) hung.current.forEach((g, i) => g && (g.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.06));
    for (let i = 0; i < 16; i++) {
      const big = i > 7;
      const up = (t * 0.22 + i / 8 + (i % 3) * 0.04) % 1;
      const s = big && !done ? 0 : Math.sin(up * Math.PI) * (0.045 + up * 0.075);
      m4.makeScale(s, s * 1.25, s).setPosition((big ? tx : sx) + Math.sin(t * 0.9 + i * 2.1) * 0.06 + ((i % 3) - 1) * 0.05, (big ? (m.tall ? 1.2 : 1.25) : sy) + up * 0.75, big ? tz : 0.16);
      steam.current.setMatrixAt(i, m4);
    }
    steam.current.instanceMatrix.needsUpdate = true;
  });
  const paint = (g: ReturnType<typeof model>) => (
    <>
      <mesh geometry={g.lit} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.6} />
      </mesh>
      {g.glow && (
        <mesh geometry={g.glow}>
          <meshBasicMaterial vertexColors />
        </mesh>
      )}
    </>
  );
  const lanterns = m.tall ? [-1.34, 1.34] : [-2.95, -0.35];
  return (
    <>
      {show?.board && <Board plan={plan} show={show.board} />}
      {lanterns.map((x, i) => (
        <group key={x} ref={(g) => void (hung.current[i] = g)} position={[x, m.tall ? m.high + 0.12 : m.high + 0.72, 0.8]}>
          {paint(made.lantern)}
        </group>
      ))}
      {flags.map((x, i) => (
        <group key={x} ref={(g) => void (cloths.current[i] = g)} position={[x, m.top - 0.06 - (m.tall ? 0.56 : 0.3), 1]}>
          {paint(made.cloth[i % 3]!)}
        </group>
      ))}
      {done && (
        <group position={[tx, m.tall ? 0.9 : 0.9, tz]} scale={m.tall ? 0.6 : 0.8}>
          {paint(made.tuesday)}
        </group>
      )}
      <instancedMesh ref={steam} args={[undefined, undefined, 16]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#fff6e6" transparent opacity={0.32} depthWrite={false} />
      </instancedMesh>
    </>
  );
};

export const soupWindow: StopSet = { furnish, things, Extra, plan, light: 'ember' };

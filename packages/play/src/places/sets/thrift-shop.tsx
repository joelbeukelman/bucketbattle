import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { between, planOf } from '../plan';
import { RoomKit } from './craft';
import { cut, dice, disc, made, measure, model, rod, shell, sides, type StopSet } from './kit';

const [CREAM, WOOD, WOOD_DARK, BRASS, CHROME, INK, PLUM, TEAL, RED] = ['#f6efe0', '#c08a56', '#7a4f34', '#e6b64a', '#c3c9ce', '#2b2836', '#7a2f4c', '#2f7f7a', '#c8323a'] as const;
/** In the order she keeps them. */
const RAINBOW = ['#b32a3a', '#d8433a', '#e8623a', '#f08a3a', '#f4ac40', '#f6cb52', '#e4d35a', '#b4c653', '#7fb052', '#4a9a5a', '#2f8f7c', '#2f8fa8', '#3a78b8', '#4560a8', '#5a4a9a', '#7a4696', '#9a4a8a', '#c0588a', '#e07a98'];

const plan = planOf(
  { pegs: [[-0.84, 2.42], [0, 2.56], [0.84, 2.42]], cell: [0.84, 0.94], size: 1.2, out: 0.22, counter: { x: -0.7, width: 1 }, keeper: [-0.7, 0.92], you: [0.7, 1.2], walls: [-1.9, 1.9], view: between(-1.3, 1.3, 0, 3.52), eye: [0.02, 0.03] },
  { pegs: [[0.42, 1.98], [1.4, 2.1], [2.38, 1.98]], cell: [0.98, 1.06], size: 1.38, out: 0.22, counter: { x: 1.4, width: 2.9 }, keeper: [-1.05, 0.92], you: [-2.35, 1.2], view: between(-2.95, 3, 0, 2.95), eye: [0.04, 0.03] },
);

/** What is on a hanger, seen from the end of the rail: a shoulder, a sleeve, a hem. */
function worn(k: PropKit, x: number, y: number, z: number, color: string, long: number, wide: number, seed: number) {
  const lean = (((seed * 37) % 7) - 3) * 0.012;
  k.box(0.092, long, wide, color, [x, y - long - 0.1, z], [0, lean * 2, lean]);
  k.box(0.075, 0.1, wide * 0.62, color, [x, y - 0.12, z], [0, 0, lean]);
  k.box(0.104, long * (seed % 3 ? 0.62 : 0.4), 0.12, color, [x + 0.006, y - 0.13 - long * (seed % 3 ? 0.62 : 0.4), z + wide * 0.44], [0.06, 0, lean]);
  k.add(new THREE.TorusGeometry(0.03, 0.007, 4, 8, Math.PI * 1.4).rotateY(Math.PI / 2), CHROME, [x, y + 0.012, z]);
  // Patterns: cuffs, a band, buttons down the front.
  if (seed % 4 === 0) k.box(0.112, 0.045, 0.13, CREAM, [x + 0.006, y - 0.13 - long * (seed % 3 ? 0.62 : 0.4), z + wide * 0.44 + 0.002]);
  else if (seed % 4 === 1) for (const n of [0.3, 0.5]) k.box(0.1, 0.05, wide + 0.01, CREAM, [x, y - 0.1 - long * n, z], [0, lean * 2, lean]);
  if (seed % 5 === 0) k.box(0.05, 0.08, 0.006, CREAM, [x, y - 0.36, z + wide * 0.56]);
}
/** A rail of them, in order. */
function rail(k: PropKit, from: number, to: number, y: number, z: number, first: number, long: number) {
  const n = Math.floor((to - from) / 0.115);
  for (let i = 0; i < n; i++) worn(k, from + (i + 0.5) * ((to - from) / n), y, z, RAINBOW[Math.floor(first + (i / n) * 19) % 19]!, long * (0.78 + ((i * 7) % 5) * 0.055), 0.42, i * 3 + Math.round(first));
  k.add(new THREE.CylinderGeometry(0.018, 0.018, to - from + 0.12, 8).rotateZ(Math.PI / 2), BRASS, [(from + to) / 2, y, z]);
}

/** Everything anybody ever wore, by colour: the clothes are the wall. The three best hang in the window light. */
const furnish: StopSet['furnish'] = (plan) => {
  const [solid, calm] = [new RoomKit(), new RoomKit()];
  const m = measure(plan);
  const { west, east, room, middle, top, left, right, high, tall } = m;
  const pick = dice(53);
  shell(calm, m, { wall: '#f7e9cb', side: '#f2dcb4', ceiling: '#fbf4e4', trim: WOOD, grout: '#a87a50', tile: (i, j) => ['#dcae7c', '#d4a270', '#e2b888', '#d8a878'][(i * 3 + j * 5 + pick(2)) % 4]!, tiles: 0.2, laid: 'boards', lamps: null });
  for (let i = 0; i < room / 0.3; i++) calm.box(0.012, top - 0.3, 0.006, '#e4d2ac', [west + i * 0.3, 0.18, -0.062]);

  if (tall) rail(calm, west + 0.08, east - 0.08, 1.72, 0.3, 0, 1.32);
  else {
    rail(calm, west + 0.1, left - 0.12, 1.42, 0.3, 0, 1.12);
    rail(calm, west + 0.1, left - 0.12, 2.86, 0.3, 9, 1.08);
    for (const x of [west + 0.06, left - 0.06]) calm.box(0.07, 2.95, 0.5, WOOD, [x, 0, 0.24]);
    calm.box(left - west, 0.07, 0.54, WOOD, [(west + left) / 2, 2.92, 0.24]);
  }
  // A branch, painted white, for the ones she is proud of; a wreath of light behind each.
  const [a, b] = [left - 0.05, right + 0.05];
  const y = high - (tall ? 0.03 : 0.02);
  solid.add(rod([[a, y - 0.05, 0.3], [a + (b - a) * 0.3, y + 0.05, 0.33], [middle + (tall ? 0 : plan.pegs[1]![0]), y + 0.09, 0.3], [a + (b - a) * 0.72, y + 0.02, 0.32], [b, y + 0.02, 0.3]], 0.032, 0.5), WOOD_DARK);
  for (const [x, dy, turn] of [[a + 0.24, 0.02, 0.7], [b - 0.3, 0.02, -0.6], [a + (b - a) * 0.42, 0.06, 0.5]] as const) solid.cyl(0.01, 0.02, 0.22, WOOD_DARK, [x, y + dy, 0.31], [0, 0, turn], 6);
  for (const [i, [px, py]] of plan.pegs.entries()) {
    disc(calm, plan.cell[0] * 0.47, 0.02, ['#f3c4a0', '#a8d4c8', '#f4d888'][i]!, [px, py - 0.02, -0.05], 30);
    disc(calm, plan.cell[0] * 0.43, 0.012, '#fff8e6', [px, py - 0.02, -0.03], 30);
  }
  for (const [x, s] of [[a + 0.3, 0.2], [b - 0.34, 0.2]] as const) calm.box(0.006, s + 0.4, 0.006, INK, [x, y, 0.32]);

  // Hats, cases and one birdcage nobody will explain, up on the shelf.
  const shelf = high + (tall ? 0.16 : 0.12);
  if (tall || shelf < 2.7) {
    const [s0, s1] = tall ? [west + 0.1, east - 0.1] : [left - 0.02, right + 0.14];
    calm.box(s1 - s0, 0.05, 0.4, WOOD, [(s0 + s1) / 2, shelf, 0.16]);
    for (let i = 0; i < (s1 - s0) / 0.46; i++) {
      const x = s0 + 0.24 + i * 0.46;
      const c = RAINBOW[pick(19)]!;
      if (i % 3 === 1) {
        calm.cyl(0.19, 0.19, 0.022, c, [x, shelf + 0.05, 0.18], undefined, 18);
        calm.cyl(0.1, 0.12, 0.14, c, [x, shelf + 0.06, 0.18], undefined, 14);
        calm.cyl(0.123, 0.123, 0.035, CREAM, [x, shelf + 0.07, 0.18], undefined, 14);
      } else for (let n = 0; n < 1 + (i % 2); n++) {
        calm.box(0.4 - n * 0.06, 0.17, 0.26, n ? RAINBOW[pick(19)]! : c, [x, shelf + 0.05 + n * 0.175, 0.16]);
        for (const e of [-1, 1]) calm.box(0.03, 0.172, 0.266, WOOD_DARK, [x + e * 0.12, shelf + 0.05 + n * 0.175, 0.162]);
        calm.box(0.1, 0.025, 0.03, BRASS, [x, shelf + 0.16 + n * 0.175, 0.3]);
      }
    }
  }
  if (!tall) {
    // Under them, a chest with everything small in it, drawers left open.
    const { x, width } = plan.counter;
    calm.box(width, 1.12, 0.46, TEAL, [x, 0.08, 0.2]);
    calm.box(width + 0.1, 0.06, 0.54, WOOD, [x, 1.2, 0.2]);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) {
      const [dx, open] = [x - width / 2 + (c + 0.5) * (width / 4), (c * 2 + r) % 5 === 1 ? 0.16 : 0];
      calm.box(width / 4 - 0.07, 0.3, 0.04 + open, '#3f9a90', [dx, 0.14 + r * 0.35, 0.44 + open / 2]);
      for (const e of [-1, 1]) calm.add(new THREE.SphereGeometry(0.026, 8, 6), BRASS, [dx + e * 0.14, 0.3 + r * 0.35, 0.48 + open]);
      if (open) for (let n = 0; n < 4; n++) calm.blob(0.075, RAINBOW[pick(19)]!, [dx - 0.2 + n * 0.13, 0.45 + r * 0.35, 0.5]);
    }
    for (let i = 0; i < 4; i++) {
      const jx = x - width / 2 + 0.3 + i * 0.22;
      calm.cyl(0.07, 0.07, 0.17, '#d6ecec', [jx, 1.26, 0.28], undefined, 12);
      calm.cyl(0.072, 0.072, 0.1, RAINBOW[i * 5]!, [jx, 1.262, 0.28], undefined, 12);
      calm.cyl(0.074, 0.074, 0.03, BRASS, [jx, 1.43, 0.28], undefined, 12);
    }
  }
  // Sides: a mirror and a curtain to change behind on the left; shoes and more rails on the right.
  sides(calm, m, (at, isLeft) => {
    if (isLeft) {
      for (let i = 0; i < 4; i++) {
        const x = at(1.5 + i * 2.4);
        calm.box(0.9, 2.1, 0.05, BRASS, [x, 0.12, 0.04]);
        calm.box(0.78, 1.98, 0.02, '#d9ecec', [x, 0.18, 0.07]);
        for (const [dx, h] of [[-0.12, 1.5], [0.1, 1.1]] as const) calm.box(0.045, h, 0.006, '#f4ffff', [x + dx, 0.34, 0.083], [0, 0, -0.22]);
        const cx = at(2.72 + i * 2.4);
        calm.add(new THREE.CylinderGeometry(0.022, 0.022, 1.3, 8).rotateZ(Math.PI / 2), BRASS, [cx, 2.3, 0.32]);
        for (let n = 0; n < 9; n++) calm.cyl(0.075, 0.09, 2.1, i % 2 ? TEAL : PLUM, [cx - 0.56 + n * 0.14, 0.16, 0.3 + (n % 2) * 0.06], undefined, 9);
      }
    } else {
      rail(calm, Math.min(at(0.7), at(8.6)), Math.max(at(0.7), at(8.6)), 2.55, 0.32, 4, 1.05);
      for (const h of [0.22, 0.66, 1.1]) calm.box(8, 0.045, 0.36, WOOD, [at(4.6), h, 0.18]);
      for (let i = 0; i < 26; i++) for (const [r, h] of [0.265, 0.705].entries()) {
        const [x, c] = [at(0.75 + i * 0.3), RAINBOW[(i * 5 + r * 3) % 19]!];
        calm.box(0.1, 0.08, 0.28, c, [x, h, 0.2]);
        calm.box(0.1, r ? 0.24 : 0.13, 0.12, c, [x, h, 0.13]);
        calm.box(0.11, 0.02, 0.3, CREAM, [x, h - 0.004, 0.2]);
      }
    }
  });
  // A skylight, and the sun it lets in.
  for (const x of tall ? [0] : [-1.6, 1.4]) {
    calm.box(1.7, 0.03, 2.4, '#e8f8ff', [x, top - 0.05, 2.4], undefined, 1.35);
    for (const s of [-1, 0, 1]) calm.box(0.06, 0.05, 2.4, WOOD, [x + s * 0.84, top - 0.08, 2.4]);
  }

  // Her till is a card table under a cloth; a tin for money, a jar of buttons, a roll of tickets.
  const [x, width, z] = tall ? [plan.counter.x, plan.counter.width, 1.42] : [-0.72, 0.95, 1.5];
  solid.cyl(0.46, 0.5, 0.05, '#e07a98', [x, 0.74, z], undefined, 22);
  for (let i = 0; i < 18; i++) {
    const n = (i / 18) * Math.PI * 2;
    solid.box(0.17, 0.3 + (i % 2) * 0.05, 0.018, i % 2 ? '#e88aa6' : '#d86a8a', [x + Math.sin(n) * 0.49, 0.44 - (i % 2) * 0.05, z + Math.cos(n) * 0.49], [0, n, 0]);
  }
  solid.cyl(0.07, 0.1, 0.44, WOOD_DARK, [x, 0.02, z], undefined, 10);
  solid.box(0.24, 0.12, 0.17, TEAL, [x - width * 0.2, 0.79, z + 0.04], [0, 0.2, 0]);
  solid.box(0.1, 0.014, 0.02, BRASS, [x - width * 0.2, 0.915, z + 0.04], [0, 0.2, 0]);
  solid.cyl(0.075, 0.075, 0.2, '#e4f2f0', [x + width * 0.18, 0.79, z - 0.04], undefined, 14);
  for (let i = 0; i < 12; i++) solid.cyl(0.026, 0.026, 0.014, RAINBOW[(i * 7) % 19]!, [x + width * 0.18 + Math.cos(i * 2.2) * 0.045, 0.99 + (i % 3) * 0.012, z - 0.04 + Math.sin(i * 2.2) * 0.045], [0.3, i, 0.2], 9);
  // What fell off; and a rug that was once four rugs.
  const [rx, rz] = plan.rug;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const c = RAINBOW[(i * 7 + j * 4) % 19]!;
    calm.box(0.6, 0.02, 0.6, c, [rx - 0.93 + i * 0.62, 0.002, rz - 0.7 + j * 0.62]);
    if ((i + j) % 2) calm.add(new THREE.CylinderGeometry(0.17, 0.17, 0.01, 16), CREAM, [rx - 0.93 + i * 0.62, 0.026, rz - 0.7 + j * 0.62]);
    else calm.box(0.3, 0.01, 0.3, CREAM, [rx - 0.93 + i * 0.62, 0.022, rz - 0.7 + j * 0.62], [0, Math.PI / 4, 0]);
  }
  return made(solid, calm);
};

/** A front with shoulders, as it hangs. */
const front = (k: PropKit, color: string, s: -1 | 1, depth = 0.05) =>
  k.add(cut([[0.004, 0], [0.175, 0], [0.185, 0.3], [0.2, 0.36], [0.17, 0.455], [0.06, 0.485], [0.004, 0.4]].map(([x, y]): [number, number] => [x! * s, y!]), depth), color);
const sleeve = (k: PropKit, color: string, cuff: string, s: -1 | 1) => {
  k.add(cut([[0.165, 0.45], [0.2, 0.36], [0.255, 0.04], [0.345, 0.055], [0.29, 0.38], [0.24, 0.44]].map(([x, y]): [number, number] => [x! * s, y!]), 0.075), color, [0, 0, -0.01]);
  k.box(0.105, 0.045, 0.09, cuff, [s * 0.3, 0.025, 0.028], [0, 0, s * 0.17]);
};
/** The hook it hangs by. */
const hook = (k: PropKit) => k.add(rod([[0, 0.47, 0.02], [0, 0.53, 0.02], [0.04, 0.57, 0.02], [0.01, 0.61, 0.02], [-0.03, 0.59, 0.02]], 0.011, 0.5), CHROME);
const things: StopSet['things'] = {
  zip: {
    body(k) {
      hook(k);
      for (const s of [-1, 1] as const) {
        front(k, RED, s);
        sleeve(k, RED, INK, s);
        k.add(cut([[0.01, 0.4], [0.06, 0.49], [0.13, 0.44], [0.07, 0.35]].map(([x, y]): [number, number] => [x! * s, y!]), 0.03), '#8f2230', [0, 0, 0.045]);
        k.box(0.09, 0.016, 0.02, BRASS, [s * 0.105, 0.14, 0.045], [0, 0, s * -0.35]);
      }
      k.box(0.36, 0.05, 0.062, INK, [0, 0, 0.026]);
      k.box(0.032, 0.37, 0.012, INK, [0, 0.03, 0.05]);
      for (let i = 0; i < 12; i++) k.box(0.024, 0.012, 0.01, BRASS, [0, 0.045 + i * 0.029, 0.058]);
    },
    part: { at: [0, 0.36, 0.07], swing: [0, -0.3, 0], draw: (k) => (k.box(0.05, 0.045, 0.024, '#c9953a', [0, 0, 0]), k.box(0.03, 0.085, 0.014, BRASS, [0, -0.085, 0.006]), disc(k, 0.024, 0.012, BRASS, [0, -0.09, 0], 10)) },
  },
  stud: {
    body(k) {
      hook(k);
      front(k, '#4f86c0', -1);
      sleeve(k, '#4f86c0', '#cfe0ee', -1);
      sleeve(k, '#4f86c0', '#cfe0ee', 1);
      k.add(cut([[0.0, 0.01], [0.17, 0.01], [0.18, 0.3], [0.16, 0.44], [0.0, 0.42]], 0.02), '#f0dfc0');
      k.box(0.12, 0.085, 0.016, '#6a9fd4', [-0.1, 0.26, 0.05]);
      for (const y of [0.05, 0.14, 0.23, 0.32]) disc(k, 0.012, 0.012, '#8e9aa6', [-0.02, y, 0.05], 8);
      k.add(cut([[-0.01, 0.4], [-0.06, 0.49], [-0.14, 0.44], [-0.07, 0.35]], 0.03), '#3d6fa8', [0, 0, 0.045]);
    },
    part: {
      at: [0.17, 0, 0.03],
      turn: [0, 0.95, 0],
      draw(k) {
        k.at(-0.17, 0, 0, 0);
        front(k, '#4f86c0', 1);
        k.box(0.12, 0.085, 0.016, '#6a9fd4', [0.1, 0.26, 0.05]);
        for (const y of [0.05, 0.14, 0.23, 0.32]) disc(k, 0.02, 0.02, BRASS, [0.024, y, 0.05], 10);
        k.add(cut([[0.01, 0.4], [0.06, 0.49], [0.14, 0.44], [0.07, 0.35]], 0.03), '#3d6fa8', [0, 0, 0.045]);
        k.at(0, 0, 0, 0);
      },
    },
  },
  hanger: {
    body: (k) => k.box(0.02, 0.05, 0.02, BRASS, [0, 0.56, 0.0]),
    part: {
      at: [0, 0.58, 0.02],
      turn: [0, 0, 0.42],
      draw(k) {
        k.at(0, -0.58, 0, 0);
        hook(k);
        k.add(rod([[0, 0.47, 0], [0.15, 0.4, 0], [0.3, 0.3, 0], [0.27, 0.275, 0], [0, 0.275, 0], [-0.27, 0.275, 0], [-0.3, 0.3, 0], [-0.15, 0.4, 0]], 0.017, 0.2, true), WOOD_DARK);
        // A scarf somebody knitted.
        for (let i = 0; i < 7; i++) k.box(0.16, 0.055, 0.036, i % 2 ? '#f4ac40' : TEAL, [0.06, 0.24 - i * 0.054, 0.012]);
        for (let i = 0; i < 5; i++) k.box(0.14, 0.05, 0.03, i % 2 ? TEAL : '#f4ac40', [0.05, 0.23 - i * 0.05, -0.03]);
        for (let i = 0; i < 5; i++) k.box(0.014, 0.05, 0.014, CREAM, [0 + i * 0.03, -0.13, 0.012]);
        k.at(0, 0, 0, 0);
      },
    },
  },
};

/** In the corner, a dressmaker's dummy in a parade jacket. Once it has heard you, its sleeves keep time. */
const Extra: StopSet['Extra'] = ({ plan, step, done }) => {
  const parts = useMemo(() => ({
    body: model((k) => {
      k.cyl(0.025, 0.025, 0.72, WOOD_DARK, [0, 0.08, 0], undefined, 8);
      for (const i of [0, 1, 2]) k.box(0.04, 0.04, 0.3, WOOD_DARK, [Math.sin(i * 2.1) * 0.13, 0.02, Math.cos(i * 2.1) * 0.13], [0.3, i * 2.1, 0]);
      k.cyl(0.21, 0.15, 0.34, RED, [0, 0.98, 0], undefined, 14);
      k.cyl(0.15, 0.2, 0.26, RED, [0, 0.74, 0], undefined, 14);
      k.cyl(0.09, 0.2, 0.09, RED, [0, 1.32, 0], undefined, 14);
      k.cyl(0.06, 0.07, 0.1, CREAM, [0, 1.4, 0], undefined, 12);
      k.add(new THREE.SphereGeometry(0.06, 10, 6), WOOD, [0, 1.52, 0]);
      for (let i = 0; i < 5; i++) {
        k.box(0.25 - Math.abs(i - 3) * 0.02, 0.028, 0.02, BRASS, [0, 0.86 + i * 0.1, 0.19 + (i > 1 ? 0.005 : -0.015)]);
        for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.02, 8, 6), BRASS, [s * 0.12, 0.874 + i * 0.1, 0.19]);
      }
      for (const s of [-1, 1]) {
        k.box(0.17, 0.03, 0.17, BRASS, [s * 0.22, 1.31, 0], [0, 0, s * -0.25]);
        for (let i = 0; i < 4; i++) k.box(0.02, 0.07, 0.02, BRASS, [s * 0.3, 1.21, -0.06 + i * 0.04]);
      }
    }),
    arm: model((k) => {
      k.cyl(0.06, 0.052, 0.3, RED, [0, -0.3, 0], undefined, 10);
      k.cyl(0.05, 0.056, 0.26, RED, [0, -0.34, 0.02], [Math.PI / 2, 0, 0], 10);
      k.cyl(0.062, 0.062, 0.05, BRASS, [0, -0.34, 0.24], [Math.PI / 2, 0, 0], 10);
      k.cyl(0.012, 0.016, 0.36, '#e8c89a', [0, -0.33, 0.26], [Math.PI / 2 - 0.2, 0, 0], 7);
    }),
  }), []);
  useEffect(() => () => Object.values(parts).forEach((g) => g.lit.dispose()), [parts]);
  const arms = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime / step;
    arms.current.forEach((g, i) => {
      if (!g) return;
      const hit = Math.max(0, Math.cos(((t + i * 2) % 4) * Math.PI * 0.5)) ** 3;
      g.rotation.x = done && !reducedMotion() ? -0.35 + hit * 0.5 : 0.1;
    });
  });
  const cloth = <meshStandardMaterial vertexColors flatShading roughness={0.85} />;
  return (
    <group position={plan.tall ? [0.02, 0, 0.72] : [-1.72, 0, 0.78]} rotation-y={plan.tall ? 0 : 0.15}>
      <mesh geometry={parts.body.lit} castShadow receiveShadow>{cloth}</mesh>
      {[-1, 1].map((s, i) => (
        <group key={s} ref={(g) => void (arms.current[i] = g)} position={[s * 0.27, 1.28, 0]} rotation-y={s * -0.3}>
          <mesh geometry={parts.arm.lit} castShadow>{cloth}</mesh>
        </group>
      ))}
    </group>
  );
};

export const thriftShop: StopSet = { furnish, things, Extra, plan, light: 'noon' };

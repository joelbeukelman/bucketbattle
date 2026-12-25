import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { between, planOf, type RoomPlan } from '../plan';
import { RoomKit } from './craft';
import { cut, dice, made, measure, model, rod, sides, type StopSet } from './kit';

type V3 = [number, number, number];
const [IRON, BRICK, CLAY, CLAY_DARK, LEAF, LEAF_DARK, LEAF_PALE, SOIL, WOOD, ROPE, TIN, INK] = ['#f4f0e2', '#c07a5a', '#d98055', '#b5603c', '#5f9a48', '#3f7a40', '#94c05a', '#5a3d2c', '#b8895a', '#d9bf8a', '#5fa8a4', '#2b2836'] as const;
const BLOOMS = ['#f0607a', '#f6b93a', '#f6f0e0', '#e8804a', '#9a6ac0'];

const plan = planOf(
  { pegs: [[-0.8, 2.3], [0.02, 2.76], [0.84, 2.36]], cell: [0.8, 0.88], size: 1.2, out: 0.7, counter: { x: -0.66, width: 1.1 }, keeper: [-0.7, 0.9], you: [0.7, 1.35], walls: [-1.8, 1.8], view: between(-1.3, 1.3, 0, 3.72), eye: [0.03, 0.02] },
  { pegs: [[0.44, 1.72], [1.42, 2.06], [2.4, 1.72]], cell: [0.98, 1], size: 1.36, out: 0.7, counter: { x: 1.4, width: 3 }, keeper: [-1.2, 0.9], you: [-2.4, 1.35], walls: [-3.4, 3.4], view: between(-2.95, 3, 0, 2.95), eye: [-0.03, 0.02] },
);
/** The roof: where it leaves the walls and where it meets. */
const roof = ({ tall }: RoomPlan) => (tall ? { eave: 2.9, ridge: 4.3 } : { eave: 2.3, ridge: 3.9 });

/** One leaf, from its stalk outwards. */
const leaf = (k: PropKit, at: V3, long: number, wide: number, color: string, rot: V3) => k.add(cut([[0, 0], [wide * 0.4, long * 0.3], [wide * 0.44, long * 0.55], [0, long], [-wide * 0.44, long * 0.55], [-wide * 0.4, long * 0.3]], 0.01, 0), color, at, rot);
/** Something growing in a pot. */
function plant(k: PropKit, [x, y, z]: V3, s: number, kind: number, seed: number) {
  k.cyl(0.13 * s, 0.09 * s, 0.17 * s, seed % 3 ? CLAY : '#e8dcc4', [x, y, z], undefined, 12);
  k.cyl(0.145 * s, 0.145 * s, 0.045 * s, seed % 3 ? CLAY_DARK : '#d8c8a8', [x, y + 0.14 * s, z], undefined, 12);
  const up = y + 0.18 * s;
  if (kind === 0) for (let i = 0; i < 7; i++) leaf(k, [x, up, z], (0.3 + (i % 3) * 0.06) * s, 0.13 * s, [LEAF, LEAF_DARK, LEAF_PALE][i % 3]!, [0.35, 0, ((i - 3) * 0.34)]);
  else if (kind === 1) {
    for (let i = 0; i < 5; i++) k.blob(0.1 * s, i % 2 ? LEAF : LEAF_DARK, [x + Math.cos(i * 1.26) * 0.08 * s, up + 0.05 * s + (i % 2) * 0.06 * s, z + Math.sin(i * 1.26) * 0.06 * s]);
    for (let i = 0; i < 5; i++) k.blob(0.042 * s, BLOOMS[seed % 5]!, [x + Math.cos(i * 1.7) * 0.11 * s, up + 0.12 * s + (i % 3) * 0.05 * s, z + 0.07 * s + Math.sin(i * 1.7) * 0.05 * s]);
  } else if (kind === 2) {
    // A cactus, waving.
    k.cyl(0.055 * s, 0.065 * s, 0.32 * s, '#4f9a6a', [x, up - 0.02 * s, z], undefined, 9);
    k.add(new THREE.SphereGeometry(0.055 * s, 9, 6), '#4f9a6a', [x, up + 0.3 * s, z]);
    k.add(rod([[x, up + 0.1 * s, z], [x + 0.11 * s, up + 0.11 * s, z], [x + 0.12 * s, up + 0.22 * s, z]], 0.032 * s, 0.4, false, 8), '#4f9a6a');
    k.blob(0.034 * s, BLOOMS[seed % 5]!, [x, up + 0.37 * s, z]);
  } else {
    k.box(0.02 * s, 0.4 * s, 0.02 * s, LEAF_DARK, [x, up - 0.02 * s, z]);
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) leaf(k, [x, up + (0.04 + i * 0.09) * s, z], 0.17 * s, 0.1 * s, i % 2 ? LEAF : LEAF_PALE, [0.2, 0, e * 1.15]);
    for (const [dx, dy] of [[-0.06, 0.12], [0.07, 0.22], [-0.05, 0.3]] as const) k.add(new THREE.SphereGeometry(0.036 * s, 9, 7), seed % 2 ? '#d8433a' : '#f6b93a', [x + dx * s, up + dy * s, z + 0.05 * s]);
  }
}
/** A vine down from (x, y). */
function vine(k: PropKit, [x, y, z]: V3, long: number, seed: number) {
  const pts = Array.from({ length: 5 }, (_, i): V3 => [x + Math.sin(i * 1.3 + seed) * 0.05, y - (long * i) / 4, z]);
  k.add(rod(pts, 0.008, 0.5, false, 4), LEAF_DARK);
  for (let i = 1; i < long / 0.085; i++) leaf(k, [x + Math.sin((i * 0.085 * 5.2) / long + seed) * 0.05, y - i * 0.085, z + 0.01], 0.11, 0.09, [LEAF, LEAF_PALE, LEAF_DARK][(i + seed) % 3]!, [0.5, 0, (i % 2 ? 1 : -1) * (2 + (i % 3) * 0.2)]);
}

/** No walls at all: iron and glass, a garden outside it and a jungle in, with three baskets hung at three heights. */
const furnish: StopSet['furnish'] = (plan) => {
  const [solid, calm] = [new RoomKit(), new RoomKit()];
  const m = measure(plan);
  const { west, room, middle, tall, deep } = m;
  const pick = dice(83);
  const { eave, ridge } = roof(plan);
  // Outside: sky, far hills, rows of something, and the town beyond.
  calm.box(room + 8, ridge + 2, 0.02, '#bfe6f0', [middle, -0.5, -0.9], undefined, 1);
  calm.box(room + 8, 1.5, 0.02, '#dff2ea', [middle, 0.6, -0.88], undefined, 1);
  for (let i = 0; i < 9; i++) calm.box(0.5 + (i % 3) * 0.16, 0.5 + ((i * 7) % 5) * 0.2, 0.02, ['#c4d8d8', '#b8cfd2', '#cfdcd4'][i % 3]!, [west - 0.2 + i * (room / 7.5), 1.05, -0.86], undefined, 1);
  for (const [i, c] of ['#a8cc8a', '#94c078', '#84b468'].entries()) for (let n = 0; n < 7; n++) calm.add(new THREE.CircleGeometry(0.62 - i * 0.05, 14, 0, Math.PI), c, [west + n * (room / 6) + i * 0.3, 1.02 - i * 0.2, -0.84 + i * 0.02], undefined, 1);
  calm.box(room + 8, 0.9, 0.02, '#7aac60', [middle, -0.2, -0.77], undefined, 1);
  for (let i = 0; i < 4; i++) calm.add(new THREE.CircleGeometry(0.2 + (i % 2) * 0.08, 14).scale(1.9, 0.7, 1), '#ffffff', [west + 0.4 + i * (room / 3.4), (tall ? 3.3 : 2.5) + (i % 2) * 0.24, -0.87], undefined, 1);
  // Brick up to the knee, a sill, and iron going up into the roof.
  for (let r = 0; r < 4; r++) for (let i = -1; i < room / 0.36; i++) calm.box(0.345, 0.125, 0.14, [BRICK, '#b56e50', '#ca8664', '#ad6549'][pick(4)]!, [west + (i + 0.5 + (r % 2) / 2) * 0.36, r * 0.138, -0.08]);
  calm.box(room, 0.07, 0.26, IRON, [middle, 0.55, -0.05]);
  const high = (x: number) => eave + (ridge - eave) * (1 - Math.min(1, Math.abs(x - middle) / (room / 2)));
  const panes = tall ? 6 : 10;
  for (let i = 0; i <= panes; i++) {
    const x = west + (i * room) / panes;
    calm.box(i % 2 ? 0.04 : 0.065, high(x) - 0.6, 0.07, IRON, [x, 0.6, -0.06]);
  }
  for (const y of tall ? [1.42, 2.2, 2.92] : [1.4, 2.28]) calm.box(room, 0.05, 0.07, IRON, [middle, y, -0.055]);
  // The two slopes of the roof, rib by rib, sky between.
  const [run, slope] = [Math.hypot(room / 2, ridge - eave), Math.atan2(ridge - eave, room / 2)];
  for (let j = 0; j < 8; j++) for (const s of [-1, 1]) solid.box(run, 0.06, 0.06, IRON, [middle + (s * room) / 4, (eave + ridge) / 2 - 0.03, 0.02 + j * 1.05], [0, 0, -s * slope]);
  for (const s of [-1, 1]) {
    calm.add(new THREE.PlaneGeometry(run, deep), '#d0eef4', [middle + (s * room) / 4, (eave + ridge) / 2 + 0.06, deep / 2 - 0.5], [Math.PI / 2, s * slope, 0], 1.02);
    for (const f of [0.33, 0.66]) calm.box(0.04, 0.04, 9, IRON, [middle + s * (room / 2) * f, eave + (ridge - eave) * (1 - f) - 0.03, 4]);
  }
  calm.box(0.1, 0.12, 9, IRON, [middle, ridge - 0.1, 4]);
  sides(calm, m, (at, left) => {
    calm.box(12, 0.55, 0.1, BRICK, [at(5.5), 0, -0.05]);
    calm.box(12, 0.07, 0.24, IRON, [at(5.5), 0.55, 0]);
    calm.box(12, eave, 0.02, '#c4e8ea', [at(5.5), 0.6, -0.4], undefined, 1);
    calm.box(12, 1.1, 0.02, '#9cc884', [at(5.5), 0.2, -0.38], undefined, 1);
    for (let i = 0; i < 12; i++) calm.box(0.05, eave - 0.55, 0.06, IRON, [at(i * 0.95), 0.6, 0]);
    for (const y of [1.45, eave - 0.04]) calm.box(12, 0.055, 0.07, IRON, [at(5.5), y, 0]);
    // Slatted benches with trays, a shelf over them, and what hangs down.
    for (let i = 0; i < 6; i++) {
      const x = at(1.2 + i * 1.3);
      for (let n = 0; n < 4; n++) calm.box(1.24, 0.035, 0.11, WOOD, [x, 0.72, 0.13 + n * 0.13]);
      for (const dx of [-0.55, 0.55]) for (const z of [0.12, 0.5]) calm.box(0.055, 0.72, 0.055, WOOD, [x + dx, 0, z]);
      for (let n = 0; n < 3; n++) plant(calm, [x - 0.4 + n * 0.4, 0.755, 0.3], 1.05, (i + n + (left ? 0 : 2)) % 4, i * 3 + n);
      calm.box(1.24, 0.035, 0.24, WOOD, [x, 1.72, 0.13]);
      for (let n = 0; n < 3; n++) {
        if ((n + i) % 3 === 0) vine(calm, [x - 0.36 + n * 0.36, 1.74, 0.25], 0.62, i + n);
        else plant(calm, [x - 0.36 + n * 0.36, 1.755, 0.13], 0.72, (i * 2 + n) % 4, i + n * 5);
      }
      if (i % 2) for (const dx of [-0.2, 0.25]) calm.cyl(0.14, 0.11, 0.2, dx > 0 ? CLAY : CLAY_DARK, [x + dx, 0, 0.32], undefined, 12);
    }
  });
  // A path of brick on its edge, beds either side.
  calm.box(room, 0.03, deep, SOIL, [middle, -0.05, deep / 2]);
  for (let j = 0; j < 34; j++) for (let i = 0; i < room / 0.25; i++) {
    const [x, z] = [west + (i + 0.5) * 0.25, 0.12 + j * 0.25];
    const turn = (i + j) % 2;
    calm.box(turn ? 0.235 : 0.112, 0.025, turn ? 0.112 : 0.235, [BRICK, '#cc8a68', '#b87052', '#d0957a'][pick(4)]!, [x, -0.025, z]);
    calm.box(turn ? 0.235 : 0.112, 0.025, turn ? 0.112 : 0.235, [BRICK, '#cc8a68', '#b87052', '#d0957a'][pick(4)]!, [x + (turn ? 0 : 0.123), -0.025, z + (turn ? 0.123 : 0)]);
  }
  // Further off, the same path in bigger pieces.
  for (let z = 8.9, n = 0; z < deep; z += 0.5, n++) for (let i = 0; i < room / 0.5; i++) calm.box(0.47, 0.025, 0.47, [BRICK, '#cc8a68', '#b87052', '#d0957a'][pick(4)]!, [west + (i + 0.25 + (n % 2) / 2) * 0.5, -0.025, z]);
  for (let i = 0; i < 12; i++) calm.blob(0.05, i % 3 ? LEAF : LEAF_PALE, [west + 0.35 + ((i * 0.618) % 1) * (room - 0.7), 0.0, 0.5 + ((i * 0.377) % 1) * 5]);

  // Each basket: four cords from the iron, a wicker bowl, something trailing out of it.
  const size = plan.size!;
  for (const [i, [x, y]] of plan.pegs.entries()) {
    const [foot, z] = [y - 0.27 * size, 0.81];
    const hook = Math.min(high(x) - 0.02, y + (tall ? 1.4 : 1.2));
    for (const [dx, dz] of [[-0.31, 0], [0.31, 0], [0, -0.2]] as const) {
      const [lx, ly, lz] = [dx * size * 0.94, hook - foot, dz];
      solid.add(rod([[x + lx, foot, z + lz], [x + lx * 0.72, foot + ly * 0.6, z + lz * 0.6], [x, foot + ly, z]], 0.01, 0.3, false, 5), ROPE);
    }
    solid.add(new THREE.CylinderGeometry(0.34 * size, 0.2 * size, 0.13 * size, 16), '#c99a5c', [x, foot - 0.07 * size, z]);
    solid.add(new THREE.TorusGeometry(0.335 * size, 0.024 * size, 6, 22).rotateX(Math.PI / 2), '#a8743c', [x, foot - 0.005, z]);
    for (const [n, dx] of [-0.28, -0.1, 0.12, 0.27].entries()) vine(solid, [x + dx * size, foot - 0.02, z + 0.27 * size], (0.2 + ((n + i) % 3) * 0.09) * size, n + i);
  }
  // Out of the way: one great pumpkin, and the bench she pots things up on.
  const { x, width } = plan.counter;
  const [bw, bz] = tall ? [width, 1.42] : [2.7, 0.42];
  const bx = tall ? x : 1.45;
  solid.box(bw, 0.06, 0.5, WOOD, [bx, 0.76, bz]);
  solid.box(bw, 0.05, 0.4, WOOD, [bx, 0.24, bz]);
  for (const s of [-1, 1]) for (const z of [-0.2, 0.2]) solid.box(0.07, 0.76, 0.07, '#96693e', [bx + s * (bw / 2 - 0.06), 0, bz + z]);
  const n = tall ? 3 : 7;
  for (let i = 0; i < n; i++) if (tall ? i !== 1 : true) plant(solid, [bx - bw / 2 + 0.2 + (i * (bw - 0.4)) / (n - 1), 0.82, bz + (i % 2) * 0.06], tall ? 0.66 : 0.8, (i + 1) % 4, i * 2 + 1);
  for (let i = 0; i < (tall ? 3 : 8); i++) solid.cyl(0.12, 0.09, 0.2 + (i % 2) * 0.04, i % 3 ? CLAY : CLAY_DARK, [bx - bw / 2 + 0.2 + i * 0.33, 0.29, bz], undefined, 12);
  const [px, pz, pr] = tall ? [1.38, 0.6, 0.36] : [-0.42, 1.2, 0.36];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    solid.add(new THREE.SphereGeometry(pr * 0.62, 10, 8).scale(0.72, 1, 0.72), i % 2 ? '#ee8a34' : '#e27a28', [px + Math.sin(a) * pr * 0.55, pr * 0.6, pz + Math.cos(a) * pr * 0.55]);
  }
  solid.cyl(0.035, 0.06, 0.16, LEAF_DARK, [px, pr * 1.1, pz], [0, 0, 0.3], 7);
  // Two boots by the door, a trowel, a sack.
  const [rx, rz] = plan.rug;
  for (const s of [-1, 1]) {
    solid.box(0.13, 0.32, 0.15, '#e0b030', [rx + 0.7 + s * 0.1, 0.02, rz - 0.8]);
    solid.box(0.13, 0.12, 0.28, '#e0b030', [rx + 0.7 + s * 0.1, 0.02, rz - 0.72]);
    solid.box(0.15, 0.03, 0.31, INK, [rx + 0.7 + s * 0.1, 0, rz - 0.72]);
  }
  solid.blob(0.3, '#d8c49a', [rx - 0.85, 0.2, rz - 0.7]);
  solid.box(0.24, 0.02, 0.2, LEAF_DARK, [rx - 0.8, 0.28, rz - 0.44], [1.2, 0, 0]);
  return made(solid, calm);
};

const things: StopSet['things'] = {
  can: {
    body: () => {},
    part: {
      at: [-0.02, 0.06, 0.06],
      turn: [0, 0, 0.55],
      draw(k) {
        k.cyl(0.14, 0.16, 0.28, TIN, [0.05, -0.04, 0], undefined, 18);
        for (const y of [-0.03, 0.2]) k.cyl(0.164 - y * 0.05, 0.164 - y * 0.05, 0.025, '#4a8e8a', [0.05, y, 0], undefined, 18);
        k.add(rod([[-0.08, 0.02, 0], [-0.18, 0.12, 0], [-0.26, 0.29, 0]], 0.028, 0.3, false, 9), TIN);
        k.add(new THREE.CylinderGeometry(0.072, 0.03, 0.07, 14).rotateZ(0.62), '#e6b64a', [-0.285, 0.33, 0]);
        k.add(rod([[0.19, 0.18, 0], [0.31, 0.15, 0], [0.29, 0.02, 0], [0.2, 0.0, 0]], 0.019, 0.5, false, 7), '#4a8e8a');
        k.add(rod([[-0.04, 0.24, 0], [0.0, 0.38, 0], [0.12, 0.38, 0], [0.15, 0.24, 0]], 0.019, 0.5, false, 7), '#4a8e8a');
        k.add(cut([[0, 0], [0.05, 0.04], [0.05, 0.08], [0, 0.13], [-0.05, 0.08], [-0.05, 0.04]], 0.01, 0.002), '#d8f0e4', [0.05, 0.03, 0.15]);
      },
    },
  },
  pot: {
    body(k) {
      k.cyl(0.2, 0.13, 0.29, CLAY, [0, 0, 0.03], undefined, 20);
      k.cyl(0.226, 0.226, 0.09, '#c8683f', [0, 0.26, 0.03], undefined, 20);
      k.cyl(0.19, 0.19, 0.012, SOIL, [0, 0.342, 0.03], undefined, 16);
      for (let i = 0; i < 7; i++) k.box(0.045, 0.045, 0.008, '#f6e6c4', [Math.sin((i - 3) * 0.42) * 0.178, 0.12, 0.03 + Math.cos((i - 3) * 0.42) * 0.178], [0, (i - 3) * 0.42, 0.785]);
    },
    part: {
      at: [0, 0.35, 0.03],
      swing: [0, 0.05, 0],
      draw(k) {
        k.box(0.018, 0.1, 0.018, LEAF, [0, 0, 0]);
        for (const e of [-1, 1]) leaf(k, [0, 0.09, 0], 0.19, 0.15, e > 0 ? LEAF_PALE : LEAF, [0.25, 0, e * 0.85]);
      },
    },
  },
  seeds: {
    body: () => {},
    part: {
      at: [0, 0.02, 0.06],
      turn: [0, 0, 0.35],
      swing: [0, 0.06, 0],
      draw(k) {
        k.box(0.34, 0.46, 0.05, '#fbf4e0', [0, 0, 0], [0, 0, -0.08]);
        k.at(0, 0, 0, 0);
        k.box(0.34, 0.1, 0.054, '#4a9a5a', [0.035, 0.37, 0], [0, 0, -0.08]);
        for (let i = 0; i < 8; i++) k.add(cut([[0, 0], [0.028, 0.05], [0, 0.1], [-0.028, 0.05]], 0.008, 0.001), '#f6b93a', [0.02, 0.2, 0.027], [0, 0, (i * Math.PI) / 4]);
        k.add(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 14).rotateX(Math.PI / 2), '#7a4a2a', [0.02, 0.2, 0.034]);
        k.box(0.016, 0.1, 0.008, LEAF, [0.008, 0.03, 0.026], [0, 0, -0.08]);
      },
    },
  },
};

/** The sunflower that has not opened since the storm. It opens. */
const Extra: StopSet['Extra'] = ({ plan, step, done }) => {
  const tallest = plan.tall ? 1.98 : 1.96;
  const parts = useMemo(() => ({
    stalk: model((k) => {
      k.cyl(0.21, 0.15, 0.32, TIN, [0, 0, 0], undefined, 16);
      k.cyl(0.225, 0.225, 0.05, '#4a8e8a', [0, 0.29, 0], undefined, 16);
      k.add(rod([[0, 0.3, 0], [0.03, tallest * 0.45, 0], [-0.03, tallest * 0.75, 0], [0, tallest - 0.12, 0.02], [0, tallest - 0.02, 0.09]], 0.028, 0.5, false, 8), LEAF);
      for (const [i, y] of [0.55, 0.8, 1.05, 1.3, 1.55].entries()) if (y < tallest - 0.25) leaf(k, [0, y, 0.01], 0.34 - i * 0.03, 0.26 - i * 0.02, i % 2 ? LEAF_DARK : LEAF, [0.35, 0, (i % 2 ? 1 : -1) * 1.2]);
    }),
    petal: model((k) => k.add(cut([[0, 0], [0.072, 0.08], [0.065, 0.17], [0, 0.26], [-0.065, 0.17], [-0.072, 0.08]], 0.014, 0.004), '#f8b92e')),
    back: model((k) => k.add(cut([[0, 0], [0.05, 0.08], [0.045, 0.16], [0, 0.24], [-0.045, 0.16], [-0.05, 0.08]], 0.014, 0.004), '#ee9a22')),
    eye: model((k) => {
      k.add(new THREE.SphereGeometry(0.15, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.35), '#6a3f24');
      for (let i = 0; i < 26; i++) k.add(new THREE.SphereGeometry(0.013, 5, 4), i % 2 ? '#8a5a30' : '#4a2a1a', [Math.cos(i * 2.4) * 0.026 * Math.sqrt(i), Math.sin(i * 2.4) * 0.026 * Math.sqrt(i), 0.05 - i * 0.0011]);
      k.add(new THREE.CylinderGeometry(0.16, 0.08, 0.05, 14).rotateX(Math.PI / 2), LEAF_DARK, [0, 0, -0.03]);
    }),
  }), [tallest]);
  useEffect(() => () => Object.values(parts).forEach((g) => g.lit.dispose()), [parts]);
  const head = useRef<THREE.Group>(null!);
  const petals = useRef<(THREE.Group | null)[]>([]);
  const open = useRef(done ? 1 : 0);
  useFrame(({ clock }, dt) => {
    open.current = THREE.MathUtils.damp(open.current, done ? 1 : 0, 1.6, Math.min(dt, 0.05));
    petals.current.forEach((g) => g && (g.rotation.x = (1 - open.current) * 1.25 + 0.12));
    const t = clock.elapsedTime;
    if (!reducedMotion()) head.current.rotation.set((1 - open.current) * 0.5, 0, done ? Math.sin((t / step / 3) * Math.PI) * 0.12 : Math.sin(t * 0.6) * 0.03);
  });
  const paint = <meshStandardMaterial vertexColors flatShading roughness={0.8} />;
  const n = 10;
  return (
    <group position={plan.tall ? [0.04, 0, 0.42] : [-1.95, 0, 0.5]}>
      <mesh geometry={parts.stalk.lit} castShadow receiveShadow>{paint}</mesh>
      <group ref={head} position={[0, tallest, 0.11]} scale={plan.tall ? 0.86 : 1.12}>
        <mesh geometry={parts.eye.lit} castShadow>{paint}</mesh>
        {Array.from({ length: n * 2 }, (_, i) => (
          <group key={i} rotation-z={(i / n) * Math.PI * 2 + (i >= n ? Math.PI / n : 0)}>
            <group ref={(g) => void (petals.current[i] = g)} position={[0, 0.115, i >= n ? -0.012 : 0]}>
              <mesh geometry={(i >= n ? parts.back : parts.petal).lit}>{paint}</mesh>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
};

export const greenhouse: StopSet = { furnish, things, Extra, plan, light: 'leafy' };

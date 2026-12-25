import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import { RoomKit } from './craft';
import { between, planOf, type RoomPlan } from '../plan';
import type { PropKit } from '../../scene/props';
import { BANDS } from '../trim';
import { dice, measure, model, picture, shell, type Show, type StopSet } from './kit';

const [CREAM, RED, NAVY, BRASS, WOOD, WOOD_DARK, CHROME, INK, MIRROR, GREEN] = ['#f6efe0', '#b8323c', '#2a3f66', '#e6b64a', '#8a5234', '#5f3624', '#c9ced6', '#2b2836', '#bfdfe4', '#2f6f5a'] as const;
const TONICS = ['#4fb8a8', '#d8433a', '#f0c75a', '#3d5f9a', '#e07a3a', '#7a4a8a'];

/** A barber's chair with its back to the wall. */
function chair(k: PropKit, x: number, z: number, turn: number) {
  k.at(x, 0, z, turn);
  k.cyl(0.3, 0.33, 0.06, CHROME, [0, 0, 0], undefined, 18);
  k.cyl(0.07, 0.07, 0.36, CHROME, [0, 0.05, 0], undefined, 10);
  k.box(0.62, 0.15, 0.56, RED, [0, 0.4, 0]);
  k.box(0.58, 0.72, 0.13, RED, [0, 0.52, -0.27], [-0.12, 0, 0]);
  k.box(0.32, 0.18, 0.11, RED, [0, 1.26, -0.36], [-0.12, 0, 0]);
  for (const s of [-1, 1]) {
    k.box(0.09, 0.07, 0.5, CREAM, [s * 0.36, 0.72, 0]);
    k.box(0.05, 0.2, 0.05, CHROME, [s * 0.36, 0.53, 0.14]);
  }
  k.box(0.44, 0.04, 0.2, CHROME, [0, 0.16, 0.44], [0.3, 0, 0]);
  k.at(0, 0, 0);
}

const plan = planOf(
  { pegs: [[-0.64, 2.52], [0.02, 2.62], [0.68, 2.52]], cell: [0.65, 0.72], size: 0.88, out: 0.1, close: between(-0.96, 1.0, 1.02, 3.02), counter: { x: 0.02, width: 0.8 }, keeper: [-0.8, 0.85], you: [0.86, 1.15], walls: [-1.75, 1.75], view: between(-1.32, 1.32, 0, 3.12), eye: [0.05, 0.01] },
  { pegs: [[0.35, 2.02], [1.4, 2.02], [2.45, 2.02]], cell: [1.05, 1.02], size: 1.12, out: 0.1, counter: { x: -1.5, width: 0.8 }, keeper: [-0.72, 0.95], you: [-2.4, 1.15], view: between(-2.95, 3, 0, 2.72), eye: [0.07, 0.02] },
);
/** Middle of the mirror behind a thing, and how big it is. */
/** Whoever is in the chair: the middle of their head. */
export const headOf = ({ counter }: RoomPlan) => [counter.x, 1.56, 0.82] as const;
const mirrors = ({ pegs, size = 1, tall }: RoomPlan) => pegs.map(([x, y]) => [x, y + 0.02, (tall ? 0.36 : 0.4) * size] as const);

/** Striped paper, a round mirror in bulbs for each tool, and the chair in the middle of it all. Nobody stands behind anything. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, high, room, middle, top, tall } = m;
  shell(calm, m, { wall: '#f3dfb6', side: '#efd5a4', ceiling: '#f3e6cb', trim: WOOD_DARK, grout: '#8d8676', tile: (_, j) => (j % 2 ? CREAM : '#33313d'), tiles: 0.46, laid: 'diamond', lamps: '#fff0cc' });
  // Red stripes above, lacquered panels below.
  const rail = 1.3;
  for (let i = 0; i < room / 0.36; i++) calm.box(0.17, top - rail - 0.1, 0.012, i % 2 ? '#d9795f' : '#c95a4c', [west + 0.18 + i * 0.36, rail, -0.06]);
  calm.box(room, rail, 0.05, '#23493f', [middle, 0, -0.06]);
  for (let i = 0; i < room / 0.58; i++) {
    calm.box(0.46, 0.86, 0.03, '#2f6152', [west + 0.3 + i * 0.58, 0.24, -0.035]);
    calm.box(0.34, 0.7, 0.02, '#23493f', [west + 0.3 + i * 0.58, 0.32, -0.02]);
  }
  calm.box(room, 0.08, 0.1, BRASS, [middle, rail - 0.04, -0.03]);

  // The mirrors: a brass ring, bulbs all the way round, the glass, and a marble ledge on brackets.
  for (const [x, y, r] of mirrors(plan)) {
    const round = (rr: number, d: number, c: string, z: number, glow = 0) => calm.add(new THREE.CylinderGeometry(rr, rr, d, 28).rotateX(Math.PI / 2), c, [x, y, z], undefined, glow);
    round(r + 0.05, 0.05, BRASS, -0.02);
    round(r - 0.015, 0.02, MIRROR, 0.012);
    for (const [dx, w] of [[-0.12, 0.06], [-0.02, 0.025]] as const) calm.box(w, r * 1.35, 0.006, '#eef9fa', [x + dx, y - r * 0.66, 0.025], [0, 0, -0.4]);
    for (let b = 0; b < 14; b++) {
      const a = (b / 14) * Math.PI * 2;
      calm.add(new THREE.SphereGeometry(0.034, 8, 6), '#fff0c0', [x + Math.sin(a) * (r + 0.02), y + Math.cos(a) * (r + 0.02), 0.03], undefined, 1.5);
    }
    const ledge = y - 0.02 - 0.27 * (plan.size ?? 1);
    calm.box(r * 1.9, 0.045, 0.34, '#f4efe6', [x, ledge - 0.05, 0.16]);
    for (const [dx, l] of [[-0.2, 0.22], [0.12, 0.3]] as const) calm.box(l, 0.004, 0.012, '#b9b4b0', [x + dx, ledge - 0.03, 0.333], [0, 0, 0.12]);
    for (const s of [-1, 1]) calm.box(0.03, 0.13, 0.2, BRASS, [x + s * r * 0.6, ledge - 0.18, 0.08], [0.35, 0, 0]);
  }

  // Everybody he ever cut, in frames; in the biggest, one face is missing.
  const [px, py, pw] = tall ? [1.0, 1.74, 0.54] : [-1.5, 2.06, 0.94];
  const ph = pw * 0.6;
  calm.box(pw + 0.08, ph + 0.08, 0.04, BRASS, [px, py - 0.04, 0]);
  calm.box(pw, ph, 0.012, '#d9c49a', [px, py, 0.024]);
  for (let i = 0; i < 6; i++) {
    const [gone, at] = [i === 4, px - pw * 0.4 + i * pw * 0.16];
    calm.box(pw * 0.13, ph * 0.38, 0.01, gone ? '#c4ae84' : [RED, NAVY, GREEN, '#d98a45', INK, '#7a4a8a'][i]!, [at, py + ph * 0.05, 0.034]);
    calm.add(new THREE.CylinderGeometry(pw * 0.055, pw * 0.055, 0.01, 12).rotateX(Math.PI / 2), gone ? '#c4ae84' : ['#6b4128', '#c08a5e', '#4e2f20', '#e0b48e', '#3a2620', '#a86f48'][i]!, [at, py + ph * 0.6, 0.036]);
  }
  if (!tall) {
    for (const [i, [x, y, w, h]] of ([[-2.75, 1.62, 0.5, 0.66], [-2.72, 2.42, 0.44, 0.32], [-0.62, 1.55, 0.5, 0.4], [-0.62, 2.1, 0.42, 0.54]] as const).entries()) {
      picture(calm, x, y, w, h, i % 2 ? WOOD_DARK : BRASS, ['#e6d6b4', '#cfe0d8', '#f0dcc0'][i % 3]!, [[0, 0.04, 0.6, 0.34, [RED, NAVY, GREEN][i % 3]!]], 0);
      const r = Math.min(w, h) * 0.2;
      calm.add(new THREE.CylinderGeometry(r, r, 0.012, 12).rotateX(Math.PI / 2), ['#6b4128', '#c08a5e', '#4e2f20'][i % 3]!, [x, y + h * 0.55, 0.035]);
      calm.add(new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.012, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), INK, [x, y + h * 0.58, 0.04]);
    }
    // Drawers under the mirrors, with basins.
    for (const [x] of plan.pegs) {
      calm.box(0.86, 0.82, 0.42, WOOD, [x, 0, 0.16]);
      for (const y of [0.1, 0.44]) for (const s of [-1, 1]) {
        calm.box(0.37, 0.29, 0.02, WOOD_DARK, [x + s * 0.2, y, 0.375]);
        calm.add(new THREE.SphereGeometry(0.025, 8, 6), BRASS, [x + s * 0.2, y + 0.15, 0.4]);
      }
      calm.box(0.92, 0.05, 0.48, '#f4efe6', [x, 0.82, 0.17]);
      calm.box(0.04, 0.2, 0.04, CHROME, [x, 0.87, 0.02]);
      calm.box(0.035, 0.03, 0.18, CHROME, [x, 1.05, 0.1]);
      for (const [b, c] of TONICS.slice(0, 3).entries()) calm.cyl(0.03, 0.042, 0.17 + (b % 2) * 0.05, c, [x - 0.36 + b * 0.1, 0.87, 0.06], undefined, 9);
    }
  }

  // Along the sides: people wait on the left, and coats hang; on the right, a row of dryers.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    calm.box(16, rail, 0.04, '#23493f', [s * 8, 0, 0.02]);
    calm.box(16, 0.08, 0.1, BRASS, [s * 8, rail - 0.04, 0.05]);
    for (let i = 0; i < 24; i++) calm.box(0.17, top - rail, 0.012, i % 2 ? '#d9795f' : '#c95a4c', [s * (0.2 + i * 0.36), rail, 0.01]);
    for (let i = 0; i < 7; i++) {
      const at = s * ((turn > 0 ? 0.75 : tall ? 4.4 : 1.7) + i * 1.05);
      if (turn > 0) {
        calm.box(0.62, 0.09, 0.5, i % 2 ? '#d98a45' : RED, [at, 0.44, 0.34]);
        calm.box(0.62, 0.5, 0.07, i % 2 ? '#d98a45' : RED, [at, 0.56, 0.12]);
        for (const d of [-0.26, 0.26]) calm.box(0.04, 0.46, 0.42, CHROME, [at + d, 0, 0.34]);
        calm.box(0.03, 0.1, 0.12, BRASS, [at, 1.92, 0.07]);
        if (i % 2) for (let f = 0; f < 3; f++) calm.box(0.12, 0.72 - (f % 2) * 0.05, 0.1, [NAVY, '#24365a', NAVY][f]!, [at - 0.1 + f * 0.1, 1.24, 0.1]);
        else {
          calm.cyl(0.11, 0.13, 0.13, '#7a4a30', [at, 1.86, 0.14], [0.7, 0, 0], 14);
          calm.cyl(0.21, 0.21, 0.02, '#7a4a30', [at, 1.86, 0.13], [0.7, 0, 0], 16);
        }
      } else {
        // A row of dryers, each a chrome dome on an arm, over a green chair.
        calm.box(0.74, 0.14, 0.62, '#3f8a6c', [at, 0.44, 0.42]);
        calm.box(0.74, 0.72, 0.15, '#3f8a6c', [at, 0.56, 0.14]);
        for (const y of [0.72, 0.92, 1.12]) calm.box(0.62, 0.02, 0.02, '#23493f', [at, y, 0.222]);
        for (const d of [-0.4, 0.4]) {
          calm.box(0.09, 0.07, 0.54, CREAM, [at + d, 0.74, 0.42]);
          calm.box(0.05, 0.74, 0.05, CHROME, [at + d, 0, 0.6]);
        }
        calm.box(0.06, 0.8, 0.08, CHROME, [at, 1.3, 0.08]);
        calm.box(0.06, 0.06, 0.4, CHROME, [at, 2.06, 0.26]);
        calm.add(new THREE.SphereGeometry(0.36, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? '#e8788a' : '#8ccfd2', [at, 1.7, 0.44]);
        calm.add(new THREE.TorusGeometry(0.36, 0.03, 6, 22).rotateX(Math.PI / 2), CHROME, [at, 1.7, 0.44]);
        for (const d of [-0.1, 0, 0.1]) calm.box(0.04, 0.012, 0.05, INK, [at + d, 1.92, 0.74], [0.7, 0, 0]);
        picture(calm, at + s * 0.52, 1.95, 0.4, 0.52, BRASS, ['#e6d6b4', '#cfe0d8'][i % 2]!, [[0, 0.06, 0.6, 0.36, [RED, NAVY, GREEN][i % 3]!]], 0.03);
      }
    }
  }
  calm.at(0, 0, 0);

  // The chair, and what has fallen round it.
  const { x } = plan.counter;
  chair(solid, x, 0.72, tall ? 0.12 : 0.3);
  if (!tall) chair(solid, 1.95, 1.35, -0.45);
  for (let i = 0; i < 16; i++) calm.box(0.07 + (i % 3) * 0.02, 0.008, 0.022, ['#3a2620', '#6b4128', INK][i % 3]!, [x + Math.sin(i * 2.4) * (0.35 + (i % 4) * 0.1), 0.006, 1.15 + Math.cos(i * 2.4) * (0.2 + (i % 4) * 0.07)], [0, i * 1.7, 0]);
  // The broom that never gets to it.
  const bx = tall ? 1.38 : -3.05;
  calm.box(0.03, 1.35, 0.03, WOOD, [bx, 0.14, 0.16], [0, 0, 0.06]);
  for (let i = 0; i < 6; i++) calm.box(0.055, 0.2, 0.08, i % 2 ? '#e0b860' : '#d0a44c', [bx - 0.1 + i * 0.045, 0, 0.18], [0, 0, (i - 2.5) * -0.05]);
  // A trolley beside Marlow: combs in blue, clippers, towels in a roll.
  const [kx, kz] = [plan.keeper[0] + (tall ? -0.44 : 0.62), plan.keeper[1] + 0.05];
  for (const s of [-1, 1]) for (const t of [-1, 1]) solid.cyl(0.016, 0.016, 0.8, CHROME, [kx + s * 0.17, 0.04, kz + t * 0.12], undefined, 6);
  for (const y of [0.16, 0.48, 0.8]) solid.box(0.42, 0.03, 0.32, y > 0.7 ? CREAM : RED, [kx, y, kz]);
  solid.cyl(0.06, 0.06, 0.2, '#5fb0dc', [kx - 0.1, 0.83, kz], undefined, 14);
  for (const i of [-1, 0, 1]) solid.box(0.018, 0.17, 0.012, INK, [kx - 0.1 + i * 0.03, 1.0, kz], [0, 0, i * -0.12]);
  solid.box(0.07, 0.055, 0.18, INK, [kx + 0.1, 0.83, kz + 0.02], [0, 0.5, 0]);
  for (let i = 0; i < 3; i++) solid.add(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 12).rotateX(Math.PI / 2), i % 2 ? RED : CREAM, [kx - 0.11 + i * 0.11, 0.565, kz]);
  // His initial let into the floor, in brass, with a pair of scissors.
  const [fx, fz] = plan.rug;
  for (const [r, c, y] of [[0.98, BRASS, 0.004], [0.92, '#7d2430', 0.008], [0.74, BRASS, 0.012], [0.71, CREAM, 0.016]] as const) calm.add(new THREE.CylinderGeometry(r, r, 0.008, 40), c, [fx, y, fz]);
  for (const s of [-1, 1]) {
    calm.box(0.075, 0.008, 0.72, NAVY, [fx, 0.02, fz - 0.12], [0, s * 0.4, 0]);
    calm.add(new THREE.TorusGeometry(0.12, 0.034, 5, 18).rotateX(Math.PI / 2).scale(1, 0.2, 1), RED, [fx + s * 0.2, 0.024, fz + 0.34]);
  }
  void high;
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

const things: StopSet['things'] = {
  comb: {
    body(k) {
      k.cyl(0.1, 0.13, 0.05, BRASS, [0, 0, 0], undefined, 12);
    },
    part: {
      at: [0, 0.04, 0.02],
      turn: [0, 0, 0.28],
      draw(k) {
        k.box(0.13, 0.62, 0.05, NAVY, [-0.09, 0, 0]);
        for (let i = 0; i < 13; i++) k.box(0.19, 0.022, 0.035, NAVY, [0.06, 0.035 + i * 0.045, 0]);
        k.box(0.05, 0.2, 0.01, BRASS, [-0.09, 0.2, 0.03]);
      },
    },
  },
  scissors: {
    body(k) {
      k.cyl(0.1, 0.13, 0.05, BRASS, [0, 0, 0], undefined, 12);
      k.at(0, 0.24, 0, 0);
      k.add(new THREE.TorusGeometry(0.075, 0.024, 6, 16), RED, [-0.1, -0.1, 0]);
      k.box(0.05, 0.42, 0.03, '#8e9aa6', [0.02, -0.03, 0], [0, 0, -0.2]);
      k.box(0.012, 0.38, 0.034, '#dfe4ea', [0.035, -0.01, 0], [0, 0, -0.2]);
      k.at(0, 0, 0);
    },
    part: {
      at: [0, 0.3, 0.035],
      turn: [0, 0, -0.42],
      draw(k) {
        k.add(new THREE.TorusGeometry(0.075, 0.024, 6, 16), RED, [0.11, -0.16, 0]);
        k.box(0.05, 0.44, 0.03, '#8e9aa6', [0.02, -0.08, 0], [0, 0, 0.2]);
        k.add(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8).rotateX(Math.PI / 2), BRASS, [0, 0, 0.02]);
      },
    },
  },
  spray: {
    body(k) {
      k.cyl(0.13, 0.15, 0.34, '#58b8d8', [0, 0, 0], undefined, 16);
      k.cyl(0.152, 0.152, 0.14, CREAM, [0, 0.08, 0], undefined, 16);
      k.cyl(0.05, 0.12, 0.09, '#58b8d8', [0, 0.34, 0], undefined, 16);
      k.box(0.09, 0.1, 0.09, RED, [0, 0.42, 0]);
      k.box(0.22, 0.07, 0.08, RED, [-0.06, 0.5, 0]);
    },
    part: {
      at: [0.03, 0.5, 0],
      turn: [0, 0, 0.5],
      draw(k) {
        k.box(0.035, 0.15, 0.05, INK, [-0.12, -0.14, 0.01], [0, 0, 0.35]);
      },
    },
  },
};

const [SKIN, SKIN_DARK, HAIR] = ['#c98d5e', '#a86f48', ['#2f2440', '#3b2d50', '#463660', '#33284a']] as const;
/** Someone who fell asleep waiting, in a striped cape. You find out what they look like when you get the hair off them. */
const asleep = (k: PropKit) => {
  for (let i = 0; i < 6; i++) k.add(new THREE.CylinderGeometry(0.15 + i * 0.052, 0.15 + (i + 1) * 0.052, 0.125, 20), i % 2 ? CREAM : '#4fb8a8', [0, -0.33 - i * 0.12, -0.02]);
  k.cyl(0.13, 0.15, 0.05, CREAM, [0, -0.3, -0.01], undefined, 18);
  k.cyl(0.075, 0.085, 0.16, SKIN_DARK, [0, -0.33, -0.01], undefined, 12);
  k.add(new THREE.SphereGeometry(0.25, 24, 18).scale(0.98, 1.08, 0.96), SKIN);
  for (const s of [-1, 1]) {
    k.add(new THREE.SphereGeometry(0.062, 10, 8).scale(0.5, 1, 0.8), SKIN, [s * 0.247, -0.03, 0]);
    // Eyes shut, lashes down.
    k.add(new THREE.TorusGeometry(0.042, 0.009, 5, 12, Math.PI).rotateZ(Math.PI), INK, [s * 0.092, 0.02, 0.222], [0, s * 0.34, 0]);
    for (const n of [-1, 0, 1]) k.box(0.008, 0.026, 0.008, INK, [s * 0.092 + n * 0.025, -0.05 + Math.abs(n) * 0.012, 0.226], [0, s * 0.34, n * 0.5]);
    k.add(new THREE.SphereGeometry(0.036, 10, 6).scale(1, 0.6, 0.3), '#d97a5c', [s * 0.135, -0.075, 0.196], [0, s * 0.6, 0]);
    k.box(0.085, 0.018, 0.014, HAIR[1]!, [s * 0.095, 0.098, 0.218], [0, s * 0.36, s * -0.12]);
  }
  k.add(new THREE.SphereGeometry(0.036, 10, 8).scale(1, 0.85, 1), SKIN_DARK, [0, -0.045, 0.246]);
  k.add(new THREE.TorusGeometry(0.05, 0.011, 5, 12, Math.PI).rotateZ(Math.PI), '#8a3a34', [0, -0.112, 0.222], [0.2, 0, 0]);
};
const [ACROSS, OVER] = [18, 9];
/** Every tuft in four states: as they came in, combed down, and cut. */
function tufts(cut: string) {
  const pick = dice(97);
  const wild = () => pick(200) / 100 - 1;
  const [down, turn] = [new THREE.Vector3(0, -1, 0.75), new THREE.Quaternion()];
  const aim = (d: THREE.Vector3) => turn.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()).clone();
  return Array.from({ length: ACROSS * OVER }, (_, i) => {
    const [c, r] = [i % ACROSS, Math.floor(i / ACROSS)];
    const a = ((c + 0.5 + (r % 2) * 0.4 - 0.2) / ACROSS - 0.5) * 2 * 1.42;
    const e = 0.86 + (r / (OVER - 1)) * 1.5;
    const n = new THREE.Vector3(Math.sin(a), Math.cos(a) * Math.sin(e), Math.cos(a) * Math.cos(e));
    const root = n.clone().multiply(new THREE.Vector3(0.23, 0.25, 0.225));
    const lie = down.clone().addScaledVector(n, -down.dot(n));
    const mess = lie.clone().normalize().addScaledVector(n, 0.75).add(new THREE.Vector3(wild() * 0.75, wild() * 0.45, wild() * 0.4));
    const flat = lie.clone().normalize().addScaledVector(n, 0.34);
    const band = Math.min(BANDS - 1, Math.max(0, Math.floor(((root.x / 0.36 + 1) / 2) * BANDS)));
    const middle = Math.abs(a) < (cut === 'crest' ? 0.34 : 0.95);
    const up = cut === 'flat' && middle ? new THREE.Vector3(n.x * 0.22, 1, 0.05) : n.clone();
    const tall = cut === 'cloud' ? 0.15 + (i % 3) * 0.012 : !middle ? 0.05 : cut === 'crest' ? 0.27 - Math.abs(e - 1.5) * 0.07 : Math.max(0.05, 0.42 - root.y);
    return { root, band, color: HAIR[pick(4)]!, looks: [{ turn: aim(mess), long: 0.32 + pick(12) / 100, fat: 0.062 }, { turn: aim(flat), long: 0.3, fat: 0.052 }, { turn: aim(up), long: tall, fat: cut === 'cloud' ? 0.075 : 0.05 }] as const };
  });
}
function Customer({ plan, show }: { plan: RoomPlan; show: NonNullable<Show['hair']> }) {
  const body = useMemo(() => model(asleep), []);
  useEffect(() => () => body.lit.dispose(), [body]);
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const all = useRef<THREE.Group>(null!);
  const sets = useMemo(() => Object.fromEntries(['flat', 'crest', 'cloud'].map((c) => [c, tufts(c)])), []);
  const now = useRef<{ turn: THREE.Quaternion; long: number; fat: number }[] | null>(null);
  const [m4, size, color] = useMemo(() => [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Color()], []);
  // Its foot at the root, so it grows from there.
  const cone = useMemo(() => new THREE.ConeGeometry(1, 1, 6).translate(0, 0.42, 0), []);
  useEffect(() => () => cone.dispose(), [cone]);
  useFrame(({ clock }, dt) => {
    const { trim, cut } = show.current;
    const list = sets[cut] ?? sets.cloud!;
    const lookOf = (band: number) => (trim.cut[band] ? 2 : trim.comb[band] ? 1 : 0);
    now.current ??= list.map((t) => ({ ...t.looks[lookOf(t.band)]!, turn: t.looks[lookOf(t.band)]!.turn.clone() }));
    const ease = reducedMotion() ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 13);
    list.forEach((t, i) => {
      const [is, to] = [now.current![i]!, t.looks[lookOf(t.band)]!];
      is.turn.slerp(to.turn, ease);
      is.long += (to.long - is.long) * ease;
      is.fat += (to.fat - is.fat) * ease;
      mesh.current.setMatrixAt(i, m4.compose(t.root, is.turn, size.set(is.fat, is.long, is.fat)));
      if (!mesh.current.userData.dyed) mesh.current.setColorAt(i, color.set(t.color));
    });
    mesh.current.userData.dyed = true;
    mesh.current.instanceMatrix.needsUpdate = true;
    // Breathing, slowly.
    if (!reducedMotion()) all.current.rotation.z = 0.05 + Math.sin(clock.elapsedTime * 1.1) * 0.018;
  });
  const [x, y, z] = headOf(plan);
  return (
    <group ref={all} position={[x, y, z]} rotation-z={0.05}>
      <mesh geometry={body.lit} castShadow>
        <meshStandardMaterial vertexColors roughness={0.75} />
      </mesh>
      <instancedMesh ref={mesh} args={[cone, undefined, ACROSS * OVER]} frustumCulled={false} castShadow>
        <meshStandardMaterial roughness={0.8} flatShading />
      </instancedMesh>
    </group>
  );
}

/** The pole. It turns in time once the shop has its rhythm back. */
const Extra: StopSet['Extra'] = (props) => (
  <>
    {props.show?.hair && <Customer plan={props.plan} show={props.show.hair} />}
    <Pole {...props} />
  </>
);
const Pole: NonNullable<StopSet['Extra']> = ({ plan: { tall }, done, step }) => {
  const made = useMemo(
    () => ({
      frame: model((k) => {
        for (const y of [0, 1.02]) k.cyl(0.13, 0.13, 0.09, BRASS, [0, y, 0], undefined, 16);
        k.add(new THREE.SphereGeometry(0.09, 12, 8), BRASS, [0, 1.17, 0]);
        k.box(0.08, 0.08, 0.2, BRASS, [0, 0.5, -0.12]);
      }),
      stripes: model((k) => {
        k.cyl(0.095, 0.095, 0.94, CREAM, [0, 0.08, 0], undefined, 16);
        for (let i = 0; i < 40; i++) {
          const a = i * 0.52;
          k.box(0.055, 0.07, 0.012, Math.floor(i / 2) % 2 ? RED : NAVY, [Math.sin(a) * 0.095, 0.1 + i * 0.0215, Math.cos(a) * 0.095], [0, a, 0]);
        }
      }),
    }),
    [],
  );
  useEffect(() => () => [made.frame, made.stripes].forEach((g) => g.lit.dispose()), [made]);
  const turning = useRef<THREE.Mesh>(null!);
  useFrame((_, dt) => {
    // Slow until the shop has its rhythm back; then half a turn a bar.
    if (!reducedMotion()) turning.current.rotation.y += Math.min(dt, 0.1) * (done ? Math.PI / (step * 8) : 0.25);
  });
  const at = tall ? [-1.3, 1.28, 0.72] : [-0.27, 1.45, 0.95];
  return (
    <group position={[at[0]!, at[1]!, 0.2]} scale={at[2]}>
      <mesh geometry={made.frame.lit}>
        <meshStandardMaterial vertexColors flatShading roughness={0.4} />
      </mesh>
      <mesh ref={turning} geometry={made.stripes.lit}>
        <meshStandardMaterial vertexColors roughness={0.5} />
      </mesh>
    </group>
  );
};

export const barbershop: StopSet = { furnish, things, Extra, plan, light: 'rosy' };

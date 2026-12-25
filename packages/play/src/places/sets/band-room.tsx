import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { between, planOf, type RoomPlan } from '../plan';
import { RoomKit } from './craft';
import { cut, dice, disc, made, measure, model, picture, rod, shell, sides, type Show, type StopSet } from './kit';

type V3 = [number, number, number];
const [CREAM, GREEN, GREEN_DARK, BOARD, CHALK, BRASS, BRASS_DARK, WOOD, WOOD_DARK, INK, RED, BLUE, STEEL] = ['#f6e8c4', '#5a9a74', '#2f6a50', '#23483f', '#e6f0e4', '#e6b64a', '#c9953a', '#c98f58', '#8a5a38', '#2b2836', '#d8503c', '#3d6fa8', '#c3c9ce'] as const;

const plan = planOf(
  { pegs: [[-0.5, 2.16], [0.86, 2.5], [0.02, 3.02]], cell: [0.8, 0.84], size: 1.24, out: 0.16, counter: { x: -0.7, width: 0.8 }, keeper: [-0.66, 0.95], you: [0.74, 1.5], walls: [-2, 2], view: between(-1.3, 1.36, 0, 3.72), eye: [-0.03, 0.05] },
  { pegs: [[0.72, 1.4], [2.4, 1.72], [1.3, 2.4]], cell: [1, 0.98], size: 1.44, out: 0.16, counter: { x: -1.1, width: 0.9 }, keeper: [-1.05, 0.95], you: [-2.35, 1.5], view: between(-2.95, 3, 0, 2.95), eye: [-0.05, 0.05] },
);
/** The board and its five lines. */
function stave({ pegs, tall }: RoomPlan) {
  const gap = tall ? 0.24 : 0.26;
  const mid = pegs[1]![1] - 0.02;
  return { gap, mid, from: tall ? -1.62 : -0.72, to: tall ? 1.7 : 3.1, low: mid - gap * 2.75, high: mid + gap * 2.85 };
}

/** A sousaphone on its stand, or most of one. */
function horn(k: PropKit, [x, y, z]: V3, s: number, turn = 0) {
  k.at(x, y, z, turn, s);
  k.add(new THREE.TorusGeometry(0.34, 0.052, 8, 24), BRASS, [0, 0.5, 0]);
  k.add(new THREE.TorusGeometry(0.25, 0.034, 7, 20), BRASS_DARK, [0.02, 0.47, 0.08]);
  k.add(rod([[0.34, 0.5, 0], [0.38, 0.8, -0.02], [0.28, 1.06, 0.0], [0.16, 1.16, 0.08]], 0.062, 0.5, false, 9), BRASS);
  k.add(new THREE.CylinderGeometry(0.34, 0.075, 0.26, 18, 1, true).rotateX(Math.PI / 2 - 0.25), BRASS, [0.08, 1.2, 0.2]);
  k.add(new THREE.CylinderGeometry(0.31, 0.1, 0.2, 18).rotateX(Math.PI / 2 - 0.25), BRASS_DARK, [0.08, 1.2, 0.18]);
  k.add(new THREE.TorusGeometry(0.34, 0.018, 6, 22).rotateX(-0.25), '#f4d488', [0.08, 1.232, 0.325]);
  for (let i = 0; i < 3; i++) {
    k.cyl(0.034, 0.034, 0.17, STEEL, [-0.1 + i * 0.085, 0.42, 0.14], undefined, 9);
    k.cyl(0.026, 0.026, 0.03, CREAM, [-0.1 + i * 0.085, 0.6, 0.14], undefined, 9);
  }
  k.at(0, 0, 0);
}
/** A chair with its back to the wall, and what was left on it. */
function chair(k: PropKit, x: number, y: number, z: number, color: string, turn = 0) {
  k.at(x, y, z, turn);
  k.box(0.38, 0.035, 0.36, color, [0, 0.4, 0]);
  k.box(0.38, 0.24, 0.035, color, [0, 0.56, -0.17], [-0.1, 0, 0]);
  for (const s of [-1, 1]) {
    k.box(0.022, 0.8, 0.022, STEEL, [s * 0.17, 0, -0.18], [-0.05, 0, 0]);
    k.box(0.022, 0.4, 0.022, STEEL, [s * 0.17, 0, 0.16]);
  }
  k.at(0, 0, 0);
}
function stand(k: PropKit, x: number, y: number, z: number, turn = 0) {
  k.at(x, y, z, turn);
  for (const i of [0, 1, 2]) k.box(0.02, 0.02, 0.24, INK, [Math.sin(i * 2.1) * 0.1, 0.02, Math.cos(i * 2.1) * 0.1], [0.12, i * 2.1, 0]);
  k.box(0.02, 0.72, 0.02, INK, [0, 0.03, 0]);
  k.box(0.42, 0.28, 0.02, INK, [0, 0.72, 0.02], [-0.3, 0, 0]);
  for (const s of [-1, 1]) k.box(0.17, 0.22, 0.008, CREAM, [s * 0.092, 0.755, 0.026], [-0.3, 0, s * 0.03]);
  k.at(0, 0, 0);
}

/** The wall is a line of music: three things sit on its stave where notes would. Steps go up to it, with a place for everyone. */
const furnish: StopSet['furnish'] = (plan) => {
  const [solid, calm] = [new RoomKit(), new RoomKit()];
  const m = measure(plan);
  const { room, middle, top, tall } = m;
  const pick = dice(17);
  shell(calm, m, { wall: CREAM, side: '#f0dfb4', ceiling: '#f8f0dc', trim: GREEN_DARK, grout: '#b4875a', tile: (i, j) => ['#d9a468', '#cf9a5e', '#e0ae74'][(i * 5 + j * 3 + pick(2)) % 3]!, tiles: 0.24, laid: 'boards', lamps: null });
  calm.box(room, 0.98, 0.03, GREEN, [middle, 0.16, -0.05]);
  calm.box(room, 0.06, 0.07, GREEN_DARK, [middle, 1.12, -0.04]);

  // The board, a ledge for chalk, a clef somebody practised, and a stem and a tail for each note.
  const b = stave(plan);
  const [bw, bm] = [b.to - b.from, (b.to + b.from) / 2];
  calm.box(bw, b.high - b.low, 0.04, BOARD, [bm, b.low, -0.02]);
  for (const y of [b.low - 0.06, b.high]) solid.box(bw + 0.16, 0.075, 0.09, WOOD, [bm, y, 0.02]);
  for (const x of [b.from - 0.04, b.to + 0.04]) solid.box(0.08, b.high - b.low, 0.08, WOOD, [x, b.low, 0.015]);
  solid.box(bw, 0.03, 0.14, WOOD_DARK, [bm, b.low - 0.07, 0.09]);
  for (let i = 0; i < 6; i++) calm.box(0.1, 0.022, 0.022, [CHALK, '#f0c75a', '#e88a9a'][i % 3]!, [b.from + 0.5 + i * 0.36 + (i % 2) * 0.1, b.low - 0.04, 0.12], [0, i, 0]);
  for (let i = -2; i <= 2; i++) calm.add(new THREE.CylinderGeometry(0.014, 0.014, bw - 0.16, 7).rotateZ(Math.PI / 2), BRASS, [bm, b.mid + i * b.gap, 0.045]);
  const [cx, g] = [b.from + (tall ? 0.3 : 0.3), b.gap];
  calm.add(rod(([[0.02, -1.2], [-0.1, -1.6], [0.06, -1.95], [0.22, -1.6], [0.02, 1.5], [0.2, 2.3], [0.34, 1.6], [-0.1, 0.4], [-0.42, -0.5], [0.0, -1.1], [0.42, -0.6], [0.1, 0.0], [-0.14, -0.6]] as const).map(([x, y]): V3 => [cx + x * g * 1.5, b.mid + y * g, 0.05]), 0.023, 0.5), CHALK);
  if (tall) calm.box(0.02, b.gap * 4, 0.01, CHALK, [b.to - 0.12, b.mid - b.gap * 2, 0.02]);
  else {
    for (const x of [b.to - 0.16, b.to - 0.1]) calm.box(x > b.to - 0.13 ? 0.035 : 0.014, b.gap * 4, 0.01, CHALK, [x, b.mid - b.gap * 2, 0.02]);
    // What they have won, and the gap where one cup was.
    calm.box(1.7, 1.24, 0.06, WOOD_DARK, [-1.9, 1.5, -0.02]);
    calm.box(1.58, 1.12, 0.02, '#ffe9b0', [-1.9, 1.56, 0.015], undefined, 0.95);
    for (const s of [-1, 1]) calm.box(0.07, 1.24, 0.34, WOOD, [-1.9 + s * 0.85, 1.5, 0.14]);
    for (const y of [1.48, 2.04, 2.7]) calm.box(1.76, 0.06, 0.36, WOOD, [-1.9, y, 0.14]);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const [x, y] = [-2.52 + i * 0.41, 1.54 + r * 0.56];
      if (r && i === 2) {
        // A ring in the dust.
        calm.cyl(0.11, 0.11, 0.006, '#a87848', [x, y, 0.16], undefined, 16);
        calm.box(0.2, 0.06, 0.01, CREAM, [x, y - 0.045, 0.325]);
        continue;
      }
      const s = 0.84 + ((i * 5 + r * 3) % 4) * 0.1;
      calm.cyl(0.075, 0.09, 0.07, INK, [x, y, 0.16], undefined, 12);
      calm.cyl(0.02, 0.05, 0.09 * s, BRASS, [x, y + 0.07, 0.16], undefined, 10);
      calm.cyl(0.115 * s, 0.05, 0.17 * s, BRASS, [x, y + 0.07 + 0.09 * s, 0.16], undefined, 14);
      for (const e of [-1, 1]) calm.add(new THREE.TorusGeometry(0.045 * s, 0.012, 5, 12), BRASS, [x + e * 0.115 * s, y + 0.07 + 0.19 * s, 0.16]);
      if (i % 2) calm.add(cut([[-0.03, 0], [0.03, 0], [0.045, -0.13], [0, -0.09], [-0.045, -0.13]], 0.008, 0.001), [RED, BLUE][r]!, [x, y + 0.2, 0.26]);
    }
  }

  // Steps the width of the room, carpeted; chairs and stands going up them, one place empty.
  const steps: [y: number, z: number, d: number][] = tall ? [[0.2, 0.72, 0.62], [0.42, 0.24, 0.62]] : [[0.18, 0.74, 0.62], [0.38, 0.26, 0.62]];
  for (const [i, [y, z, d]] of steps.entries()) {
    calm.box(room - 0.1, y, d, WOOD, [middle, 0, z - d / 2 + 0.24]);
    calm.box(room - 0.1, 0.02, d, i ? '#7a3f4a' : '#8a4a54', [middle, y, z - d / 2 + 0.24]);
    calm.box(room - 0.1, 0.035, 0.04, BRASS, [middle, y - 0.01, z + 0.25]);
  }
  const seats = tall ? [-1.55, -0.12, 0.42, 1.5] : [-0.35, 0.35, 1.05, 1.75, 2.45, 3.1];
  for (const [i, x] of seats.entries()) {
    chair(solid, x, 0.42, 0.12, [RED, BLUE, '#f0b83a', '#3f8a6a'][i % 4]!, ((i * 7) % 5 - 2) * 0.06);
    if (!tall && i % 2) stand(solid, x - 0.34, 0.2, 0.62, 0.2);
  }
  if (tall) {
    stand(solid, 0.12, 0, 1.22, 0.1);
    horn(solid, [1.5, 0.44, 0.22], 0.9, -0.35);
  } else {
    horn(solid, [2.72, 0.2, 0.9], 1.02, -0.4);
    horn(solid, [0.05, 0.2, 0.86], 0.74, 0.3);
    // A cello, asleep on its side.
    for (const [y, r] of [[0.2, 0.2], [0.5, 0.15]] as const) solid.add(new THREE.CylinderGeometry(r, r, 0.13, 16).rotateX(Math.PI / 2 - 0.2), '#a8502c', [1.42, 0.2 + y, 0.84]);
    solid.box(0.045, 0.5, 0.04, WOOD_DARK, [1.42, 0.78, 0.86], [-0.2, 0, 0]);
    for (const s of [-1, 1]) solid.box(0.014, 0.12, 0.01, INK, [1.42 + s * 0.09, 0.44, 0.94], [-0.2, 0, s * 0.1]);
    // Her podium.
    solid.box(1, 0.1, 0.6, WOOD_DARK, [plan.keeper[0], -0.02, plan.keeper[1]]);
  }

  // Sides: tall windows with the sun in them on the left; lockers for cases on the right.
  sides(calm, m, (at, left) => {
    calm.box(16, 0.98, 0.03, GREEN, [at(8), 0.16, 0]);
    calm.box(16, 0.06, 0.07, GREEN_DARK, [at(8), 1.12, 0.01]);
    for (let i = 0; i < 6; i++) {
      const x = at(1.15 + i * 1.75);
      if (left) {
        calm.box(1.24, 1.9, 0.02, '#fff2c0', [x, 1.32, 0.0], undefined, 1.25);
        calm.box(1.24, 0.5, 0.02, '#c8dca0', [x, 1.32, 0.004], undefined, 1.1);
        for (const dx of [-0.62, 0, 0.62]) calm.box(0.07, 1.96, 0.1, '#fffaf0', [x + dx, 1.3, 0.04]);
        for (const y of [1.28, 1.94, 2.58, 3.2]) calm.box(1.34, 0.06, 0.1, '#fffaf0', [x, y, 0.04]);
        calm.box(1.44, 0.06, 0.26, '#fffaf0', [x, 1.24, 0.1]);
      } else {
        for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) {
          const [lx, ly] = [x - 0.42 + c * 0.84, 0.04 + r * 0.76];
          calm.box(0.82, 0.74, 0.46, WOOD_DARK, [lx, ly, 0.22]);
          calm.box(0.72, 0.64, 0.02, '#5a3a28', [lx, ly + 0.05, 0.452]);
          // Cases: small round ones, long ones, a case the shape of nothing on earth.
          const c2 = [INK, '#4a3a34', '#33405a', '#5a2a34'][pick(4)]!;
          if ((c + r + i) % 3 === 0) for (const [dx, rr] of [[-0.14, 0.17], [0.12, 0.13]] as const) disc(calm, rr, 0.08, c2, [lx + dx, ly + 0.24, 0.46], 16);
          else calm.box(0.56, 0.2 + pick(3) * 0.09, 0.1, c2, [lx, ly + 0.06, 0.5]);
          calm.box(0.12, 0.035, 0.03, BRASS, [lx, ly + 0.22, 0.555]);
          calm.box(0.2, 0.06, 0.012, CREAM, [lx, ly + 0.66, 0.466]);
        }
        picture(calm, x, 2.52, 0.9, 0.6, WOOD_DARK, '#e6d6b4', Array.from({ length: 6 }, (_, n): [number, number, number, number, string] => [-0.38 + n * 0.15, 0.1, 0.11, 0.5, [RED, BLUE, GREEN_DARK][n % 3]!]), 0.03);
      }
    }
  });
  // Sun on the floor, in panes.
  const [rx, rz] = plan.rug;
  for (let i = 0; i < 2; i++) for (let c = 0; c < 2; c++) calm.box(0.5, 0.004, 0.9, '#ffe6a0', [rx - 0.9 + i * 1.25 + c * 0.56, 0.002, rz - 1.2 + i * 0.3 + c * 0.05], [0, 0.35, 0]);
  // A globe of a lamp or two.
  for (const x of tall ? [0.4] : [-1.9, 1.5]) {
    calm.box(0.02, 0.34, 0.02, BRASS_DARK, [x, top - 0.34, 1.2]);
    calm.add(new THREE.SphereGeometry(0.16, 14, 10), '#fff6dc', [x, top - 0.44, 1.2], undefined, 1.2);
  }
  // A bucket of sticks by the door, and a metronome on her desk: a crate.
  const kx = tall ? 0.06 : -1.72;
  solid.cyl(0.15, 0.12, 0.28, BLUE, [kx, 0, 1.62], undefined, 14);
  for (let i = 0; i < 7; i++) solid.cyl(0.012, 0.015, 0.4, i % 3 ? '#e8c89a' : WOOD, [kx + Math.cos(i) * 0.06, 0.14, 1.62 + Math.sin(i) * 0.06], [Math.sin(i * 2) * 0.24, 0, Math.cos(i * 2) * 0.24], 6);
  return made(solid, calm);
};

const things: StopSet['things'] = {
  drum: {
    body(k) {
      k.add(new THREE.CylinderGeometry(0.265, 0.265, 0.2, 26).rotateX(Math.PI / 2), RED, [0, 0.27, -0.01]);
      for (const z of [-0.1, 0.08]) k.add(new THREE.TorusGeometry(0.265, 0.024, 7, 28), CREAM, [0, 0.27, z]);
      k.add(new THREE.CylinderGeometry(0.245, 0.245, 0.012, 28).rotateX(Math.PI / 2), '#fff8e8', [0, 0.27, 0.095]);
      k.add(cut(Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.055 : 0.13), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.055 : 0.13)]), 0.01, 0.002), GREEN_DARK, [0, 0.27, 0.1]);
      for (let i = 0; i < 8; i++) k.box(0.02, 0.07, 0.03, BRASS, [Math.sin((i * Math.PI) / 4) * 0.285, 0.235 + Math.cos((i * Math.PI) / 4) * 0.285, 0.08], [0, 0, (-i * Math.PI) / 4]);
    },
    part: {
      at: [0.25, 0.06, 0.16],
      swing: [0, 0, -0.05],
      turn: [0, 0, 0.45],
      draw(k) {
        k.cyl(0.013, 0.016, 0.24, '#e8c89a', [0.02, -0.1, 0], [0, 0, 0.6], 8);
        k.add(new THREE.SphereGeometry(0.062, 12, 9), CREAM, [-0.13, 0.11, 0]);
      },
    },
  },
  tambourine: {
    body: (k) => disc(k, 0.024, 0.06, BRASS, [0, 0.5, -0.05], 8),
    part: {
      at: [0, 0.27, 0.02],
      turn: [0, 0.5, 0.35],
      draw(k) {
        k.add(new THREE.CylinderGeometry(0.235, 0.235, 0.085, 28, 1, true).rotateX(Math.PI / 2), WOOD);
        k.add(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 28).rotateX(Math.PI / 2), '#fff3dc', [0, 0, 0.022]);
        k.add(new THREE.TorusGeometry(0.228, 0.014, 6, 28), WOOD_DARK, [0, 0, 0.044]);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          for (const z of [-0.016, 0.016]) k.add(new THREE.CylinderGeometry(0.056, 0.056, 0.009, 14).rotateX(Math.PI / 2), BRASS, [Math.cos(a) * 0.245, Math.sin(a) * 0.245, z]);
        }
        for (let i = 0; i < 5; i++) k.box(0.026, 0.13, 0.01, [RED, BLUE, '#f0c040'][i % 3]!, [-0.05 + i * 0.026, -0.36 + (i % 2) * 0.02, 0.01], [0, 0, (i - 2) * 0.12]);
      },
    },
  },
  triangle: {
    body: (k) => (disc(k, 0.024, 0.06, BRASS, [0, 0.55, -0.05], 8), k.box(0.008, 0.08, 0.008, INK, [0, 0.48, 0])),
    part: {
      at: [0, 0.5, 0],
      turn: [0, 0, 0.2],
      draw(k) {
        k.add(rod([[0.2, -0.44, 0], [0, -0.44, 0], [-0.2, -0.44, 0], [-0.25, -0.41, 0], [-0.13, -0.2, 0], [0, 0, 0], [0.13, -0.2, 0], [0.24, -0.38, 0]], 0.024, 0.12, false, 9), '#dfe4ea');
        k.cyl(0.013, 0.013, 0.34, STEEL, [0.12, -0.36, 0.06], [0, 0, 0.75], 8);
        k.cyl(0.026, 0.026, 0.1, RED, [0.19, -0.42, 0.06], [0, 0, 0.75], 10);
      },
    },
  },
};

/** A metronome that has never stopped, and notes that get up and dance along the stave once the class is together. */
/** Chalk that comes off your hand, the way round drawn faintly on the board, and a ring round the beat it goes to next. */
const DUST = 90;
function Chalk({ plan, show }: { plan: RoomPlan; show: NonNullable<Show['chalk']> }) {
  const z = (plan.out ?? 0) + 0.3;
  const way = useMemo(() => model((k) => {
    // Dashes from each to the next, bowed outwards, as somebody draws it on a board.
    const [cx, cy] = [0, 1].map((a) => plan.pegs.reduce((sum, p) => sum + p[a]!, 0) / 3) as [number, number];
    plan.pegs.forEach(([ax, ay], i) => {
      const [bx, by] = plan.pegs[(i + 1) % 3]!;
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      const out = 0.24;
      const [qx, qy] = [mx + (mx - cx) * out, my + (my - cy) * out];
      const at = (t: number): [number, number] => [(1 - t) ** 2 * ax + 2 * t * (1 - t) * qx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * qy + t * t * by];
      for (let n = 0; n < 7; n++) {
        const [[x0, y0], [x1, y1]] = [at(0.29 + n * 0.062), at(0.29 + n * 0.062 + 0.034)];
        k.box(Math.hypot(x1 - x0, y1 - y0), 0.022, 0.01, CHALK, [(x0 + x1) / 2, (y0 + y1) / 2 - 0.011, 0.075], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
        if (n === 6) for (const s of [-1, 1]) k.box(0.1, 0.022, 0.01, CHALK, [x1 - Math.cos(Math.atan2(y1 - y0, x1 - x0) + s * 0.6) * 0.045, y1 - Math.sin(Math.atan2(y1 - y0, x1 - x0) + s * 0.6) * 0.045 - 0.011, 0.075], [0, 0, Math.atan2(y1 - y0, x1 - x0) + s * 0.6]);
      }
    });
  }), [plan]);
  useEffect(() => () => way.lit.dispose(), [way]);
  const [dust, ring] = [useRef<THREE.InstancedMesh>(null!), useRef<THREE.Mesh>(null!)];
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }) => {
    const { trail, next } = show.current;
    const now = performance.now() / 1000;
    for (let i = 0; i < DUST; i++) {
      const p = trail[trail.length - 1 - i];
      const age = p ? Math.max(0, now - p.at) : 1;
      const s = Math.max(0, 1 - age / 0.8) * 0.032;
      m4.makeScale(s, s, s * 0.4).setPosition(p?.x ?? 0, (p?.y ?? 0) - age * age * 0.12, z);
      dust.current.setMatrixAt(i, m4);
    }
    dust.current.instanceMatrix.needsUpdate = true;
    const [x, y] = plan.pegs[next]!;
    ring.current.position.set(x, y, z - 0.1);
    ring.current.scale.setScalar(Math.min(...plan.cell) * (0.47 + (reducedMotion() ? 0 : 0.025 * Math.sin(clock.elapsedTime * 6))));
  });
  return (
    <>
      <mesh geometry={way.lit}><meshBasicMaterial vertexColors transparent opacity={0.75} /></mesh>
      <instancedMesh ref={dust} args={[undefined, undefined, DUST]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#fffdf2" />
      </instancedMesh>
      <mesh ref={ring}><torusGeometry args={[1, 0.035, 6, 40]} /><meshBasicMaterial color="#f7c948" /></mesh>
    </>
  );
}

const Extra: StopSet['Extra'] = ({ plan, step, done, show }) => {
  const b = stave(plan);
  const parts = useMemo(() => ({
    box: model((k) => {
      k.add(new THREE.CylinderGeometry(0.06, 0.13, 0.34, 4).rotateY(Math.PI / 4).translate(0, 0.17, 0), WOOD_DARK);
      k.box(0.21, 0.035, 0.21, WOOD, [0, 0, 0]);
      k.box(0.06, 0.24, 0.008, CREAM, [0, 0.06, 0.082], [-0.13, 0, 0]);
      k.box(0.36, 0.7, 0.3, GREEN, [0, -0.7, 0]);
      k.box(0.42, 0.04, 0.36, WOOD, [0, -0.04, 0]);
      for (const y of [-0.62, -0.38]) k.box(0.28, 0.2, 0.02, GREEN_DARK, [0, y, 0.152]);
    }),
    arm: model((k) => (k.box(0.011, 0.3, 0.011, STEEL, [0, 0, 0]), k.box(0.05, 0.05, 0.022, BRASS, [0, 0.18, 0]))),
    note: model((k) => {
      k.add(new THREE.SphereGeometry(0.055, 10, 7).scale(1.25, 0.86, 0.5), CHALK, undefined, [0, 0, 0.35]);
      k.box(0.014, 0.24, 0.012, CHALK, [0.055, 0.02, 0]);
      k.box(0.075, 0.04, 0.012, CHALK, [0.09, 0.21, 0], [0, 0, -0.5]);
    }),
  }), []);
  useEffect(() => () => Object.values(parts).forEach((g) => g.lit.dispose()), [parts]);
  const arm = useRef<THREE.Group>(null!);
  const notes = useRef<(THREE.Group | null)[]>([]);
  const n = plan.tall ? 5 : 8;
  useFrame(({ clock }) => {
    if (reducedMotion()) return;
    const t = clock.elapsedTime / step / 2;
    arm.current.rotation.z = Math.sin(t * Math.PI) * 0.42;
    notes.current.forEach((g, i) => {
      if (!g) return;
      const along = ((i + t * 0.25) % n) / n;
      g.position.set(b.from + 0.7 + along * (b.to - b.from - 0.95), b.high + 0.24 + Math.abs(Math.sin((t + i * 0.5) * Math.PI)) * 0.09, 0.06);
      g.rotation.z = Math.sin((t + i) * Math.PI) * 0.16;
    });
  });
  const paint = <meshStandardMaterial vertexColors flatShading roughness={0.75} />;
  return (
    <>
      {show?.chalk && <Chalk plan={plan} show={show.chalk} />}
      <group position={plan.tall ? [-1.32, 0.78, 1.25] : [-0.32, 0.86, 1.2]}>
        <mesh geometry={parts.box.lit} castShadow receiveShadow>{paint}</mesh>
        <group ref={arm} position={[0, 0.08, 0.1]}><mesh geometry={parts.arm.lit}>{paint}</mesh></group>
      </group>
      {done && Array.from({ length: n }, (_, i) => (
        <group key={i} ref={(g) => void (notes.current[i] = g)} position={[b.from + 0.7 + (i / n) * (b.to - b.from - 0.95), b.high + 0.24, 0.06]}>
          <mesh geometry={parts.note.lit}><meshStandardMaterial vertexColors flatShading color={GREEN} /></mesh>
        </group>
      ))}
    </>
  );
};

export const bandRoom: StopSet = { furnish, things, Extra, plan, light: 'school' };

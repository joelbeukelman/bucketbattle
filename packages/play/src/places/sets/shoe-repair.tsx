import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import { between, planOf } from '../plan';
import type { PropKit } from '../../scene/props';
import { RoomKit } from './craft';
import { dice, dots, measure, model, shell, type StopSet } from './kit';

const [GREEN_DARK, CREAM, BRASS, WOOD, WOOD_DARK, STEEL, INK, OXBLOOD, TAN] = ['#27402f', '#f6efe0', '#c9953a', '#a8693a', '#5f3b26', '#aeb6bf', '#2b2836', '#8a3427', '#c98a4a'] as const;
const LEATHERS = [OXBLOOD, INK, TAN, '#6b4128', '#3d5f9a', '#d8433a', '#e3c9a0'];

/** A cut-out with thickness and its edges taken off, in the middle of z. */
function slab(points: [number, number][], depth: number, s = 1, edge = 0.012) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * s, y * s)));
  return new THREE.ExtrudeGeometry(shape, { depth: depth * s - edge * 2, bevelThickness: edge, bevelSize: edge * 0.8, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, -(depth * s) / 2 + edge);
}
/** A shoe from the side, toe to +x, standing on y; `tall` goes from a slipper (0.16) to a boot (0.42). */
export function shoe(k: PropKit, [x, y, z]: [number, number, number], s: number, color: string, { sole = WOOD_DARK, tall = 0.17, laces = CREAM, turn = 0 }: { sole?: string; tall?: number; laces?: string | null; turn?: number } = {}) {
  const put = (g: THREE.BufferGeometry, c: string) => k.add(g.rotateY(turn), c, [x, y, z]);
  put(slab([[-0.2, 0.05], [-0.2, 0], [-0.09, 0], [-0.08, 0.028], [0, 0.024], [0.03, 0], [0.2, 0], [0.245, 0.03], [0.245, 0.05]], 0.17, s, 0.008), sole);
  put(slab([[-0.19, 0.05], [-0.205, tall], [-0.05, tall], [-0.02, Math.min(tall, 0.2)], [0.08, 0.155], [0.18, 0.14], [0.235, 0.1], [0.235, 0.05]], 0.155, s), color);
  // The cuff, the toe cap's seam, and laces across the tongue.
  put(slab([[-0.212, tall - 0.028], [-0.212, tall + 0.008], [-0.04, tall + 0.008], [-0.04, tall - 0.028]], 0.17, s, 0.006), sole);
  put(slab([[0.125, 0.05], [0.115, 0.153], [0.128, 0.152], [0.138, 0.05]], 0.165, s, 0.004), sole);
  if (laces) for (let i = 0; i < (tall > 0.3 ? 4 : 2); i++) put(new THREE.BoxGeometry(0.05 * s, 0.014 * s, 0.17 * s).translate((0.045 - i * 0.03) * s, (0.172 + i * (tall > 0.3 ? 0.055 : 0.02)) * s, 0), laces);
}

const plan = planOf(
  { pegs: [[-0.59, 2.36], [0.59, 2.36]], cell: [1.16, 1.12], size: 1.6, counter: { x: -0.62, width: 1.2 }, keeper: [-0.66, 0.46], you: [0.72, 1.05], walls: [-1.55, 1.55], view: between(-1.22, 1.22, 0, 3.08), eye: [-0.07, -0.02] },
  { pegs: [[0.72, 1.72], [2.2, 1.72]], cell: [1.44, 1.42], size: 1.95, counter: { x: -1.25, width: 1.35 }, keeper: [-1.3, 0.46], you: [-2.4, 1.05], walls: [-3.3, 3.3], view: between(-2.9, 3.05, 0, 2.66), eye: [-0.09, -0.01] },
);

/** A den: one wall of pigeonholes from the floor to the beams, every shoe in the street in it, and one lamp over the bench. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, room, middle, top, tall } = m;
  const pick = dice(23);
  shell(calm, m, { wall: '#6b452c', side: '#4d6a50', ceiling: '#4a3022', trim: WOOD_DARK, grout: '#2a1c14', tile: () => ['#9a643c', '#8a5732', '#a87246', '#93603a'][pick(4)]!, tiles: 0.26, laid: 'boards', lamps: null });
  for (let i = 0; i < 8; i++) calm.box(room, 0.16, 0.18, '#3a261a', [middle, top - 0.16, 0.9 + i * 1.5]);

  // Two arches, lit: a pair that is ready.
  const [cw, ch] = plan.cell;
  const size = plan.size ?? 1;
  const [aw, foot] = [cw * 0.86, 0.29 * size];
  const arches = plan.pegs.map(([x, y]) => [x, y - foot, ch * 0.88] as const);
  for (const [x, y, h] of arches) {
    const r = aw / 2;
    const side = h - r;
    const arch = (rr: number, s: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-rr, 0).lineTo(rr, 0).lineTo(rr, s).absarc(0, s, rr, 0, Math.PI, false).lineTo(-rr, 0);
      return shape;
    };
    calm.add(new THREE.ShapeGeometry(arch(r, side), 14), '#ffdf9c', [x, y, 0.0], undefined, 0.95);
    const rim = arch(r + 0.075, side);
    rim.holes.push(arch(r, side));
    calm.add(new THREE.ExtrudeGeometry(rim, { depth: 0.3, bevelEnabled: false, curveSegments: 14 }), WOOD, [x, y, -0.02]);
    calm.box(aw + 0.2, 0.06, 0.42, BRASS, [x, y - 0.05, 0.12]);
    // Which foot, painted on the back of it, over the toe.
    const isLeft = x === arches[0]![0];
    for (const [dx, dy] of dots(isLeft ? 'L' : 'R', x + (isLeft ? -0.2 : 0.2) * aw, y + h * 0.63, h * 0.052)) calm.box(h * 0.052, h * 0.052, 0.004, isLeft ? '#a8402f' : '#3d6fb5', [dx, dy - h * 0.025, 0.006], undefined, 0.95);
    calm.box(0.12, 0.16, 0.06, BRASS, [x, y + h - 0.03, 0.27]);
  }
  // The pigeonholes, wherever there is no arch: shoes, boxes, reels, lasts. Never twice the same.
  const [w, h] = [0.44, 0.4];
  const [columns, rows] = [Math.floor(room / w), Math.floor((top - 0.2) / h)];
  const start = middle - (columns * w) / 2;
  for (let c = 0; c < columns; c++)
    for (let r = 0; r < rows; r++) {
      const [x, y] = [start + (c + 0.5) * w, 0.12 + r * h];
      if (arches.some(([ax, ay, ah]) => Math.abs(x - ax) < aw / 2 + w * 0.42 && y + h > ay - 0.06 && y < ay + ah + 0.02)) continue;
      calm.box(w, 0.035, 0.24, WOOD, [x, y - 0.035, 0.05]);
      for (const s of [-1, 1]) calm.box(0.03, h, 0.24, WOOD, [x + (s * w) / 2, y - 0.02, 0.05]);
      calm.box(w, h, 0.01, ['#3f2a1c', '#4a3122', '#38251a'][pick(3)]!, [x, y, -0.05]);
      const what = pick(9);
      // The clock and the dancing pair have their own holes.
      if (tall ? (Math.abs(x) < 0.3 && y > 0.8 && y < 1.7) || (x > 0.6 && y > 1.3 && y < 1.8) : (Math.abs(x + 1.95) < 0.4 && y > 1.2 && y < 2.3) || (Math.abs(x - plan.counter.x) < 0.45 && y > 1.7 && y < 2.3)) continue;
      if (what < 5) {
        shoe(calm, [x, y, 0.07], 0.76, LEATHERS[pick(7)]!, { tall: pick(3) ? 0.18 : 0.34, laces: null });
        calm.box(0.07, 0.1, 0.006, CREAM, [x + 0.12, y - 0.1, 0.176], [0, 0, (pick(5) - 2) * 0.09]);
      } else if (what === 5) for (const i of [0, 1]) {
        calm.box(0.34, 0.13, 0.2, ['#c9b48a', OXBLOOD, '#7a8f6a'][pick(3)]!, [x + i * 0.02, y + i * 0.135, 0.05]);
        calm.box(0.12, 0.05, 0.006, CREAM, [x - 0.06, y + 0.04 + i * 0.135, 0.153]);
      }
      else if (what === 6) for (let i = 0; i < 4; i++) calm.cyl(0.04, 0.04, 0.12 + (i % 2) * 0.05, ['#d8433a', TAN, '#3d5f9a', '#e6b64a'][i]!, [x - 0.14 + i * 0.093, y, 0.08], undefined, 10);
      else if (what === 7) shoe(calm, [x, y, 0.07], 0.72, '#d9b48a', { sole: '#d9b48a', laces: null, tall: 0.24 });
      else for (let i = 0; i < 3; i++) calm.add(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10).rotateX(Math.PI / 2), LEATHERS[(i + r) % 7]!, [x - 0.1 + (i % 2) * 0.12 + Math.floor(i / 2) * 0.05, y + 0.055 + Math.floor(i / 2) * 0.09, 0.05]);
    }

  // The sides: hides over rails on the left; belts and boot trees on the right.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    calm.box(12, 1.1, 0.04, GREEN_DARK, [s * 6, 0, 0.02]);
    calm.box(12, 0.06, 0.09, WOOD_DARK, [s * 6, 1.1, 0.04]);
    for (let i = 0; i < 7; i++) {
      const at = s * (1 + i * 1.12);
      if (turn > 0) {
        calm.cyl(0.03, 0.03, 1, WOOD, [at - 0.5, 2.72, 0.24], [0, 0, -Math.PI / 2], 8);
        for (const [n, d] of [-0.22, 0.2].entries()) {
          const hide = slab([[-0.17, 0], [-0.22, -0.5], [-0.3, -0.62], [-0.18, -0.72], [-0.1, -1.0], [0.02, -0.92], [0.12, -1.06], [0.19, -0.74], [0.3, -0.66], [0.2, -0.5], [0.18, 0]], 0.035, 1.05, 0.006);
          calm.add(hide, [TAN, OXBLOOD, '#6b4128', '#d9b48a', '#3d4f6a'][(i * 2 + n) % 5]!, [at + d, 2.76, 0.24 + n * 0.05], [0, 0, (n - 0.5) * 0.08]);
        }
        for (let b = 0; b < 3; b++) calm.add(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 12).rotateX(Math.PI / 2), LEATHERS[(i + b) % 7]!, [at - 0.24 + b * 0.24, 0.12, 0.38]);
      } else {
        calm.box(1.05, 0.06, 0.05, WOOD_DARK, [at, 2.6, 0.03]);
        for (let b = 0; b < 5; b++) {
          calm.box(0.05, 0.9 + (b % 3) * 0.14, 0.02, LEATHERS[(i * 2 + b) % 7]!, [at - 0.4 + b * 0.2, 1.62 - (b % 3) * 0.14, 0.07], [0, 0, (b % 2) * 0.03]);
          calm.box(0.08, 0.07, 0.03, BRASS, [at - 0.4 + b * 0.2, 2.5, 0.075]);
        }
        calm.box(1.05, 0.05, 0.34, WOOD, [at, 0.5, 0.18]);
        for (const d of [-0.28, 0.26]) shoe(calm, [at + d, 0.55, 0.18], 1, LEATHERS[pick(7)]!, { tall: 0.4 });
      }
    }
  }
  calm.at(0, 0, 0);

  // The bench: a thick old slab on trestles, a vice, a drawer of nails, and the machine he sews on.
  const { x, width: bw } = plan.counter;
  const bz = 0.92;
  solid.box(bw + 0.08, 0.1, 0.52, '#8a5a36', [x, 0.76, bz]);
  for (const s of [-1, 1]) for (const z of [-0.17, 0.17]) solid.box(0.09, 0.78, 0.09, WOOD_DARK, [x + s * (bw / 2 - 0.1), 0, bz + z], [z * 0.35, 0, s * -0.05]);
  solid.box(bw - 0.12, 0.05, 0.36, WOOD, [x, 0.2, bz]);
  solid.box(0.46, 0.13, 0.03, WOOD, [x + bw * 0.22, 0.62, bz + 0.25]);
  solid.add(new THREE.SphereGeometry(0.025, 8, 6), BRASS, [x + bw * 0.22, 0.685, bz + 0.275]);
  // An apron of leather nailed along the front, in tongues.
  for (let i = 0; i < 5; i++) solid.box(0.12, 0.26 + (i % 2) * 0.07, 0.02, [TAN, '#b87a3e'][i % 2]!, [x - bw * 0.42 + i * 0.125, 0.5 - (i % 2) * 0.07, bz + 0.262], [0.05, 0, (i - 2) * 0.03]);
  for (let i = 0; i < 6; i++) solid.add(new THREE.SphereGeometry(0.013, 6, 4), '#e6b64a', [x - bw * 0.44 + i * 0.12, 0.81, bz + 0.27]);
  // Under it, rolls of sole leather and a pair that cannot be saved.
  for (let i = 0; i < 3; i++) solid.add(new THREE.CylinderGeometry(0.075, 0.075, 0.4, 12).rotateX(Math.PI / 2), [TAN, OXBLOOD, '#6b4128'][i]!, [x - bw * 0.3 + i * 0.16, 0.325, bz]);
  shoe(solid, [x + bw * 0.24, 0.25, bz + 0.05], 0.85, '#7a6a5a', { tall: 0.3, laces: null, turn: 0.2 });
  // Hammer, tins of polish, tacks where they fell.
  solid.box(0.28, 0.024, 0.03, WOOD, [x + 0.12, 0.865, bz + 0.17], [0, 0.35, 0]);
  solid.box(0.055, 0.055, 0.12, STEEL, [x - 0.01, 0.862, bz + 0.215], [0, 0.35, 0]);
  for (const i of [0, 1]) solid.cyl(0.055, 0.055, 0.04, [INK, OXBLOOD][i]!, [x + bw / 2 - 0.08, 0.86 + i * 0.041, bz + 0.08], undefined, 14);
  for (let i = 0; i < 9; i++) solid.box(0.008, 0.008, 0.03, '#e6b64a', [x - 0.3 + ((i * 0.37) % 1) * 0.36, 0.862, bz + 0.1 + ((i * 0.61) % 1) * 0.13], [0, i, 0]);
  // Trimmings all over the floor.
  for (let i = 0; i < 18; i++) calm.box(0.05 + (i % 3) * 0.03, 0.01, 0.03, LEATHERS[i % 7]!, [x + (((i * 0.618) % 1) - 0.5) * 1.9, 0.005, 1.3 + ((i * 0.37) % 1) * 0.5], [0, i * 1.9, 0]);
  // A rag rug, every stripe from something worn out.
  const [rx, rz] = [plan.rug[0] - (tall ? 0 : 0.7), plan.rug[1]];
  for (let i = 0; i < 17; i++) calm.box(2.1 + ((i * 7) % 5) * 0.03, 0.022, 0.115, ['#a83a2e', '#d9a050', '#3d5f7a', '#e8d6b0', '#4d7a5a', '#7a4a3a'][(i * 5) % 6]!, [rx + ((i % 3) - 1) * 0.012, 0.002, rz - 0.98 + i * 0.12]);
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) calm.box(0.1, 0.008, 0.02, '#e8d6b0', [rx + s * 1.13, 0.004, rz - 0.98 + i * 0.12]);
  if (!tall) {
    // A ladder on a rail for the top rows, and a throne for the shoeshine.
    for (const s of [-1, 1]) solid.box(0.06, 2.75, 0.06, '#c98a4a', [-0.27 + s * 0.17, 0, 0.42], [-0.09, 0, 0]);
    for (let i = 0; i < 7; i++) solid.box(0.3, 0.035, 0.05, '#c98a4a', [-0.27, 0.3 + i * 0.36, 0.4 - i * 0.032]);
    const tx = 2.15;
    solid.box(1.05, 0.26, 0.86, WOOD_DARK, [tx, 0, 1.15]);
    solid.box(0.92, 0.2, 0.6, WOOD, [tx, 0.26, 1.02]);
    solid.box(0.8, 0.12, 0.5, OXBLOOD, [tx, 0.46, 0.98]);
    for (const s of [-1, 1]) {
      solid.box(0.09, 0.46, 0.5, WOOD, [tx + s * 0.42, 0.44, 0.98]);
      solid.box(0.12, 0.05, 0.3, BRASS, [tx + s * 0.2, 0.3, 1.45]);
      solid.box(0.05, 0.06, 0.05, BRASS, [tx + s * 0.2, 0.25, 1.45]);
    }
  }
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

const block = (k: PropKit) => {
  k.box(0.6, 0.07, 0.26, WOOD, [0, 0, -0.02]);
  k.box(0.5, 0.012, 0.2, BRASS, [0, 0.07, -0.02]);
};
/** Two colours, punched and laced, with steel under heel and toe; `s` is the way it points. */
function tapShoe(k: PropKit, color: string, s: 1 | -1) {
  const S = 1.12;
  const turn = s < 0 ? Math.PI : 0;
  /** In the shoe's own metres, toe to +x. */
  const put = (g: THREE.BufferGeometry, c: string) => k.add(g.scale(S, S, S).rotateY(turn), c, [s * 0.2, 0.012, 0]);
  shoe(k, [s * 0.2, 0.012, 0], S, color, { tall: 0.24, sole: INK, turn, laces: null });
  // Cream wing over the toe and round the heel.
  put(slab([[0.1, 0.05], [0.09, 0.1], [0.125, 0.152], [0.185, 0.143], [0.238, 0.1], [0.24, 0.05]], 0.172), CREAM);
  put(slab([[-0.198, 0.05], [-0.208, 0.15], [-0.15, 0.135], [-0.115, 0.05]], 0.17), CREAM);
  for (const z of [-0.09, 0.09]) {
    const dot = (x: number, y: number, c: string, r = 0.006) => put(new THREE.CylinderGeometry(r, r, 0.008, 7).rotateX(Math.PI / 2).translate(x, y, z), c);
    // Punched along the seams, as somebody did by hand.
    for (let i = 0; i < 5; i++) dot(0.112 + i * 0.006, 0.062 + i * 0.019, color);
    for (let i = 0; i < 4; i++) dot(-0.126 - i * 0.012, 0.062 + i * 0.022, color);
    for (const [x, y] of [[0.18, 0.1], [0.196, 0.108], [0.196, 0.09], [0.212, 0.1]] as const) dot(x, y, color, 0.005);
    for (let i = 0; i < 4; i++) dot(-0.022 + i * 0.024, 0.172 - i * 0.012, BRASS, 0.008);
  }
  // Laces, and a bow that is a little too big.
  for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.018, 0.014, 0.13).rotateZ(-0.45).translate(-0.012 + i * 0.026, 0.205 - i * 0.012, 0), CREAM);
  for (const e of [-1, 1]) put(new THREE.TorusGeometry(0.03, 0.008, 5, 12).scale(1.25, 0.8, 1).rotateZ(e * 0.35).translate(-0.02 + e * 0.036, 0.236, s * 0.05), CREAM);
  put(new THREE.SphereGeometry(0.014, 7, 5).translate(-0.02, 0.232, s * 0.055), CREAM);
  // The taps.
  for (const [x, w] of [[0.165, 0.13], [-0.145, 0.1]] as const) put(new THREE.BoxGeometry(w, 0.014, 0.16).translate(x, -0.006, 0), '#e8edf2');
}
const things: StopSet['things'] = {
  // One pair, back to back: heels in, toes out.
  left: { body: block, part: { at: [0.2, 0.085, -0.02], turn: [0, 0, -0.42], draw: (k) => tapShoe(k, OXBLOOD, -1) } },
  right: { body: block, part: { at: [-0.2, 0.085, -0.02], turn: [0, 0, 0.42], draw: (k) => tapShoe(k, '#3d5f9a', 1) } },
};

/** A clock with a pendulum, and tap shoes that dance on their shelf once they are heard. */
const Extra: StopSet['Extra'] = ({ plan, step, done }) => {
  const m = useMemo(() => measure(plan), [plan]);
  const made = useMemo(
    () => ({
      clock: model((k) => {
        k.box(0.34, 0.62, 0.1, WOOD_DARK, [0, 0, 0]);
        k.box(0.4, 0.05, 0.14, WOOD, [0, 0.62, 0]);
        k.box(0.4, 0.05, 0.14, WOOD, [0, -0.03, 0]);
        k.add(new THREE.CylinderGeometry(0.125, 0.125, 0.02, 20).rotateX(Math.PI / 2), CREAM, [0, 0.45, 0.055]);
        k.add(new THREE.TorusGeometry(0.128, 0.014, 5, 20), '#e6b64a', [0, 0.45, 0.062]);
        k.box(0.014, 0.085, 0.008, INK, [0, 0.45, 0.07]);
        k.box(0.012, 0.07, 0.008, INK, [0.03, 0.44, 0.07], [0, 0, -1.2]);
        k.box(0.22, 0.27, 0.01, '#f0dcb0', [0, 0.03, 0.05]);
      }),
      bob: model((k) => {
        k.box(0.012, 0.2, 0.01, '#c9953a', [0, -0.2, 0]);
        k.add(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 14).rotateX(Math.PI / 2), '#e6b64a', [0, -0.2, 0]);
      }),
      ledge: model((k) => k.box(0.62, 0.035, 0.3, WOOD_DARK, [0.02, -0.035, 0])),
      sewing: model((k) => {
        k.box(0.5, 0.05, 0.2, WOOD_DARK, [0, 0, 0]);
        k.box(0.1, 0.26, 0.11, INK, [0.15, 0.05, 0]);
        k.box(0.36, 0.09, 0.1, INK, [-0.02, 0.25, 0]);
        k.box(0.08, 0.14, 0.09, INK, [-0.17, 0.19, 0]);
        k.box(0.2, 0.012, 0.012, '#e6b64a', [0.0, 0.29, 0.052]);
        k.cyl(0.028, 0.028, 0.07, '#d8433a', [0.08, 0.34, 0], undefined, 10);
        k.box(0.16, 0.05, 0.13, OXBLOOD, [-0.17, 0.05, 0.02]);
      }),
      wheel: model((k) => {
        k.add(new THREE.TorusGeometry(0.095, 0.017, 6, 18).rotateY(Math.PI / 2), STEEL);
        for (const a of [0, 1, 2]) k.box(0.014, 0.18, 0.016, STEEL, [0, -0.09, 0], [0, 0, 0]).add(new THREE.BoxGeometry(0.014, 0.18, 0.016).rotateX((a * Math.PI) / 3), STEEL);
        k.cyl(0.014, 0.014, 0.05, '#e6b64a', [0.02, 0.06, 0], [0, 0, -Math.PI / 2], 8);
      }),
      needle: model((k) => k.box(0.01, 0.12, 0.01, STEEL, [0, 0, 0.03])),
      // The boot over the street door once; and the lamp.
      sign: model((k) => {
        for (const s of [-1, 1]) k.box(0.014, 0.24, 0.014, '#c9953a', [s * 0.2, -0.22, 0]);
        shoe(k, [-0.02, -0.72, 0], 1.25, TAN, { sole: WOOD_DARK, tall: 0.4 });
      }),
      tap: model((k) => shoe(k, [0, 0, 0], 0.74, INK, { sole: '#dfe4ea', tall: 0.18 })),
    }),
    [],
  );
  useEffect(() => () => Object.values(made).forEach((g) => g.lit.dispose()), [made]);
  const bob = useRef<THREE.Group>(null!);
  const [wheel, needle, sign] = [useRef<THREE.Group>(null!), useRef<THREE.Group>(null!), useRef<THREE.Group>(null!)];
  const shoes = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!reducedMotion()) {
      bob.current.rotation.z = Math.sin((t * Math.PI) / (step * 2)) * 0.3;
      // He sews in runs, and stops to look.
      const run = ((t / step / 8) % 2) * Math.PI * 8;
      const turned = Math.min(run, Math.PI * 8);
      wheel.current.rotation.x = turned;
      needle.current.position.y = 0.1 + Math.abs(Math.sin(turned)) * 0.05;
      sign.current.rotation.z = Math.sin(t * 0.7) * 0.025;
    }
    shoes.current.forEach((s, i) => {
      if (!s) return;
      // Heel, heel, toe.
      const beat = (t / step / 2 + i * 0.5) % 2;
      const lift = done && !reducedMotion() ? Math.max(0, Math.sin(beat * Math.PI)) : 0;
      s.position.y = lift * 0.07;
      s.rotation.z = lift * (i ? 0.3 : -0.3);
    });
  });
  const [cx, cy, cs] = m.tall ? [0.0, 1.2, 0.85] : [-1.95, 1.62, 1.1];
  const [sx, sy] = m.tall ? [1.02, 1.545] : [plan.counter.x - 0.05, 2.02];
  const paint = (g: THREE.BufferGeometry) => (
    <mesh geometry={g} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.6} />
    </mesh>
  );
  return (
    <>
      <group position={[cx, cy, 0]} scale={cs}>
        {paint(made.clock.lit)}
        <group ref={bob} position={[0, 0.28, 0.065]}>
          {paint(made.bob.lit)}
        </group>
      </group>
      <mesh geometry={made.ledge.lit} position={[sx, sy, 0.16]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.7} />
      </mesh>
      <group position={[plan.counter.x - plan.counter.width / 2 + 0.3, 0.86, 0.86]}>
        {paint(made.sewing.lit)}
        <group ref={wheel} position={[0.235, 0.27, 0]}>
          {paint(made.wheel.lit)}
        </group>
        <group ref={needle} position={[-0.17, 0.1, 0]}>
          {paint(made.needle.lit)}
        </group>
      </group>
      <group ref={sign} position={m.tall ? [0, m.top - 0.1, 0.75] : [-0.95, m.top - 0.02, 0.75]}>
        {paint(made.sign.lit)}
        {made.sign.glow && (
          <mesh geometry={made.sign.glow}>
            <meshBasicMaterial vertexColors />
          </mesh>
        )}
      </group>
      <group position={[sx, sy, 0.2]}>
        {[0, 1].map((i) => (
          <group key={i} ref={(g) => void (shoes.current[i] = g)} position={[i * (m.tall ? 0.22 : 0.36) - 0.12, 0, i * 0.1 - 0.03]}>
            {paint(made.tap.lit)}
          </group>
        ))}
      </group>
    </>
  );
};

export const shoeRepair: StopSet = { furnish, things, Extra, plan, light: 'amber' };

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { between, planOf, type RoomPlan } from '../plan';
import { RoomKit } from './craft';
import { cut, dice, disc, dots, made, measure, model, shell, sides, type StopSet } from './kit';

const [PURPLE, PURPLE_DARK, INK, PINK, CYAN, YELLOW, CREAM, MINT, ORANGE] = ['#6248c8', '#3a2a8a', '#17132c', '#ff5fa8', '#7df3ff', '#ffd23f', '#f6efe0', '#4fe3c8', '#ff8a3f'] as const;
const LIGHTS = [PINK, CYAN, YELLOW, MINT, ORANGE];

const plan = planOf(
  { pegs: [[-0.8, 2.24], [0, 2.24], [0.8, 2.24]], cell: [0.8, 0.8], size: 1.22, out: 0.3, counter: { x: -0.68, width: 1.05 }, keeper: [-0.66, 0.7], you: [0.74, 1.25], walls: [-2.1, 2.1], view: between(-1.3, 1.3, 0, 4.08), eye: [0.02, -0.02] },
  { pegs: [[0.42, 1.36], [1.38, 1.36], [2.34, 1.36]], cell: [0.96, 0.94], size: 1.46, out: 0.3, counter: { x: -1.42, width: 1.4 }, keeper: [-1.36, 0.7], you: [-2.5, 1.25], view: between(-2.95, 2.95, 0, 3.02), eye: [-0.06, 0.01] },
);

/** Where the big machine's screen is. */
function screen({ pegs, cell, tall }: RoomPlan) {
  const [x, y] = pegs[1]!;
  return tall ? { x, y: y + cell[1] / 2 + 0.53, w: 2.06, h: 0.78 } : { x, y: y + cell[1] / 2 + 0.44, w: 2.5, h: 0.64 };
}

/** One of the others, along the walls, still switched on. */
function cabinet(k: PropKit, x: number, body: string, light: string, pick: (n: number) => number) {
  k.add(cut([[-0.42, 0], [0.42, 0], [0.42, 0.92], [0.2, 1.02], [0.08, 1.62], [0.3, 1.78], [0.3, 2.02], [-0.42, 2.02]], 0.05).rotateY(-Math.PI / 2), INK, [x - 0.41, 0, 0.46]);
  k.add(cut([[-0.42, 0], [0.42, 0], [0.42, 0.92], [0.2, 1.02], [0.08, 1.62], [0.3, 1.78], [0.3, 2.02], [-0.42, 2.02]], 0.05).rotateY(-Math.PI / 2), INK, [x + 0.46, 0, 0.46]);
  k.box(0.8, 0.9, 0.74, body, [x, 0, 0.46]);
  k.box(0.78, 0.05, 0.3, CREAM, [x, 0.92, 0.7], [0.3, 0, 0]);
  k.box(0.74, 0.62, 0.02, INK, [x, 1.0, 0.62], [-0.18, 0, 0]);
  k.box(0.6, 0.48, 0.02, ['#1f3f7a', '#4a1f6a', '#0f4a5a'][pick(3)]!, [x, 1.07, 0.63], [-0.18, 0, 0], 1.1);
  for (let i = 0; i < 7; i++) k.box(0.06, 0.06, 0.012, LIGHTS[pick(5)]!, [x - 0.22 + pick(8) * 0.062, 1.14 + (i % 4) * 0.09, 0.635 - (i % 4) * 0.017], [-0.18, 0, 0], 1.7);
  k.box(0.76, 0.2, 0.03, light, [x, 1.8, 0.74], undefined, 1.5);
  k.box(0.4, 0.06, 0.012, INK, [x, 1.87, 0.76], undefined, 1);
  k.box(0.3, 0.38, 0.02, INK, [x, 0.22, 0.84]);
  for (const s of [-1, 1]) k.box(0.05, 0.07, 0.012, '#ff5a3f', [x + s * 0.07, 0.42, 0.852], undefined, 1.7);
  k.cyl(0.013, 0.013, 0.13, '#c3c9ce', [x - 0.2, 0.96, 0.72], undefined, 6);
  k.add(new THREE.SphereGeometry(0.045, 8, 6), light, [x - 0.2, 1.11, 0.72]);
  for (const i of [0, 1, 2]) k.cyl(0.03, 0.03, 0.03, LIGHTS[i]!, [x + 0.02 + i * 0.1, 0.96, 0.74], undefined, 8);
}

/** Something to win. */
function toy(k: PropKit, x: number, y: number, z: number, s: number, color: string, ears: 0 | 1 | 2) {
  k.add(new THREE.SphereGeometry(0.1 * s, 10, 8), color, [x, y + 0.09 * s, z]);
  k.add(new THREE.SphereGeometry(0.085 * s, 10, 8), color, [x, y + 0.23 * s, z + 0.01]);
  for (const e of [-1, 1]) {
    if (ears === 2) k.cyl(0.018 * s, 0.024 * s, 0.14 * s, color, [x + e * 0.045 * s, y + 0.28 * s, z], [0, 0, e * -0.16], 7);
    else if (ears) k.add(new THREE.SphereGeometry(0.035 * s, 7, 5), color, [x + e * 0.065 * s, y + 0.3 * s, z]);
    k.add(new THREE.SphereGeometry(0.013 * s, 6, 4), INK, [x + e * 0.03 * s, y + 0.245 * s, z + 0.09 * s]);
    k.add(new THREE.SphereGeometry(0.04 * s, 7, 5), CREAM, [x + e * 0.07 * s, y + 0.03 * s, z + 0.07 * s]);
  }
}

/** One machine as big as the wall, its buttons over your heads; the rest stand along the sides in the dark. */
const furnish: StopSet['furnish'] = (plan) => {
  const [solid, calm] = [new RoomKit(), new RoomKit()];
  const m = measure(plan);
  const { west, room, middle, top, deep, tall } = m;
  const pick = dice(77);
  shell(calm, { ...m, top: top + 1 }, { wall: '#241a4a', side: '#2c2058', ceiling: '#1c1440', grout: '#1c1638', tile: (i, j) => ((i + j) % 2 ? '#2a2152' : '#261d4a'), tiles: 1.1, lamps: null });
  // A carpet from another planet.
  for (let i = 0; i < 90; i++) {
    const [x, z, turn] = [west + 0.2 + ((i * 0.618) % 1) * (room - 0.4), 0.9 + ((i * 0.377) % 1) * (deep * 0.62), i * 1.7];
    const c = LIGHTS[i % 5]!;
    if (i % 3 === 0) calm.add(new THREE.TorusGeometry(0.11, 0.022, 4, 12).rotateX(-Math.PI / 2).scale(1, 0.1, 1), c, [x, 0.002, z]);
    else if (i % 3 === 1) calm.add(new THREE.CylinderGeometry(0.1, 0.1, 0.006, 3), c, [x, 0.002, z], [0, turn, 0]);
    else for (const s of [0, 1]) calm.box(0.2, 0.006, 0.032, c, [x + s * 0.13 * Math.cos(turn), 0, z - s * 0.13 * Math.sin(turn)], [0, turn + s * 1.3, 0]);
  }

  // The big one: sides, screen, name, and a lap that sticks out for the buttons.
  const s = screen(plan);
  const [w, bottom, height] = [s.w + 0.5, plan.pegs[0]![1] - plan.cell[1] / 2, s.y + s.h / 2 + 0.55];
  calm.box(w, height, 0.14, PURPLE, [s.x, 0, 0]);
  for (const e of [-1, 1]) {
    solid.box(0.12, height + 0.05, 0.62, PURPLE_DARK, [s.x + e * (w / 2), 0, 0.2]);
    // Stripes up the edge, and light behind it.
    calm.box(0.05, height - 0.2, 0.02, e < 0 ? PINK : CYAN, [s.x + e * (w / 2), 0.1, 0.52], undefined, 1.45);
    for (let i = 0; i < 5; i++) calm.box(0.2, 0.05, 0.02, LIGHTS[i]!, [s.x + e * (w / 2 - 0.16), bottom - 0.35 - i * 0.1, 0.075], [0, 0, e * 0.6]);
  }
  calm.box(s.w + 0.16, s.h + 0.16, 0.05, INK, [s.x, s.y - s.h / 2 - 0.08, 0.06]);
  calm.box(s.w, s.h, 0.012, '#1a1450', [s.x, s.y - s.h / 2, 0.11], undefined, 1);
  for (let i = 0; i < 9; i++) calm.box(s.w, 0.008, 0.004, '#2a2370', [s.x, s.y - s.h / 2 + (i + 0.5) * (s.h / 9), 0.124], undefined, 1);
  // The name, in dots of light, with bulbs round it.
  const sign = height - 0.47;
  solid.box(w - 0.1, 0.44, 0.34, INK, [s.x, sign, 0.22]);
  calm.box(w - 0.24, 0.34, 0.02, '#ff4f9a', [s.x, sign + 0.05, 0.395], undefined, 1.15);
  const u = Math.min(0.055, (w - 0.5) / 39);
  for (const [x, y] of dots('EXTRA LIFE', s.x, sign + 0.22, u)) calm.box(u * 0.92, u * 0.92, 0.02, '#fff6c0', [x, y - u / 2, 0.41], undefined, 1.5);
  // The lap.
  const lap = plan.cell[1] * 0.98;
  solid.box(w - 0.1, lap, 0.24, '#2a2068', [s.x, bottom, 0.18]);
  for (const y of [bottom, bottom + lap - 0.05]) solid.box(w - 0.04, 0.06, 0.32, y > bottom ? PINK : YELLOW, [s.x, y, 0.19]);
  for (const [i, [x]] of plan.pegs.entries()) for (let n = 0; n < 12; n++) {
    const a = (n / 12) * Math.PI * 2;
    disc(calm, 0.018, 0.01, ['#ff8a8a', '#fff0a0', '#a0dcff'][i]!, [x + Math.cos(a) * plan.cell[0] * 0.43, plan.pegs[0]![1] + Math.sin(a) * plan.cell[0] * 0.43, 0.3], 6, 1.5);
  }
  // Where the money goes.
  const cx = tall ? 0.05 : s.x;
  solid.box(0.82, 0.62, 0.1, INK, [cx, 0.14, 0.1]);
  for (const e of [-1, 1]) {
    solid.box(0.32, 0.46, 0.03, '#8e9aa6', [cx + e * 0.19, 0.2, 0.16]);
    calm.box(0.09, 0.13, 0.02, '#ff5a3f', [cx + e * 0.19, 0.47, 0.18], undefined, 1.7);
    solid.box(0.1, 0.07, 0.03, INK, [cx + e * 0.19, 0.25, 0.18]);
  }
  if (!tall) {
    // Somebody's scores, up on the wall in tape and chalk; and a shelf of the best prizes.
    calm.box(1.5, 0.98, 0.05, '#1d5a4a', [-1.55, 1.85, 0]);
    for (const y of [1.82, 2.82]) calm.box(1.62, 0.07, 0.09, YELLOW, [-1.55, y, 0.01]);
    for (const e of [-1, 1]) calm.box(0.07, 1.04, 0.09, YELLOW, [-1.55 + e * 0.78, 1.83, 0.01]);
    for (let r = 0; r < 5; r++) {
      calm.box(0.34, 0.05, 0.008, r ? CREAM : PINK, [-1.96, 2.62 - r * 0.16, 0.055]);
      for (let n = 0; n < 5 - (r % 2); n++) calm.box(0.07, 0.07, 0.008, r ? CREAM : PINK, [-1.5 + n * 0.12, 2.61 - r * 0.16, 0.055]);
    }
    for (let i = 0; i < 4; i++) toy(calm, -2.95 + (i % 2) * 0.32, 1.8 + Math.floor(i / 2) * 0.62, 0.2, 1.35, LIGHTS[(i + 1) % 5]!, (i % 3) as 0 | 1 | 2);
    for (const y of [1.76, 2.38]) calm.box(0.8, 0.05, 0.34, PURPLE, [-2.8, y, 0.16]);
  }
  sides(calm, m, (at, left) => {
    for (let i = 0; i < 9; i++) cabinet(calm, at((tall ? 1.35 : 1.25) + i * 0.98), [PURPLE, '#d8433a', '#2f8a9a', '#e08a2f'][(i + (left ? 0 : 2)) % 4]!, LIGHTS[(i * 2 + (left ? 0 : 1)) % 5]!, pick);
    for (const [y, c] of [[2.5, left ? PINK : CYAN], [2.72, left ? CYAN : PINK]] as const) calm.box(deep, 0.045, 0.045, c, [at(deep / 2), y, 0.03], undefined, 1.5);
  });
  for (const z of [1.6, 3, 4.4]) calm.box(room - 0.6, 0.03, 0.06, z === 3 ? CYAN : PINK, [middle, top + 0.92, z], undefined, 1.4);

  // A glass counter of prizes, tickets hanging off the end.
  const { x, width } = plan.counter;
  const z = 1.2;
  solid.box(width, 0.16, 0.46, PURPLE_DARK, [x, 0, z]);
  solid.box(width, 0.02, 0.44, '#cfe8ff', [x, 0.42, z]);
  solid.box(width + 0.06, 0.05, 0.5, PINK, [x, 0.8, z]);
  for (const e of [-1, 1]) for (const f of [-1, 1]) solid.box(0.045, 0.66, 0.045, YELLOW, [x + e * (width / 2 - 0.02), 0.15, z + f * 0.21]);
  calm.box(width - 0.1, 0.62, 0.02, '#5a3fc0', [x, 0.16, z - 0.2], undefined, 0.95);
  const n = tall ? 4 : 5;
  for (let i = 0; i < n; i++) for (const r of [0, 1]) toy(solid, x - width / 2 + 0.16 + (i * (width - 0.32)) / (n - 1), 0.16 + r * 0.28, z + 0.06, 0.72, LIGHTS[(i * 2 + r * 3) % 5]!, ((i + r) % 3) as 0 | 1 | 2);
  for (let i = 0; i < 7; i++) solid.box(0.075, 0.115, 0.006, i % 2 ? '#ffb84a' : YELLOW, [x + width / 2 - 0.14 + Math.sin(i * 1.4) * 0.012, 0.72 - i * 0.112, z + 0.262 + (i % 2) * 0.006], [0, 0, Math.sin(i) * 0.05]);
  solid.cyl(0.1, 0.12, 0.13, MINT, [x - width * 0.32, 0.85, z], undefined, 12);
  for (let i = 0; i < 7; i++) solid.cyl(0.035, 0.035, 0.012, '#e6b64a', [x - width * 0.32 + Math.cos(i * 1.6) * 0.05, 0.97 + (i % 2) * 0.012, z + Math.sin(i * 1.6) * 0.05], [0.2 * (i % 3), 0, 0.2], 10);
  // Two stools bolted down out in front.
  const [rx, rz] = plan.rug;
  for (const e of [-1, 1]) {
    solid.cyl(0.05, 0.05, 0.42, '#c3c9ce', [rx + e * (tall ? 0.75 : 1.5), 0, rz - 1.1], undefined, 8);
    solid.cyl(0.24, 0.26, 0.13, e < 0 ? CYAN : PINK, [rx + e * (tall ? 0.75 : 1.5), 0.42, rz - 1.1], undefined, 18);
  }
  return made(solid, calm);
};

const button = (color: string, light: string): StopSet['things'][string] => ({
  body(k) {
    k.add(new THREE.CylinderGeometry(0.25, 0.27, 0.07, 26).rotateX(Math.PI / 2), INK, [0, 0.27, 0.02]);
    k.add(new THREE.TorusGeometry(0.225, 0.028, 7, 28), '#dfe4ea', [0, 0.27, 0.06]);
  },
  part: {
    at: [0, 0.27, 0.05],
    swing: [0, 0, -0.085],
    draw(k) {
      k.add(new THREE.CylinderGeometry(0.19, 0.2, 0.1, 26).rotateX(Math.PI / 2), color, [0, 0, 0.05]);
      k.add(new THREE.SphereGeometry(0.19, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.4), color, [0, 0, 0.1]);
      k.add(new THREE.CircleGeometry(0.036, 10).scale(1.6, 1, 1), light, [-0.07, 0.09, 0.165], undefined, 1.3);
    },
  },
});
const things: StopSet['things'] = { zap: button('#e8323f', '#ffd0d0'), hop: button('#ffc21f', '#fffbe0'), 'one-up': button('#2f7dff', '#dcecff') };

/** Eight across: a visitor, arms up and arms down. */
const VISITOR = [['00111100', '01111110', '11011011', '11111111', '00100100', '01000010'], ['00111100', '01111110', '11011011', '11111111', '01011010', '10000001']];
/** What is on the big screen. The visitors keep time; once you have been, it says so. */
const Extra: StopSet['Extra'] = ({ plan, step, done }) => {
  const s = useMemo(() => screen(plan), [plan]);
  const frames = useMemo(() => {
    const u = s.h / 34;
    const at = (k: PropKit, rows: readonly string[], x: number, y: number, c: string) =>
      rows.forEach((row, r) => [...row].forEach((on, n) => +on && k.box(u * 0.94, u * 0.94, 0.006, c, [x + (n - 3.5) * u, y - r * u, 0], undefined, 1.6)));
    return {
      crowd: VISITOR.map((shape) => model((k) => {
        for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) at(k, shape, (i - 1.5) * s.w * 0.19, s.h * (0.24 - r * 0.24), [PINK, CYAN][r]!);
      })),
      still: model((k) => {
        for (const [x, y] of dots(done ? 'TUESDAY WINS' : 'TOP 1UP', 0, s.h * 0.41, u * (done ? 0.9 : 1))) k.box(u * 0.9, u * 0.9, 0.006, YELLOW, [x, y, 0], undefined, 1.5);
        for (let i = 0; i < 3; i++) k.box(u * 7, u * 3, 0.006, MINT, [(i - 1) * s.w * 0.3, -s.h * 0.3, 0], undefined, 1.2);
      }),
      // You, down there: a bucket with two sticks.
      hero: model((k) => {
        k.box(u * 5, u * 3.4, 0.006, ORANGE, [0, 0, 0], undefined, 1.6);
        k.box(u * 6.4, u, 0.006, CREAM, [0, u * 3.4, 0], undefined, 1.5);
        for (const e of [-1, 1]) k.box(u * 0.9, u * 3, 0.006, CREAM, [e * u * 2.4, u * 4.4, 0], [0, 0, e * -0.5], 1.5);
      }),
    };
  }, [s, done]);
  useEffect(() => () => [...frames.crowd, frames.still, frames.hero].forEach((g) => (g.lit.dispose(), g.glow?.dispose())), [frames]);
  const crowd = useRef<THREE.Group>(null!);
  const hero = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    if (reducedMotion()) return;
    const beat = Math.floor(clock.elapsedTime / step / 2);
    const walk = beat % 8;
    crowd.current.position.x = s.x + ((walk < 4 ? walk : 8 - walk) - 2) * s.w * 0.035;
    crowd.current.children.forEach((c, i) => (c.visible = i === beat % 2));
    crowd.current.position.y = s.y + (done ? Math.abs(Math.sin((clock.elapsedTime / step / 2) * Math.PI)) * s.h * 0.05 : 0);
    hero.current.position.x = s.x + Math.round(Math.sin(clock.elapsedTime * 0.7) * 9) * s.w * 0.035;
  });
  const lit = (g: ReturnType<typeof model>) => <mesh geometry={g.glow!}><meshBasicMaterial vertexColors /></mesh>;
  return (
    <>
      <group ref={crowd} position={[s.x, s.y, 0.13]}>{frames.crowd.map((g, i) => <group key={i} visible={!i}>{lit(g)}</group>)}</group>
      <group position={[s.x, s.y, 0.13]}>{lit(frames.still)}</group>
      <group ref={hero} position={[s.x, s.y - s.h * 0.46, 0.13]}>{lit(frames.hero)}</group>
    </>
  );
};

export const arcade: StopSet = { furnish, things, Extra, plan, light: 'arcade' };

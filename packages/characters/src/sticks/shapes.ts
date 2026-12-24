import * as THREE from 'three';
import type { StickShape } from '@bb/schema';
import { box, noise, shade } from '../geometry';
import { TAU, WIDTH, type Carver, type Paint, type Point, type Surface } from './carver';

/** Up close: in your hands in a battle, and on the shop's wall. A stick stays under 1,100 triangles (sticks.test.ts). */
type Shape = (k: Carver, colors: readonly [string, string, string, string]) => void;

/** Always the same "random", so a pair never changes between visits. */
const vary = (color: string, by: number, x: number, y = 0) => shade(color, (noise(x, y, 5) - 0.5) * by);
/** Long streaks, the way hickory is cut. */
const grain = (color: string): Paint => (i, row) => vary(color, 0.045, i, row >> 2);
const round = (a: number, r: number, y: number): Point => [Math.cos(a) * r, y, Math.sin(a) * r];

/** An acorn tip on a slim neck. */
const tip = (k: Carver, color: string, s: Surface = 'wood') => k.turn(s, [[0, 0], [0.03, 0.12], [0.12, 0.21], [0.24, 0.24], [0.34, 0.2], [0.42, 0.14]], color);
const butt = (k: Carver, color: string, s: Surface = 'wood', r = 0.36, y = 10) => k.turn(s, [[y - 0.12, r], [y - 0.03, r * 0.88], [y + 0.03, r * 0.6], [y + 0.04, 0]], color);
/** The shoulder: from the neck out to the full thickness. */
const neck = (k: Carver, color: string, s: Surface = 'wood') => k.turn(s, [[0.42, 0.14], [0.7, 0.16], [1.3, 0.24], [2, 0.32], [2.7, 0.36]], s === 'wood' ? grain(color) : color);
const band = (k: Carver, y: number, h: number, color: string, s: Surface = 'gloss', r = 0.39) => k.turn(s, [[y, r - 0.03], [y + 0.03, r], [y + h - 0.03, r], [y + h, r - 0.03]], color);

/** The everyday stick, in wood, metal or light. */
const turned = (s: Surface): Shape => (k, [wood, end, dark]) => {
  tip(k, end, s);
  neck(k, wood, s);
  k.run(s, [2.7, 9.88], [0.36, 0.36], 4, s === 'glow' ? wood : grain(wood));
  butt(k, wood, s);
  // The maker's print, flat on the wood.
  for (const [y, h] of [[6.2, 0.05], [6.35, 0.4], [6.85, 0.05]] as const) k.run(s, [y, y + h], [0.366, 0.366], 1, dark);
};

export const SHAPES: Record<StickShape, Shape> = {
  plain: turned('wood'),
  metal: turned('metal'),
  glow: turned('glow'),

  takeout: (k, [lacquer, gold, paper]) => {
    const o = { sides: 4 };
    k.turn('gloss', [[-0.03, 0], [0, 0.17], [0.1, 0.2]], lacquer, o);
    k.run('gloss', [0.1, 6.2], [0.2, 0.42], 4, lacquer, o);
    k.run('gloss', [6.2, 10], [0.42, 0.5], 2, lacquer, o);
    k.turn('gloss', [[10, 0.5], [10.03, 0]], gold, o);
    for (const y of [0.5, 0.75, 1, 9.1, 9.4]) k.run('metal', [y, y + 0.1], [0.24 + y * 0.028, 0.243 + y * 0.028], 1, gold, o);
    k.run('wood', [5.6, 8.5], [0.6, 0.6], 1, (i) => (i % 2 ? paper : shade(paper, -0.05)), o);
    k.run('gloss', [6.6, 7.5], [0.62, 0.62], 1, lacquer, o);
    k.run('metal', [6.95, 7.15], [0.64, 0.64], 1, gold, o);
  },

  broom: (k, [paint, wood]) => {
    const o = { sides: 10 };
    k.turn('wood', [[-0.05, 0], [0, 0.3], [0.14, 0.4], [0.4, 0.44]], shade(wood, 0.06), o);
    k.run('wood', [0.4, 3.6], [0.44, 0.45], 3, grain(wood), o);
    // Worn through where it was swept with, chipped everywhere else.
    k.run('gloss', [3.6, 8.7], [0.47, 0.47], 11, (i, r) => ((r < 3 && noise(i, r, 2) > 0.35 + r * 0.2) || noise(i, r, 3) > 0.95 ? wood : paint), o);
    k.run('metal', [8.7, 9.2], [0.5, 0.5], 1, '#c9ccd2', o);
    k.turn('metal', Array.from({ length: 9 }, (_, i) => [9.2 + i * 0.12, i % 2 ? 0.3 : 0.38]), '#aeb2bb', o);
    k.turn('metal', [[10.16, 0.38], [10.24, 0]], '#aeb2bb', o);
  },

  spoon: (k, [wood, sauce, end]) => {
    k.turn('wood', [[-0.5, 0], [-0.44, 0.34], [-0.2, 0.66], [0.25, 0.86], [0.75, 0.86], [1.25, 0.66], [1.65, 0.36], [2, 0.22]], grain(wood), { sides: 12, flat: 0.42 });
    k.turn('gloss', [[-0.3, 0.02], [-0.1, 0.46], [0.3, 0.64], [0.75, 0.62], [1.15, 0.4], [1.35, 0.02]], sauce, { sides: 12, flat: 0.2, at: () => [0, 0.3] });
    k.run('wood', [2, 9], [0.22, 0.34], 6, grain(wood));
    band(k, 8.1, 0.12, '#fff3dc', 'gloss', 0.38);
    k.run('gloss', [8.3, 9.8], [0.37, 0.4], 2, end);
    butt(k, end, 'gloss', 0.4, 9.9);
  },

  pencil: (k, [paint, rubber, lead]) => {
    k.turn('gloss', [[-0.05, 0], [0, 0.05], [0.45, 0.16]], lead, { sides: 12 });
    k.turn('wood', [[0.45, 0.16], [1.7, 0.48]], (i) => vary('#efcf9c', 0.06, i), { sides: 12 });
    k.run('gloss', [1.55, 8.4], [0.5, 0.5], 1, (i) => (i % 2 ? paint : shade(paint, -0.07)), { sides: 6 });
    k.run('gloss', [7.6, 7.75], [0.515, 0.515], 1, shade(paint, -0.25), { sides: 6 });
    k.turn('metal', Array.from({ length: 9 }, (_, i) => [8.4 + i * 0.1, i % 2 ? 0.5 : 0.55]), '#d6c48a', { sides: 12 });
    k.turn('felt', [[9.2, 0.5], [9.95, 0.5], [10.15, 0.4], [10.22, 0]], rubber, { sides: 12 });
  },

  timber: (k, [bark, wood, leaf]) => {
    const o = { sides: 9, at: (y: number): [number, number] => [Math.sin(y * 0.8) * 0.1, Math.cos(y * 0.65) * 0.1] };
    k.turn('wood', [[-0.04, 0], [0, 0.16], [0.2, 0.27], [0.5, 0.28], [0.8, 0.2]], wood, o);
    k.run('wood', [0.8, 3.4], [0.2, 0.36], 5, (i, r) => vary(wood, 0.1, i, r), o);
    k.turn('wood', Array.from({ length: 17 }, (_, i) => [3.3 + i * 0.405, 0.42 + noise(i, 1) * 0.09]), (i, r) => vary(bark, 0.14, i, r), o);
    k.turn('wood', [[9.78, 0.44], [9.8, 0.3], [9.8, 0]], wood, o);
    k.add('wood', bark, new THREE.CylinderGeometry(0.07, 0.13, 0.9, 6), [0.62, 6.6, 0], [0, 0, -0.95]);
    for (const [x, y, z, r] of [[1.15, 7, 0.1, 0.5], [0.95, 6.75, 0.25, -0.5], [1.05, 7.1, -0.25, 1.4], [0.5, 8.7, 0.15, 0.2]] as const)
      k.add('wood', vary(leaf, 0.12, y * 10), new THREE.ConeGeometry(0.24, 0.72, 4).scale(1, 1, 0.3), [x, y, z], [r, r, -0.9 + r * 0.6]);
  },

  bundle: (k, [wood, tape, second]) => {
    const spots: [number, number][] = [[0, 0]];
    for (const [n, r] of [[6, 0.17], [12, 0.33]] as const) for (let i = 0; i < n; i++) spots.push([Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r]);
    spots.forEach(([x, z], n) => {
      const y = noise(n, 2) * 0.16;
      // They spread out below the tape.
      const at = (h: number): [number, number] => [x, z].map((v) => v * (1 + Math.max(0, 1 - h / 3) * 0.28)) as [number, number];
      k.turn('wood', [[y, 0], [y + 0.02, 0.08], [3.2, 0.09], [5.5, 0.09]], vary(wood, 0.12, n), { sides: 4, at });
    });
    band(k, 3.1, 0.5, second, 'gloss', 0.48);
    for (let i = 0; i < 16; i++) k.run('gloss', [5.4 + i * 0.27, 5.68 + i * 0.27], [0.46, 0.49], 1, i % 4 === 3 ? second : tape, { sides: 10 });
    butt(k, tape, 'gloss', 0.48, 9.84);
  },

  whisk: (k, [grip, copper, wire]) => {
    // Each wire runs from the ferrule to its own place in the fan.
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4;
      const s = Math.sqrt((i + 0.5) / 40);
      const end: [number, number] = [Math.cos(a) * s * 1.7, Math.sin(a) * s * 0.7];
      const from = 0.05 + s * s * 0.35;
      k.run('gloss', [from, 4], [0.04, 0.03], 1, i % 3 ? wire : shade(wire, -0.12), { sides: 3, at: (y) => { const t = 1 - ((y - from) / (4 - from)) * 0.86; return [end[0] * t, end[1] * t]; } });
    }
    k.turn('metal', [[3.8, 0.2], [3.95, 0.3], [4.5, 0.34], [4.6, 0.3]], copper);
    k.turn('felt', Array.from({ length: 14 }, (_, i) => [4.6 + i * 0.38, i % 2 ? 0.37 : 0.42]), grip);
    k.turn('metal', [[9.54, 0.42], [9.7, 0.46], [9.85, 0.4], [9.85, 0]], copper);
    k.add('metal', copper, new THREE.TorusGeometry(0.26, 0.055, 4, 10), [0, 9.96, 0]);
  },

  puff: (k, [felt, cord, wood]) => {
    const ball = new THREE.IcosahedronGeometry(0.8, 1);
    const p = ball.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const f = 1 + (noise(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50) + Math.round(p.getZ(i) * 50) * 7) - 0.5) * 0.1;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.86, p.getZ(i) * f);
    }
    k.add('felt', felt, ball, [0, 0.4, 0]);
    for (let i = 0; i < 10; i++) k.box('felt', cord, [0.08, 0.76, 0.08], round((i / 10) * TAU, 0.73, 0.4), [0, -(i / 10) * TAU, 0]);
    k.turn('gloss', [[0.7, 0.3], [0.78, 0.4], [0.95, 0.4], [1.03, 0.24]], cord);
    k.run('wood', [1, 9.88], [0.22, 0.34], 7, grain(wood));
    for (const y of [7, 7.35, 7.7, 8.05]) band(k, y, 0.2, felt, 'gloss', 0.36);
    butt(k, cord, 'gloss', 0.36);
  },

  candy: (k, [one, two, ball]) => {
    // Two stripes round, one facet further with every ring.
    const stripe = (from: number): Paint => (i, r) => ((((i - r - from) % 6) + 6) % 6 < 3 ? one : two);
    const o = { sides: 12 };
    k.add('gloss', ball, new THREE.IcosahedronGeometry(0.36, 1), [0, 0.18, 0]);
    k.run('gloss', [0.32, 3], [0.2, 0.39], 7, stripe(0), o);
    k.run('gloss', [3, 9.7], [0.39, 0.39], 20, stripe(7), o);
    k.add('gloss', ball, new THREE.IcosahedronGeometry(0.52, 1), [0, 9.95, 0]);
    band(k, 9.35, 0.2, two, 'gloss', 0.45);
  },

  checker: (k, [dark, light, accent]) => {
    const o = { sides: 12 };
    tip(k, accent, 'gloss');
    k.run('gloss', [0.42, 2.2], [0.14, 0.33], 2, accent);
    k.run('gloss', [2.2, 7], [0.36, 0.38], 18, (i, r) => ((i + r) % 2 ? dark : light), o);
    band(k, 2.1, 0.16, accent, 'gloss', 0.41);
    band(k, 6.95, 0.16, accent, 'gloss', 0.42);
    k.run('felt', [7.1, 9.75], [0.4, 0.4], 7, (i, r) => vary('#33343b', 0.12, i, r), o);
    // A skateboard wheel on the end.
    k.add('gloss', accent, new THREE.CylinderGeometry(0.62, 0.62, 0.34, 12), [0, 9.84, 0]);
    k.add('metal', '#d5d8de', new THREE.CylinderGeometry(0.26, 0.26, 0.42, 8), [0, 9.84, 0]);
  },

  paint: (k, [low, mid, high, wood]) => {
    tip(k, low, 'gloss');
    neck(k, wood);
    k.run('wood', [2.7, 9.88], [0.36, 0.36], 3, wood);
    butt(k, high, 'gloss', 0.42);
    // A coat with drips running down out of it: every other one long, with a bead at the end.
    const coat = (color: string, from: number, salt: number) => {
      const n = 8;
      k.turn('gloss', [[from - 0.12, 0.4], [from, 0.47], [from + 0.85, 0.47], [from + 0.95, 0.4]], color, { sides: n });
      for (let i = 0; i < n; i++) {
        const end = from - 0.35 - noise(i, salt) * (i % 2 ? 1.7 : 0.6);
        const [x, , z] = round(((i + 0.5) / n) * TAU, 0.39, 0);
        const r = i % 2 ? 0.17 : 0.12;
        k.turn('gloss', [[end - r, 0], [end, r], [end + r * 1.4, 0.1], [from + 0.05, 0.14]], color, { sides: 5, at: () => [x, z] });
      }
    };
    coat(high, 8.9, 5);
    coat(mid, 6.7, 9);
    coat(low, 4.5, 2);
  },

  subway: (k, [line, steel, lamp]) => {
    const o = { sides: 12 };
    k.turn('metal', [[-0.04, 0], [0, 0.2], [0.12, 0.33], [0.5, 0.35], [0.7, 0.26]], steel, o);
    k.turn('metal', [[0.7, 0.26], [2.6, 0.34], [9.7, 0.34]], steel, o);
    for (const y of [2.6, 6.1, 9.3]) {
      k.turn('metal', [[y, 0.36], [y + 0.05, 0.46], [y + 0.45, 0.46], [y + 0.5, 0.36]], shade(steel, -0.18), o);
      for (let i = 0; i < 6; i++) k.add('metal', '#f4f5f8', new THREE.OctahedronGeometry(0.07), round((i / 6) * TAU, 0.45, y + 0.25));
    }
    // The map over the door: a line and its stops, on both sides.
    k.run('gloss', [3.1, 6.1], [0.4, 0.4], 1, '#f7f3e9', o);
    for (const a of [0.22, Math.PI + 0.22]) {
      k.box('gloss', line, [0.06, 2.7 / WIDTH, 0.13], round(a, 0.39, 4.6), [0, -a, 0]);
      for (let j = 0; j < 5; j++) k.add('gloss', j === 2 ? lamp : '#1d1d22', new THREE.CylinderGeometry(0.13, 0.13, 0.07, 6).rotateZ(Math.PI / 2), round(a, 0.42, 3.45 + j * 0.58), [0, -a, 0]);
    }
    k.run('gloss', [6.6, 9.3], [0.38, 0.38], 9, (_, r) => (r % 3 === 1 ? lamp : line), o);
    butt(k, steel, 'metal', 0.4, 9.95);
  },

  neon: (k, [tube, second, metal]) => {
    k.turn('glow', [[-0.05, 0], [0.02, 0.18], [0.25, 0.3], [0.5, 0.3]], tube);
    k.run('glow', [0.5, 6.4], [0.17, 0.17], 1, tube, { sides: 8 });
    k.sweep('glow', Array.from({ length: 49 }, (_, i) => round((i / 48) * TAU * 4.5, 0.38, 0.8 + (i / 48) * 5.4)), () => 0.075, second, 4);
    for (const y of [0.42, 6.3]) k.turn('metal', [[y, 0.4], [y + 0.04, 0.56], [y + 0.26, 0.56], [y + 0.3, 0.4]], metal);
    k.run('gloss', [6.6, 9.7], [0.4, 0.4], 1, metal);
    for (let i = 0; i < 9; i++) k.run('gloss', [6.95 + i * 0.27, 7.08 + i * 0.27], [0.44, 0.44], 1, shade(metal, 0.1));
    k.run('glow', [9.45, 9.58], [0.43, 0.43], 1, second);
    butt(k, metal, 'gloss', 0.42, 9.86);
  },

  pixel: (k, [one, two, accent]) => {
    // Whole cubes at their real size: a slim blade, a cross and a thicker grip.
    const put = (size: number, x: number, y: number, color: string, surface: Surface = 'wood') => k.box(surface, color, [size * 0.97, size * 0.97, size * 0.97], [x, y, 0], undefined, 1);
    const [blade, grip] = [0.27, 0.38];
    for (let i = 0; i < 21; i++) put(blade, 0, blade * (i + 0.5), i % 6 === 0 ? accent : i % 2 ? shade(one, 0.07) : one, i ? 'wood' : 'gloss');
    const guard = blade * 21;
    for (const x of [-1.5, -0.5, 0.5, 1.5]) put(grip * 0.9, x * grip * 0.9, guard + grip / 2 - (Math.abs(x) > 1 ? 0.12 : 0), accent, 'gloss');
    for (let i = 1; i < 11; i++) put(grip, 0, guard + grip * (i + 0.5), i === 10 ? accent : i % 2 ? shade(two, 0.07) : two);
  },

  geode: (k, [crystal, light, rock]) => {
    const gem = (at: Point, r: number, h: number, turn: Point, color: string) => {
      k.add('gloss', color, new THREE.CylinderGeometry(r, r * 0.8, h, 6, 1, true), at, turn);
      const up = new THREE.Vector3(0, h / 2 + r * 0.85, 0).applyEuler(new THREE.Euler(...turn));
      k.add('gloss', shade(color, 0.08), new THREE.ConeGeometry(r, r * 1.7, 6, 1, true), [at[0] + up.x, at[1] + up.y * WIDTH, at[2] + up.z], turn);
    };
    gem([0, 0.58, 0], 0.3, 1.1, [Math.PI, 0, 0], light);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      gem(round(a, 0.3, 0.85 + (i / 11) * 1.05), 0.12 + noise(i, 1) * 0.09, 0.45 + noise(i, 2) * 0.4, [Math.PI + Math.sin(a) * -0.75, 0, Math.cos(a) * -0.75], i % 3 ? crystal : light);
    }
    k.run('glow', [0.6, 2.1], [0.2, 0.24], 1, crystal, { sides: 8 });
    k.turn('wood', Array.from({ length: 19 }, (_, i) => [1.9 + i * 0.43, 0.36 + noise(i, 3) * 0.1]), (i, r) => (noise(i, r, 4) > 0.88 ? crystal : vary(rock, 0.12, i, r)), { sides: 8 });
    for (let i = 0; i < 7; i++) k.add('gloss', i % 2 ? crystal : light, new THREE.OctahedronGeometry(0.16 + noise(i, 5) * 0.08), round(i * 1.9, 0.42, 3.6 + i * 0.9), [i * 1.9, i * 1.9, 0]);
    gem([0, 9.75, 0], 0.32, 0.5, [0, 0, 0], crystal);
  },

  ember: (k, [fire, flame, coal]) => {
    k.turn('glow', [[-0.05, 0], [0, 0.12], [0.2, 0.28], [0.5, 0.28], [0.9, 0.18]], flame);
    k.run('glow', [0.9, 9.4], [0.2, 0.33], 8, (_, r) => (r < 2 ? flame : fire));
    // Lumps of coal with the fire showing between them, fewer towards the tip.
    for (let r = 0; r < 15; r++)
      for (let i = 0; i < 4; i++) {
        if (noise(i, r, 6) < 0.32 - r * 0.03) continue;
        const a = ((i + (r % 2) * 0.5) / 4) * TAU;
        const size = 0.42 + (r / 15) * 0.1 + noise(i, r, 7) * 0.08;
        const lump = box(size * 0.62, size * 1.5, size * 1.05, { taperX: 0.7, taperZ: 0.62 });
        k.add('wood', vary(coal, 0.1, i, r), lump, round(a, 0.23 + (r / 15) * 0.1, 1.3 + r * 0.56), [(noise(i, r, 8) - 0.5) * 0.9, -a, 0]);
      }
    k.turn('metal', [[9.3, 0.4], [9.4, 0.52], [9.8, 0.52], [10, 0.4], [10.05, 0]], '#4a464f');
  },

  dragon: (k, [scale, gold, pole, pearl]) => {
    k.add('gloss', pearl, new THREE.IcosahedronGeometry(0.42, 1), [0, 0.2, 0]);
    k.turn('metal', [[0.4, 0.16], [0.45, 0.3], [0.6, 0.3], [0.66, 0.2]], gold, { sides: 8 });
    k.run('gloss', [0.6, 9.7], [0.2, 0.28], 2, pole, { sides: 6 });
    k.turn('metal', [[9.4, 0.3], [9.5, 0.52], [9.85, 0.52], [10, 0.34], [10.05, 0]], gold, { sides: 8 });
    // The body winds down from its head by the pearl to a thin tail, belly to the pole.
    const steps = 56;
    const [low, long] = [1.55, 7.7];
    const angle = (t: number) => t * TAU * 5 + 0.4;
    const thick = (i: number) => 0.25 * Math.min(1, 0.72 + (i / steps) * 3) * (1 - (i / steps) * 0.82);
    k.sweep('gloss', Array.from({ length: steps + 1 }, (_, i) => round(angle(i / steps), 0.44, low + (i / steps) * long)), thick, (i, row) => (i === 2 || i === 3 ? gold : (row + i) % 2 ? scale : shade(scale, -0.07)), 5);
    for (let i = 2; i < steps - 3; i += 4) {
      const t = i / steps;
      const a = angle(t);
      const s = 1 - t * 0.5;
      k.add('gloss', gold, new THREE.ConeGeometry(0.1 * s, 0.3 * s, 3, 1, true).rotateZ(-Math.PI / 2), round(a, 0.49 + thick(i) * 0.95, low + t * long), [0, -a, 0]);
    }
    // The head looks at the pearl.
    const a = angle(0);
    const size = WIDTH * 1.25;
    const at = new THREE.Matrix4().makeRotationY(-a + Math.PI / 2).scale(new THREE.Vector3(size, size, size)).setPosition(...round(a, 0.56 * WIDTH, low - 0.05));
    const head = (s: Surface, color: string, g: THREE.BufferGeometry, place: Point, turn: Point = [0, 0, 0]) => {
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...place)).applyMatrix4(at);
      k.add(s, color, g, [0, 0, 0], [0, 0, 0], 1);
    };
    head('gloss', scale, new THREE.BoxGeometry(0.56, 0.5, 0.5), [0, 0, 0]);
    head('gloss', shade(scale, 0.05), new THREE.BoxGeometry(0.44, 0.46, 0.3), [0, -0.42, 0.06]);
    head('gloss', gold, new THREE.BoxGeometry(0.4, 0.42, 0.12), [0, -0.36, -0.16], [0.25, 0, 0]);
    for (const s of [1, -1]) {
      head('glow', '#fff6c0', new THREE.OctahedronGeometry(0.12), [s * 0.24, -0.12, 0.24]);
      head('gloss', '#1d1d22', new THREE.OctahedronGeometry(0.06), [s * 0.27, -0.18, 0.32]);
      head('gloss', gold, new THREE.ConeGeometry(0.09, 0.62, 4, 1, true), [s * 0.2, 0.46, 0.2], [0.55, 0, -s * 0.35]);
      head('gloss', gold, new THREE.ConeGeometry(0.11, 0.42, 4, 1, true), [s * 0.36, 0.12, 0], [0, 0, -s * 1.1]);
      head('metal', gold, new THREE.CylinderGeometry(0.02, 0.035, 0.75, 3, 1, true), [s * 0.4, -0.6, 0.2], [0, 0, s * 0.9]);
    }
  },

  constant: (k, [body, light, seam]) => {
    const o = { sides: 24 };
    k.turn('gloss', [[-0.04, 0], [0, 0.14], [0.1, 0.24], [0.3, 0.31], [0.55, 0.33]], body, o);
    k.run('gloss', [0.55, 9.6], [0.33, 0.33], 1, body, o);
    k.turn('gloss', [[9.6, 0.33], [9.85, 0.31], [10, 0.22], [10.06, 0]], body, o);
    for (const y of [1.1, 8.9]) k.run('glow', [y, y + 0.12], [0.34, 0.34], 1, light, o);
    k.run('gloss', [4.97, 5.03], [0.34, 0.34], 1, seam, o);
  },

  /** Six broken sticks tied into one. Locked: its story isn't approved. */
  tuesday: (k, [wood, red, blue, yellow]) => {
    tip(k, yellow, 'gloss');
    k.run('wood', [0.42, 2.3], [0.14, 0.32], 2, grain(wood));
    k.run('gloss', [2.3, 4], [0.36, 0.37], 4, (i, r) => ((i + r) % 2 ? red : '#fff3dc'));
    k.run('wood', [4, 5.6], [0.34, 0.34], 2, grain('#7d4b30'));
    k.run('gloss', [5.6, 7.2], [0.4, 0.4], 1, (i) => (i % 2 ? blue : shade(blue, -0.08)), { sides: 6 });
    k.run('gloss', [7.2, 8.6], [0.37, 0.37], 6, (i, r) => ((i + r) % 5 < 3 ? '#2fa58c' : '#fff3dc'));
    k.run('metal', [8.6, 9.8], [0.36, 0.36], 1, '#cfd3da');
    butt(k, red, 'gloss', 0.38);
    // String round every break.
    for (const y of [2.15, 3.85, 5.45, 7.05, 8.45]) for (let i = 0; i < 2; i++) k.turn('felt', [[y + i * 0.2, 0.36], [y + i * 0.2 + 0.1, 0.45], [y + i * 0.2 + 0.2, 0.36]], shade('#f0e2c0', i ? -0.08 : 0));
  },
};

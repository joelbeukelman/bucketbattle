import * as THREE from 'three';
import { createRng, hashSeed, type PlacedProp } from '@bb/world';
import type { PropKit } from './props';

/** Hand-painted street-art colours (W9): warm and bright, but a step below the musicians' own (W2). */
const ART = { coral: '#d9694c', sun: '#e9ad45', teal: '#2f8f8c', deep: '#255a72', plum: '#6d4a80', rose: '#d67a8e', cream: '#f3e6cb', ink: '#2b2838' } as const;
/** Big painted areas are the same hues with the volume down, so whoever stands on them is the brightest thing there (W2). */
const FIELD = { clay: '#a8664f', green: '#3f7675', deep: '#325f6b', plum: '#5d4c6b', rose: '#a86f77', sand: '#c9a468', worn: '#4a8280' } as const;
const CONCRETE = '#b9b0a8';
const CONCRETE_DARK = '#968d8a';
const STEEL = '#3b3a48';
const STONE = '#d9c8a8';

const HALF_PI = Math.PI / 2;

/** Flat paint on the ground. Each layer sits a few millimetres above the last so nothing flickers; all of it stays below the musicians' rings. */
class Paint {
  constructor(private k: PropKit) {}
  private y(layer: number) {
    return 0.045 + layer * 0.006;
  }
  shape(s: THREE.Shape, color: string, x: number, z: number, layer: number, turn = 0) {
    this.k.add(new THREE.ShapeGeometry(s, 10).rotateX(-HALF_PI), color, [x, this.y(layer), z], [0, turn, 0]);
  }
  rect(w: number, d: number, color: string, x: number, z: number, layer: number, turn = 0) {
    this.k.add(new THREE.PlaneGeometry(w, d).rotateX(-HALF_PI), color, [x, this.y(layer), z], [0, turn, 0]);
  }
  disc(r: number, color: string, x: number, z: number, layer: number, seg = 32) {
    this.k.add(new THREE.CircleGeometry(r, seg).rotateX(-HALF_PI), color, [x, this.y(layer), z]);
  }
  /** Arc from `from` through `sweep` radians; 0 points to +x and angles grow towards -z. */
  ring(r: number, t: number, color: string, x: number, z: number, layer: number, from = 0, sweep = Math.PI * 2) {
    this.k.add(new THREE.RingGeometry(r - t / 2, r + t / 2, Math.max(8, Math.round((sweep * r) / 0.45)), 1, from, sweep).rotateX(-HALF_PI), color, [x, this.y(layer), z]);
  }
  /** A stripe `off` metres to the side of a curve given as x/z points. */
  ribbon(curve: readonly THREE.Vector2[], width: number, color: string, layer: number, off = 0) {
    const side = curve.map((p, i) => {
      const t = curve[Math.min(i + 1, curve.length - 1)]!.clone().sub(curve[Math.max(i - 1, 0)]!).normalize();
      return { p, n: new THREE.Vector2(-t.y, t.x) };
    });
    const edge = (o: number) => side.map(({ p, n }) => new THREE.Vector2(p.x + n.x * o, -(p.y + n.y * o)));
    this.shape(new THREE.Shape([...edge(off - width / 2), ...edge(off + width / 2).reverse()]), color, 0, 0, layer);
  }
  frame(w: number, d: number, t: number, color: string, x: number, z: number, layer: number) {
    for (const s of [-1, 1]) {
      this.rect(w, t, color, x, z + (s * (d - t)) / 2, layer);
      this.rect(t, d - t * 2, color, x + (s * (w - t)) / 2, z, layer);
    }
  }
}

function star(points: number, r1: number, r2: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + HALF_PI;
    const r = i % 2 ? r2 : r1;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s.closePath() as THREE.Shape;
}

function poly(points: readonly (readonly [number, number])[], holes: readonly (readonly (readonly [number, number])[])[] = []) {
  const vec = (l: readonly (readonly [number, number])[]) => l.map(([x, y]) => new THREE.Vector2(x, y));
  const s = new THREE.Shape(vec(points));
  s.holes = holes.map((h) => new THREE.Path(vec(h)));
  return s;
}

/** Fat cut-paper letters for the murals, on a 4 × 5 cell. */
const O = () => poly([[0.8, 0], [3.2, 0], [4, 0.9], [4, 4.1], [3.2, 5], [0.8, 5], [0, 4.1], [0, 0.9]], [[[1.5, 1.4], [1.5, 3.6], [2.5, 3.6], [2.5, 1.4]]]);
const LETTERS: Record<string, () => THREE.Shape> = {
  A: () => poly([[0, 0], [1.3, 0], [1.5, 1], [2.5, 1], [2.7, 0], [4, 0], [2.9, 5], [1.1, 5]], [[[1.7, 2.1], [2, 3.7], [2.3, 2.1]]]),
  B: () => poly([[0, 0], [3.2, 0], [4, 0.8], [4, 2], [3.4, 2.6], [3.8, 3.2], [3.8, 4.2], [3, 5], [0, 5]], [[[1.4, 1.1], [1.4, 1.9], [2.6, 1.9], [2.6, 1.1]], [[1.4, 3.1], [1.4, 3.9], [2.5, 3.9], [2.5, 3.1]]]),
  D: () => poly([[0, 0], [2.9, 0], [4, 1.2], [4, 3.8], [2.9, 5], [0, 5]], [[[1.4, 1.2], [1.4, 3.8], [2.5, 3.8], [2.6, 3.4], [2.6, 1.6], [2.5, 1.2]]]),
  L: () => poly([[0, 0], [3.6, 0], [3.6, 1.4], [1.5, 1.4], [1.5, 5], [0, 5]]),
  M: () => poly([[0, 0], [1.2, 0], [1.2, 2.7], [2, 1.5], [2.8, 2.7], [2.8, 0], [4, 0], [4, 5], [2.9, 5], [2, 3.5], [1.1, 5], [0, 5]]),
  O,
  P: () => poly([[0, 0], [1.4, 0], [1.4, 1.6], [3, 1.6], [4, 2.5], [4, 4.1], [3, 5], [0, 5]], [[[1.4, 2.8], [1.4, 3.9], [2.5, 3.9], [2.5, 2.8]]]),
  U: () => poly([[0.8, 0], [3.2, 0], [4, 0.9], [4, 5], [2.6, 5], [2.6, 1.4], [1.4, 1.4], [1.4, 5], [0, 5], [0, 0.9]]),
};

const MURALS = [
  { word: 'BOOM BAP', wall: '#3a5f8a', bands: [ART.deep, ART.teal, ART.coral], fill: [ART.sun, ART.cream] },
  { word: 'LOUD', wall: '#8a4452', bands: [ART.plum, ART.coral, ART.sun], fill: [ART.cream, '#8fd0c4'] },
];

/** Draws one ground piece; returns false when the kind belongs to the street props instead. */
export function buildGround(k: PropKit, p: PlacedProp): boolean {
  const [w, h, d] = p.span ?? [0, 0, 0];
  const rng = createRng(hashSeed(p.kind, Math.round(p.x * 7 + p.z * 13)));
  const paint = new Paint(k);
  switch (p.kind) {
    case 'court-paint': {
      // Baskets stand at the north and south ends, so the lines run along z.
      const cw = Math.min(15, w - 7);
      const cd = Math.min(19, d - 4.6);
      paint.rect(w - 0.6, d - 0.6, FIELD.clay, 0, 0, 0);
      paint.rect(cw + 1, cd + 1, FIELD.green, 0, 0, 1);
      // A sunburst behind the centre circle: the stage.
      paint.shape(star(14, 4.6, 3), FIELD.deep, 0, 0, 2);
      paint.disc(3, FIELD.sand, 0, 0, 3, 36);
      paint.disc(2.1, '#dcc394', 0, 0, 4, 32);
      paint.frame(cw, cd, 0.14, ART.cream, 0, 0, 5);
      paint.rect(cw - 0.28, 0.14, ART.cream, 0, 0, 5);
      paint.ring(3, 0.14, ART.cream, 0, 0, 6);
      for (const s of [-1, 1]) {
        const end = (s * cd) / 2;
        paint.rect(4.2, 5, FIELD.plum, 0, end - s * 2.5, 3);
        paint.disc(2.1, FIELD.rose, 0, end - s * 5, 2, 28);
        paint.frame(4.2, 5, 0.12, ART.cream, 0, end - s * 2.5, 5);
        paint.ring(2.1, 0.12, ART.cream, 0, end - s * 5, 5);
        // Three-point line: straight along the sides, then an arc over the top of the key.
        const r = Math.min(6.2, cw / 2 - 0.7);
        paint.ring(r, 0.12, ART.cream, 0, end - s * 1.4, 5, s > 0 ? 0 : Math.PI, Math.PI);
        for (const q of [-1, 1]) paint.rect(0.12, 1.4, ART.cream, q * r, end - s * 0.7, 5);
      }
      // Worn spots where everybody shoots from.
      for (let i = 0; i < 9; i++) paint.disc(rng.range(0.25, 0.6), i % 2 ? '#376b6b' : FIELD.worn, rng.range(-cw / 2 + 1, cw / 2 - 1), rng.range(3.4, cd / 2 - 1) * (i % 2 ? 1 : -1), 1.5, 7);
      return true;
    }
    case 'skate-paint': {
      // Poured slabs with joints, and one big hand-painted piece sweeping across them.
      const pw = w - 0.6;
      const pd = d - 0.6;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) paint.rect(pw / 4 - 0.07, pd / 4 - 0.07, ['#aaa19b', '#b3aaa2', '#a29a96', '#b8aea4'][rng.int(0, 3)]!, (-pw * 3) / 8 + (i * pw) / 4, (-pd * 3) / 8 + (j * pd) / 4, 0);
      const wave: [string, number, number][] = [[FIELD.plum, 6.2, 1.5], ['#bd6d55', 4.9, 1.2], ['#d3a558', 3.8, 1.1]];
      // Each stripe runs on a little further than the last, like a brush lifting off.
      for (const [i, [c, r, t]] of wave.entries()) paint.ring(r, t, c, 0, 1, 1 + i, -0.55 - i * 0.22, Math.PI * 1.15 + i * 0.5);
      paint.shape(star(5, 2.9, 1.35), ART.ink, 0.12, 1.16, 5, 0.2);
      paint.shape(star(5, 2.7, 1.25), ART.cream, 0, 1, 6, 0.2);
      // Checker strip along the street edge.
      const n = Math.floor(pw / 0.7);
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) paint.rect(0.7, 0.7, ART.ink, (i - (n - 1) / 2) * 0.7, pd / 2 - 0.35 - j * 0.7, 1);
      // Wheel marks and scuffs.
      for (let i = 0; i < 12; i++) paint.rect(rng.range(0.8, 2.6), 0.07, '#7f7776', rng.range(-pw / 2 + 5, pw / 2 - 2), rng.range(-pd / 2 + 2, pd / 2 - 3), 4, rng.range(-0.7, 0.7));
      return true;
    }
    case 'yard-paint': {
      const path = 4.2;
      // Two tones of flagstone either side of a paler path from the street to the school doors.
      const tile = 2;
      const nx = Math.round(w / tile);
      const nz = Math.round(d / tile);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i + j) % 2) paint.rect(w / nx - 0.05, d / nz - 0.05, i % 3 ? '#c2aa8b' : '#c9a78a', -w / 2 + ((i + 0.5) * w) / nx, -d / 2 + ((j + 0.5) * d) / nz, 0);
      paint.rect(w, path, '#e2d2b2', 0, 0, 1);
      for (const s of [-1, 1]) paint.rect(w, 0.18, '#a8735a', 0, (s * path) / 2, 2);
      // The school crest in front of the doors: where the marching boss drills.
      const cx = -w / 2 + 4.3;
      paint.disc(3.1, '#3b5a86', cx, 0.6, 2, 36);
      paint.ring(2.85, 0.14, ART.sun, cx, 0.6, 3);
      paint.shape(star(8, 2.5, 1.1), ART.sun, cx, 0.6, 3);
      paint.disc(0.95, ART.cream, cx, 0.6, 4, 20);
      if (w < 16 || d < 20) return true;
      // Hopscotch, chalked by a hand that was in a hurry.
      const chalk = [ART.rose, ART.sun, '#8fd0c4', ART.cream];
      const hop: [number, number][] = [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]];
      hop.forEach(([x, y], i) => paint.rect(0.92, 0.92, chalk[i % 4]!, w / 2 - 7.1 + x, d / 2 - 2.4 - y, 2, rng.range(-0.05, 0.05)));
      // Four square.
      for (const [i, [x, z]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) paint.rect(1.9, 1.9, ['#bd6d55', '#d3a558', FIELD.green, FIELD.plum][i]!, -w / 2 + 8.3 + x, -d / 2 + 7.3 + z, 2);
      paint.frame(4.1, 4.1, 0.12, ART.cream, -w / 2 + 8.3, -d / 2 + 7.3, 3);
      // A music staff sweeps in from the south gate and ends at the drummer's feet: follow the tune (W9, F3).
      const gate = new THREE.Vector2(0, d / 2 - 0.5);
      const staff = new THREE.CubicBezierCurve(gate, new THREE.Vector2(0, d / 2 - 6), new THREE.Vector2(cx + 2.6, 7.6), new THREE.Vector2(cx + 1.3, 3)).getSpacedPoints(18);
      paint.ribbon(staff, 2.9, FIELD.green, 1.5);
      for (let i = -2; i <= 2; i++) paint.ribbon(staff, 0.09, ART.cream, 1.8, i * 0.5);
      const notes: [number, number][] = [[2, 0.75], [5, -0.25], [8, -1], [11, 0.5], [14, -0.5]];
      notes.forEach(([i, o], n) => {
        const p = staff[i]!;
        const t = staff[i + 1]!.clone().sub(p).normalize();
        const turn = Math.atan2(-t.y, t.x) - HALF_PI;
        const c = [ART.sun, ART.rose, ART.cream][n % 3]!;
        const [nx, nz] = [p.x - t.y * o, p.y + t.x * o];
        const head = new THREE.Shape();
        head.absellipse(0, 0, 0.42, 0.31, 0, Math.PI * 2, false, 0.35);
        paint.shape(head, c, nx, nz, 3, turn);
        // The stem stands on the right of the head, up the staff's own left-to-right.
        const across = new THREE.Vector2(Math.cos(turn), -Math.sin(turn));
        const up = new THREE.Vector2(-Math.sin(turn), -Math.cos(turn));
        paint.rect(0.1, 1.4, c, nx + across.x * 0.36 + up.x * 0.72, nz + across.y * 0.36 + up.y * 0.72, 3, turn);
        if (n % 2) paint.rect(0.5, 0.13, c, nx + across.x * 0.56 + up.x * 1.32, nz + across.y * 0.56 + up.y * 1.32, 3, turn - 0.5);
      });
      return true;
    }
    case 'hoop': {
      // Scaled for 2× people: the rim is at 4.5 m.
      k.box(0.7, 0.12, 0.7, CONCRETE_DARK, [0, 0, 0]);
      k.cyl(0.13, 0.17, 4.6, STEEL, [0, 0, 0], undefined, 7);
      k.cyl(0.26, 0.26, 1.7, ART.sun, [0, 0.12, 0], undefined, 7);
      k.box(0.16, 0.16, 1.3, STEEL, [0, 4.5, 0.6]);
      k.box(0.12, 0.12, 1.4, STEEL, [0, 4, 0.55], [-0.62, 0, 0]);
      k.box(2.7, 1.75, 0.1, ART.cream, [0, 4.2, 1.25]);
      for (const face of [0.06, -0.06]) {
        const z = 1.25 + face;
        for (const [bw, bh, x, y] of [[2.7, 0.12, 0, 4.2], [2.7, 0.12, 0, 5.83], [0.12, 1.75, -1.29, 4.2], [0.12, 1.75, 1.29, 4.2], [0.95, 0.09, 0, 5.2], [0.09, 0.7, -0.43, 4.55], [0.09, 0.7, 0.43, 4.55]] as const) k.box(bw, bh, 0.02, ART.coral, [x, y, z]);
      }
      k.add(new THREE.TorusGeometry(0.44, 0.045, 5, 14), '#e8562f', [0, 4.45, 1.8], [HALF_PI, 0, 0]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        k.box(0.028, 0.72, 0.028, '#f6efe0', [Math.cos(a) * 0.29, 3.76, 1.8 + Math.sin(a) * 0.29], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]);
      }
      k.add(new THREE.TorusGeometry(0.33, 0.02, 3, 10), '#f6efe0', [0, 4.08, 1.8], [HALF_PI, 0, 0]);
      return true;
    }
    case 'bleachers': {
      const rows = 3;
      const run = d / rows;
      for (let i = 0; i < rows; i++) {
        const z = d / 2 - run * (i + 0.5);
        const y = ((i + 1) * h) / rows;
        k.box(w, 0.1, run * 0.62, i % 2 ? '#cf9a5c' : '#c0874e', [0, y - 0.1, z + run * 0.1]);
        k.box(w, 0.06, run * 0.36, '#8d8f9b', [0, y - h / rows + 0.02, z + run * 0.45]);
      }
      for (let i = 0; i <= 4; i++) {
        const x = (-w / 2 + 0.2) + (i * (w - 0.4)) / 4;
        for (let j = 0; j < rows; j++) k.box(0.1, ((j + 1) * h) / rows - 0.1, 0.1, STEEL, [x, 0, d / 2 - run * (j + 0.5)]);
        k.box(0.09, 0.09, Math.hypot(d, h) * 0.86, STEEL, [x, h * 0.42, 0], [Math.atan2(h, d), 0, 0]);
      }
      // Things left behind: a jacket, a bag, a cup.
      k.box(0.8, 0.14, 0.5, ART.teal, [w * 0.22, h / 3, d / 2 - run * 0.4], [0, 0.3, 0]);
      k.box(0.55, 0.62, 0.34, ART.rose, [-w * 0.3, (h * 2) / 3, 0.05], [-0.15, 0.4, 0]);
      k.cyl(0.1, 0.07, 0.24, ART.cream, [w * 0.05, h, -d / 2 + run * 0.5]);
      return true;
    }
    case 'mural': {
      const m = MURALS[p.v > 0.5 ? 1 : 0]!;
      k.box(w, h, d, m.wall, [0, 0, 0]);
      k.box(w + 0.24, 0.16, d + 0.24, STONE, [0, h, 0]);
      const front = d / 2;
      const face = (s: THREE.Shape, c: string, x: number, y: number, layer: number, scale = 1, tilt = 0) => k.add(new THREE.ShapeGeometry(s, 8).scale(scale, scale, 1), c, [x, y, front + 0.012 * layer], [0, 0, tilt]);
      // Diagonal colour bands, cut to the wall's height.
      const bw = w / 7;
      for (let i = 0; i < 7; i++) {
        if (i % 2) continue;
        const x = -w / 2 + i * bw;
        face(poly([[x, 0.02], [x + bw * 0.62, 0.02], [Math.min(w / 2, x + bw * 1.2), h], [Math.min(w / 2, x + bw * 0.58), h]]), m.bands[(i / 2) % 3]!, 0, 0, 1);
      }
      const rays = star(12, h * 0.46, h * 0.3);
      face(rays, ART.rose, -w * 0.41, h * 0.55, 2);
      face(rays, ART.teal, w * 0.41, h * 0.5, 2, 1, 0.13);
      const letters = [...m.word];
      const size = Math.min((h * 0.72) / 5, (w * 0.84) / (letters.length * 4.5));
      let x = -(letters.length * 4.5 * size) / 2;
      letters.forEach((l, i) => {
        const make = LETTERS[l];
        const y = h * 0.52 - 2.5 * size + (i % 2 ? 0.1 : -0.06);
        const tilt = (i % 2 ? 1 : -1) * 0.05;
        if (make) {
          // Hard drop shadow, then the letter: reads at phone size.
          face(make(), ART.ink, x + size * 0.42, y - size * 0.42, 3, size, tilt);
          face(make(), ART.ink, x + size * 0.2, y - size * 0.2, 4, size, tilt);
          face(make(), m.fill[i % 2]!, x, y, 5, size, tilt);
          if (rng.chance(0.6)) face(poly([[0, 0], [0.1, 0], [0.1, -rng.range(0.3, 0.6)], [0, -rng.range(0.3, 0.6)]]), m.fill[i % 2]!, x + size * 0.6, y + 0.02, 5);
        }
        x += 4.5 * size;
      });
      return true;
    }
    case 'fence': {
      const posts = Math.max(2, Math.round(w / 3));
      for (let i = 0; i <= posts; i++) k.cyl(0.06, 0.06, h, STEEL, [-w / 2 + (i * w) / posts, 0, 0], undefined, 5);
      for (const y of [0.15, h * 0.5, h - 0.06]) k.box(w, 0.07, 0.07, STEEL, [0, y, 0]);
      // Chain link as crossed strips, clipped to the frame; seen from the front only.
      const step = 0.75;
      for (const s of [-1, 1])
        for (let i = 0; i < Math.floor((w - h) / step); i++) k.add(new THREE.PlaneGeometry(0.035, h * Math.SQRT2 * 0.98), '#8f93a3', [-w / 2 + h / 2 + (i + 0.5) * step, h / 2, 0.02 * s], [0, 0, (s * Math.PI) / 4]);
      return true;
    }
    case 'quarter-pipe': {
      const deck = 1.25;
      const run = d - deck;
      const STEPS = 9;
      // Profile from the lip to the ground: a true circle arc, as poured concrete is.
      const arc = (off: number) => Array.from({ length: STEPS + 1 }, (_, i) => {
        const a = (i / STEPS) * HALF_PI * 0.86;
        const sx = Math.sin(HALF_PI * 0.86);
        const cy = 1 - Math.cos(HALF_PI * 0.86);
        return [d / 2 - (Math.sin(a) / sx) * run + off * Math.sin(a), ((1 - Math.cos(a)) / cy) * h + off * Math.cos(a)] as [number, number];
      });
      const slice = (width: number, color: string, x: number, off: number) => {
        const top = arc(off);
        const profile: [number, number][] = off ? [...top, ...arc(0).reverse()] : [...top, [-d / 2, h], [-d / 2, 0]];
        k.add(new THREE.ExtrudeGeometry(poly(profile), { depth: width, bevelEnabled: false }).rotateY(-HALF_PI).translate(width / 2, 0, 0), color, [x, 0, 0]);
      };
      slice(w, CONCRETE, 0, 0);
      const bands = [ART.coral, ART.sun, ART.teal];
      bands.forEach((c, i) => slice(1.1, c, w * 0.18 + (i - 1) * 1.25, 0.015));
      slice(0.08, CONCRETE_DARK, -w * 0.1, 0.012);
      slice(0.08, CONCRETE_DARK, -w * 0.32, 0.012);
      // Steel coping at the lip.
      k.cyl(0.09, 0.09, w, '#d5563c', [-w / 2, h + 0.02, -d / 2 + deck], [0, 0, -HALF_PI], 6);
      // Railing along the back of the deck.
      const n = Math.round(w / 2.2);
      for (let i = 0; i <= n; i++) k.box(0.07, 1.1, 0.07, STEEL, [-w / 2 + 0.08 + (i * (w - 0.16)) / n, h, -d / 2 + 0.1]);
      for (const y of [0.55, 1.05]) k.box(w, 0.07, 0.07, STEEL, [0, h + y, -d / 2 + 0.1]);
      return true;
    }
    case 'funbox': {
      const flat = d * 0.36;
      k.add(new THREE.ExtrudeGeometry(poly([[-d / 2, 0], [-flat / 2, h], [flat / 2, h], [d / 2, 0]]), { depth: w, bevelEnabled: false }).rotateY(-HALF_PI).translate(w / 2, 0, 0), CONCRETE, [0, 0, 0]);
      // Chevrons painted up the near slope, and a painted top.
      k.box(w - 0.5, 0.012, flat - 0.4, ART.teal, [0, h, 0]);
      const slope = Math.atan2(h, (d - flat) / 2);
      const len = Math.hypot(h, (d - flat) / 2);
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(w * 0.42, 0.015, 0.3, i % 2 ? ART.cream : ART.coral, [s * w * 0.18, h / 2 + (1 - i) * 0.62 * Math.sin(slope), flat / 2 + (Math.cos(slope) * len) / 2 - (1 - i) * 0.62 * Math.cos(slope)], [slope, 0, 0]);
      // Side ledge to grind.
      k.box(0.55, h + 0.4, flat, CONCRETE_DARK, [-w / 2 - 0.1, 0, 0]);
      k.box(0.62, 0.08, flat + 0.06, '#d5563c', [-w / 2 - 0.1, h + 0.36, 0]);
      return true;
    }
    case 'grind-rail':
      k.cyl(0.08, 0.08, w, ART.sun, [-w / 2, h, 0], [0, 0, -HALF_PI], 6);
      for (const s of [-1, 0, 1]) {
        k.box(0.09, h, 0.09, STEEL, [s * w * 0.42, 0, 0]);
        k.box(0.34, 0.05, 0.34, STEEL, [s * w * 0.42, 0.05, 0]);
      }
      return true;
    case 'ledge': {
      k.box(w, h, d, CONCRETE_DARK, [0, 0, 0]);
      k.box(w + 0.08, 0.1, d + 0.08, '#cfc4b6', [0, h - 0.04, 0]);
      const n = Math.round(w / 0.45);
      for (let i = 0; i < n; i++) k.box(w / n, h * 0.4, 0.02, i % 2 ? ART.ink : ART.cream, [-w / 2 + ((i + 0.5) * w) / n, h * 0.22, d / 2]);
      // A board parked on top, wheels up.
      k.box(1.5, 0.05, 0.42, ART.rose, [w * 0.2, h + 0.16, 0], [0, 0.4, 0]);
      for (const s of [-1, 1]) for (const q of [-1, 1]) k.cyl(0.08, 0.08, 0.08, ART.cream, [w * 0.2 + s * 0.48, h + 0.06, q * 0.13 - s * 0.2], undefined, 6);
      return true;
    }
    case 'clock-tower': {
      // The school yard's monument (REF-006): a painted obelisk with clock faces.
      k.box(3.4, 0.4, 3.4, STONE, [0, 0, 0]);
      k.box(2.7, 0.45, 2.7, '#c9b48f', [0, 0.4, 0]);
      const y0 = 0.85;
      const tall = 5.6;
      // Four-sided cylinders are square prisms; a quarter turn squares them to the street.
      const r = Math.SQRT2;
      k.cyl(0.72 * r, 1.05 * r, tall, ART.coral, [0, y0, 0], [0, Math.PI / 4, 0], 4);
      k.box(1.98, 0.22, 1.98, ART.cream, [0, y0 + 1.1, 0]);
      k.box(1.8, 0.2, 1.8, ART.cream, [0, y0 + tall, 0]);
      k.cyl(0.02, 0.86 * r, 1.5, '#b04a38', [0, y0 + tall + 0.2, 0], [0, Math.PI / 4, 0], 4);
      k.cyl(0.1, 0.1, 0.5, ART.sun, [0, y0 + tall + 1.6, 0], undefined, 6);
      // Two faces are enough: the camera never sees the others. Five past three: school's out.
      for (const turn of [0, HALF_PI]) {
        const on = (geo: THREE.BufferGeometry, c: string, x: number, y: number, z: number, roll = 0, glow = 0) => {
          geo.rotateZ(roll).translate(x, y, z).rotateY(turn);
          k.add(geo, c, [0, y0 + 4.5, 0], undefined, glow);
        };
        on(new THREE.CylinderGeometry(0.66, 0.66, 0.16, 20).rotateX(HALF_PI), ART.ink, 0, 0, 0.8);
        on(new THREE.CircleGeometry(0.56, 20), '#fff0cf', 0, 0, 0.89, 0, 1.05);
        on(new THREE.PlaneGeometry(0.08, 0.34).translate(0, 0.17, 0), ART.ink, 0, 0, 0.9, -HALF_PI * 1.03);
        on(new THREE.PlaneGeometry(0.06, 0.48).translate(0, 0.24, 0), ART.ink, 0, 0, 0.905, -0.52);
        on(new THREE.BoxGeometry(0.5, 0.95, 0.1), ART.deep, 0, -2.45, 0.93);
      }
      // Flowers round the foot.
      for (let i = 0; i < 16; i++) {
        const side = i % 4;
        const u = -1.2 + Math.floor(i / 4) * 0.8;
        const [x, z] = side === 0 ? [u, 1.52] : side === 1 ? [1.52, u] : side === 2 ? [u, -1.52] : [-1.52, u];
        k.blob(0.24, i % 3 ? '#7d9a4c' : '#64854a', [x, 0.5, z], [i, i, 0]);
        if (i % 2) k.blob(0.12, [ART.rose, ART.sun, ART.cream][i % 3]!, [x, 0.74, z], [i, 0, i]);
      }
      return true;
    }
    case 'flagpole':
      k.cyl(0.4, 0.5, 0.35, STONE, [0, 0, 0], undefined, 8);
      k.cyl(0.05, 0.08, 7.2, '#d8d4d0', [0, 0.3, 0], undefined, 6);
      k.blob(0.14, ART.sun, [0, 7.6, 0]);
      return true;
    case 'tree-box':
      k.box(2.4, 0.5, 2.4, '#a5745a', [0, 0, 0]);
      k.box(2.6, 0.12, 2.6, '#d3b28c', [0, 0.45, 0]);
      k.box(2, 0.03, 2, '#5f4638', [0, 0.57, 0]);
      for (let i = 0; i < 6; i++) k.blob(0.26, i % 2 ? '#7d9a4c' : '#64854a', [Math.cos(i * 1.05) * 0.8, 0.68, Math.sin(i * 1.05) * 0.8], [i, i, 0]);
      return true;
    case 'bike-rack': {
      const n = 4;
      for (let i = 0; i < n; i++) k.add(new THREE.TorusGeometry(0.42, 0.045, 4, 9, Math.PI), '#8d93a6', [-w / 2 + ((i + 0.5) * w) / n, 0.42, 0], [0, HALF_PI, 0]).box(0.09, 0.42, 0.09, '#8d93a6', [-w / 2 + ((i + 0.5) * w) / n, 0, 0.42]).box(0.09, 0.42, 0.09, '#8d93a6', [-w / 2 + ((i + 0.5) * w) / n, 0, -0.42]);
      // One bike.
      const x = -w / 2 + 1.05;
      for (const z of [-0.72, 0.72]) k.add(new THREE.TorusGeometry(0.46, 0.05, 4, 14), ART.ink, [x, 0.5, z], [0, HALF_PI, 0]);
      const tube = (y1: number, z1: number, y2: number, z2: number, c: string) => k.box(0.07, Math.hypot(y2 - y1, z2 - z1), 0.07, c, [x, y1, z1], [Math.atan2(z2 - z1, y2 - y1), 0, 0]);
      tube(0.5, -0.72, 1.02, -0.28, ART.coral);
      tube(0.5, -0.05, 1.12, -0.32, ART.coral);
      tube(0.5, -0.05, 1.06, 0.5, ART.coral);
      tube(1.02, -0.28, 1.06, 0.5, ART.coral);
      tube(0.5, 0.72, 1.3, 0.46, ART.ink);
      k.box(0.7, 0.06, 0.06, ART.ink, [x, 1.28, 0.46]);
      k.box(0.2, 0.08, 0.36, ART.ink, [x, 1.12, -0.34]);
      return true;
    }
    case 'low-wall': {
      k.box(w, h * 0.5, d, '#b0644a', [0, 0, 0]);
      k.box(w + 0.1, 0.1, d + 0.12, STONE, [0, h * 0.5, 0]);
      const n = Math.max(2, Math.round(w / 0.7));
      for (let i = 0; i <= n; i++) k.box(0.06, h * 0.55, 0.06, STEEL, [-w / 2 + 0.1 + (i * (w - 0.2)) / n, h * 0.55, 0]);
      k.box(w, 0.08, 0.1, STEEL, [0, h * 1.08, 0]);
      for (const s of [-1, 1]) k.box(0.5, h * 1.3, 0.5, '#a05a43', [s * (w / 2 - 0.25), 0, 0]).box(0.62, 0.12, 0.62, STONE, [s * (w / 2 - 0.25), h * 1.3, 0]);
      return true;
    }
    case 'school-bus': {
      const y = '#e6a92f';
      k.box(2.36, 1.7, 7, y, [0, 0.75, -0.7]);
      k.box(2.2, 0.2, 6.8, '#efd9a0', [0, 2.45, -0.7]);
      k.box(2, 0.95, 1.6, y, [0, 0.75, 3.5]);
      k.box(2.42, 0.2, 9, ART.ink, [0, 0.62, -0.05]);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) k.box(0.04, 0.62, 0.8, '#3a4c74', [s * 1.18, 1.62, -3.5 + i * 1.06]);
        k.box(0.04, 0.1, 6.8, ART.ink, [s * 1.19, 1.3, -0.7]);
        k.box(0.04, 0.1, 6.8, ART.ink, [s * 1.19, 1.05, -0.7]);
        for (const z of [-2.8, 3.1]) {
          k.cyl(0.52, 0.52, 0.3, '#26242e', [s * 1.02 + 0.15, 0.52, z], [0, 0, HALF_PI], 11);
          k.cyl(0.24, 0.24, 0.32, '#c9c4bc', [s * 1.02 + 0.16, 0.52, z], [0, 0, HALF_PI], 7);
        }
        k.box(0.34, 0.26, 0.05, '#fff0c4', [s * 0.72, 1.05, 4.3], undefined, 1);
        k.box(0.3, 0.2, 0.05, '#ff8a4a', [s * 0.85, 2.14, 2.8], undefined, 1.2);
      }
      k.box(2, 0.7, 0.05, '#3a4c74', [0, 1.62, 2.8]);
      // Stop sign folded on the driver's side.
      k.cyl(0.3, 0.3, 0.05, '#c8443a', [1.24, 1.25, 1.9], [0, 0, -HALF_PI], 8);
      return true;
    }
    default:
      return false;
  }
}

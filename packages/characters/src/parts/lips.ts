import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Dims, Rig } from '../rig';
import { mat, mix } from '../geometry';
import { mouthLayout, mouthZ } from './body';

/** Writes the mouth's points, in the space of the head, for a `curve` (-1 frown to 1 smile) and how far it is `open`. */
export type MouthShape = (curve: number, open: number, out: Float32Array) => void;

/** Facets across the mouth, and down its inside: enough to follow the curve of the face. */
const ACROSS = 10;
const INSIDE = 5;
/** Lips in shares of the head's height: how wide to one side, how tall, how far they stand out. */
const WIDE = 0.2;
const UPPER = 0.06;
const LOWER = 0.078;
const OUT = 0.044;
/** The dark line between shut lips. */
const LINE = 0.013;

/** The front of the face around the mouth, measured once: the lips ask for it hundreds of times a frame. */
function surface(d: Dims, wide: number, low: number, high: number) {
  const N = 28;
  const z = Array.from({ length: (N + 1) ** 2 }, (_, i) => mouthZ(d, ((i % (N + 1)) / N) * wide, low + (Math.floor(i / (N + 1)) / N) * (high - low)));
  return (x: number, y: number) => {
    // Both halves of a face are alike.
    const a = Math.min(N - 1e-6, (Math.abs(x) / wide) * N);
    const b = Math.min(N - 1e-6, Math.max(0, ((y - low) / (high - low)) * N));
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const at = (p: number, q: number) => z[q * (N + 1) + p]!;
    const row = (q: number) => at(i, q) + (at(i + 1, q) - at(i, q)) * (a - i);
    return row(j) + (row(j + 1) - row(j)) * (b - j);
  };
}

/**
 * A mouth with full lips, for the battle version: a shaded upper lip with a dip in the middle, a lower one that catches the light, and
 * teeth and a tongue behind them. It is one surface with a fixed set of facets, so `setFace` can bend it into any expression in place.
 */
export function buildLips(def: CharacterDef, d: Dims, rig: Rig) {
  const h = d.headH;
  const { y: mid } = mouthLayout(d);
  const wide = WIDE * h * (0.5 + 0.5 * (d.measured?.mouth ?? 1));
  const { lips: full } = def.face;
  const rose = '#a8433a';
  const upper = mix(mix(def.skin, rose, 0.3), '#1a0806', 0.34);
  const lower = mix(mix(def.skin, rose, 0.34), '#ffd9c4', 0.1);
  const crease = mix(def.skin, '#2a0c08', 0.62);
  const us = Array.from({ length: ACROSS + 1 }, (_, i) => (i / ACROSS) * 2 - 1);
  /** 1 in the middle, 0 at the corners. */
  const arch = (u: number, p: number) => Math.max(0, 1 - Math.abs(u) ** p);
  const bow = (u: number) => 1 - 0.3 * Math.exp(-((u / 0.13) ** 2)) + 0.12 * Math.exp(-(((Math.abs(u) - 0.3) / 0.16) ** 2));
  const bump = (u: number) => 0.3 + 0.7 * arch(u, 2);

  const face = surface(d, wide * 1.6, h * 0.012, mid + h * 0.26);

  const colors: string[] = [];
  let out: Float32Array | null = null;
  let n = 0;
  const point = ([x, y, z]: readonly number[]) => {
    if (out) out.set([x!, y!, z!], n);
    n += 3;
  };
  const quad = (a: readonly number[], b: readonly number[], c: readonly number[], e: readonly number[], color: string) => {
    if (!out) colors.push(color, color);
    for (const p of [a, b, c, a, c, e]) point(p);
  };

  const smirk = 1.9 * (d.measured?.smirk ?? 1);
  const draw = (curve: number, open: number) => {
    const up = Math.max(0, curve);
    const W = wide * (1 + 0.32 * up - 0.34 * open * (1 - up));
    // Surprise is round: an open mouth loses the frown.
    const line = (u: number) => mid + h * (curve > 0 ? curve * (0.105 * Math.abs(u) ** (1.9 + (smirk - 1.9) * (1 - open)) - 0.022) : curve * (1 - 0.75 * open) * (0.095 * Math.abs(u) ** 1.7 - 0.02));
    // An open mouth stops short of the chin. Where the chin is close, the upper lip lifts instead.
    const want = h * 0.2 * open;
    const drop = Math.min(want, (mid - h * (0.045 + LOWER * 0.8 * full)) / 0.86);
    const lift = Math.min((want - drop) * 0.7, h * 0.055);
    /** 0 shut to 1 open: the inside sinks from between the lips to the face behind them. */
    const deep = Math.min(1, (drop + lift) / (h * 0.05));
    const seam = (u: number) => (h * LINE * (0.35 + 0.65 * arch(u, 2))) / 2;
    const top = (u: number) => line(u) + (drop * 0.22 + lift) * arch(u, 2) + seam(u);
    const bottom = (u: number) => line(u) - drop * 0.86 * arch(u, 2.6) ** 0.8 - seam(u);
    const thin = 1 - 0.22 * up - 0.12 * open;
    const tall = (u: number) => h * (UPPER * full * thin * arch(u, 2.1) * bow(u) + 0.004);
    const low = (u: number) => h * (LOWER * full * thin * arch(u, 2.4) + 0.003);
    const at = (u: number, y: number, forward: number) => [u * W, y, face(u * W, y) + forward * h] as const;
    const strip = (rows: ((u: number) => readonly number[])[], paint: string[]) => {
      const p = rows.map((row) => us.map((u) => row(u)));
      for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < ACROSS; i++) quad(p[r]![i]!, p[r + 1]![i]!, p[r + 1]![i + 1]!, p[r]![i + 1]!, paint[r]!);
    };
    const out = OUT * (0.6 + 0.4 * full);

    const back = (u: number) => 0.012 + out * 0.6 * bump(u) * (1 - deep);
    strip(Array.from({ length: INSIDE + 1 }, (_, r) => (u: number) => at(u, top(u) + ((bottom(u) - top(u)) * r) / INSIDE, back(u))), Array<string>(INSIDE).fill('#35100e'));
    // Teeth hang from the upper lip as one bright band. Both they and the tongue fold away as the mouth shuts.
    const band = Math.min((drop + lift) * 0.62, h * (0.045 + 0.02 * up)) * deep;
    strip([(u) => at(u * 0.9, top(u * 0.9), back(u) + 0.008), (u) => at(u * 0.9, top(u * 0.9) - band * arch(u, 5), back(u) + 0.01)], ['#f3efe6']);
    const tongue = (u: number, k: number) => at(u * 0.52, bottom(u * 0.52) + drop * 0.34 * k * deep * arch(u, 2), back(u) + 0.004 + 0.006 * k);
    strip([(u) => tongue(u, 1), (u) => tongue(u, 0)], ['#c9524a']);
    // The upper lip leans out over the mouth, so it sits in shade; the lower one faces up.
    strip([(u) => at(u, top(u) + tall(u), 0.001), (u) => at(u, top(u) + tall(u) * 0.3, 0.008 + out * bump(u)), (u) => at(u, top(u), 0.008 + out * bump(u) * 0.72)], [upper, mix(upper, '#1a0806', 0.18)]);
    strip([(u) => at(u, bottom(u), 0.008 + out * bump(u) * 0.74), (u) => at(u, bottom(u) - low(u) * 0.66, 0.008 + out * 0.95 * bump(u)), (u) => at(u, bottom(u) - low(u) * 1.12, 0.002)], [lower, mix(lower, '#ffd9c4', 0.1)]);
    // The shade under the lower lip.
    const under = (u: number, k: number) => at(u * 0.5, bottom(u * 0.5) - low(u * 0.5) * 1.12 - h * k * arch(u, 2), 0.006);
    strip([(u) => under(u, 0), (u) => under(u, 0.018)], [mix(def.skin, '#2a0c08', 0.24)]);
    // A smile digs in at the corners.
    for (const sx of [1, -1]) {
      const c = (du: number, dy: number) => at(sx * (1 + du * up), line(1) + dy * up * h, 0.008);
      const [a, b, e, f] = [c(0, -0.022), c(0.13, 0.03), c(0.05, 0.036), c(-0.04, 0)];
      if (sx > 0) quad(a, b, e, f, crease);
      else quad(f, e, b, a, crease);
    }
  };

  draw(0, 0);
  const start = new Float32Array(n);
  const shape: MouthShape = (curve, open, into) => {
    out = into;
    n = 0;
    draw(curve, open);
  };
  shape(0, 0, start);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(start, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors.flatMap((c) => { const { r, g, b } = new THREE.Color(c); return [r, g, b, r, g, b, r, g, b]; })), 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat(lower));
  // consolidate() keeps track of where these points end up, so they can still move.
  mesh.userData.mouth = shape;
  // The cast's deadpan is a mild frown: a full one is kept for a wince.
  Object.assign(rig.Head.userData, { deadpan: def.face.mouth * (def.face.mouth > 0 ? 0.8 : 0.55) });
  rig.Head.add(mesh);
}

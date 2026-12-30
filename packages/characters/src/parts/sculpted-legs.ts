import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Weigh } from '../consolidate';
import type { Dims } from '../rig';
import { box, disc, loft, lump, mat, mix, noise, plate, ribbon, ringAt, shade, torus, type LoftOpts, type Ring } from '../geometry';
import { hide, SIDES, step, type Point, type Put } from './sculpted';

/** Trousers, long shorts, socks, and every laced shoe of the sculpted form. Sizes are shares of standing height. */

/** Trouser outlines from hip (0) to ankle (1): [how far down, half width]. Bunches are drawn, not simulated. */
const LEG = {
  'cargo-pants': [[-0.06, 0.034], [0.21, 0.034], [0.42, 0.04], [0.55, 0.0365], [0.61, 0.04], [0.69, 0.0385], [0.75, 0.033], [0.8, 0.044], [0.86, 0.04], [0.9, 0.031], [1, 0.022]],
  // Slack at the knee, or stacked on the shoe when they are ripped.
  'skinny-jeans': [[-0.06, 0.024], [0.09, 0.025], [0.36, 0.0205], [0.42, 0.0235], [0.445, 0.021], [0.47, 0.024], [0.5, 0.0215], [0.53, 0.023], [0.58, 0.0195], [1, 0.0165]],
  ripped: [[-0.06, 0.0155], [0.13, 0.0155], [0.39, 0.0178], [0.55, 0.0205], [0.69, 0.0225], [0.73, 0.0248], [0.765, 0.022], [0.8, 0.0255], [0.84, 0.0215], [0.88, 0.0235], [1, 0.02]],
  trousers: [[-0.06, 0.018], [0.12, 0.0175], [0.52, 0.0148], [0.8, 0.0138], [0.835, 0.0205], [0.87, 0.0215], [0.9, 0.0148], [0.91, 0.026], [0.975, 0.0235], [0.985, 0.017], [1.03, 0.0245]],
} satisfies Record<string, [number, number][]>;

/** The waistband carries on up inside a top that ends high, so nobody has daylight round the middle. */
export function tuck(d: Dims): Ring[] {
  const hem = d.torso[0]!;
  if (hem.y < d.hipY + d.H * 0.03) return [];
  return [0.004, 0.035].map((up) => ({ y: Math.max(hem.y, d.hipY + d.H * 0.052) + d.H * up, rx: hem.rx * 0.88, rz: (hem.rz ?? hem.rx) * 0.88, z: hem.z, n: 2.6 }));
}

export function trousers(def: CharacterDef, d: Dims, put: Put) {
  const { H, hipY, kneeY, ankleY } = d;
  const m = d.measured!;
  const b = def.bottom;
  const s = def.socks;
  const k = def.body.build;
  const cloth = mat(b.color, 'cloth');
  const down = (y: number) => THREE.MathUtils.clamp((hipY - y) / (hipY - ankleY), 0, 1);
  const z = (y: number) => d.ankleZ * down(y) ** 0.9;
  const short = b.kind === 'shorts' || b.kind === 'baggy-shorts';
  const camo = [b.color, b.color2 ?? shade(b.color, -0.1), mix(b.color, '#a08a52', 0.65), mix(b.color, '#14180e', 0.7)];
  const print: LoftOpts['paint'] | undefined = b.kind === 'cargo-pants' ? ({ row, col }) => camo[Math.floor(noise(Math.floor((row + col * 0.6) / 1.7), Math.floor((col + row * 1.4) / 2), 3) * 4)]! : undefined;

  // The seat: a high waistband for long shorts, otherwise just enough to close the top.
  if (b.kind === 'baggy-shorts') {
    const waist = hipY + d.torsoLen * 0.29;
    put('Hips', loft([{ y: hipY - H * 0.035, rx: H * 0.062, rz: H * 0.05, n: 3 }, { y: hipY + H * 0.012, rx: H * 0.071, rz: H * 0.057, n: 3 }, { y: waist - H * 0.03, rx: H * 0.063, rz: H * 0.053, n: 2.8 }, { y: waist - H * 0.026, rx: H * 0.0635, rz: H * 0.054, n: 2.8 }, { y: waist, rx: H * 0.061, rz: H * 0.053, n: 2.8 }], { segments: 12, jitter: 0.02, paint: ({ row }) => (row === 3 ? shade(b.color, 0.025) : b.color) }), cloth);
    // Pocket seams.
    for (const sx of [1, -1]) {
      const g = box(H * 0.03, H * 0.0025, H * 0.002);
      g.rotateZ(sx * -0.75);
      g.translate(sx * H * 0.042, waist - H * 0.055, H * 0.0525);
      put('Hips', g, mat(shade(b.color, 0.09)));
    }
  } else {
    const [w, dp] = { shorts: [0.08, 0.046], 'cargo-pants': [0.079, 0.05], 'skinny-jeans': [0.064, 0.044], trousers: [0.052, 0.04] }[b.kind];
    put('Hips', loft([{ y: hipY - H * 0.022, rx: H * w! * 0.86, rz: H * dp! * 0.86, n: 2.8 }, { y: hipY + H * 0.004, rx: H * w!, rz: H * dp!, n: 2.8 }, { y: hipY + H * 0.05, rx: H * w!, rz: H * dp!, n: 2.6 }, ...tuck(d)], { segments: 10, paint: print }), cloth);
  }

  for (const [side, sx] of SIDES) {
    /** The legs drift apart towards the shoes. */
    const x = (y: number) => sx * (d.hipX + H * m.stance * down(y));
    const bend: Weigh = (p) => {
      const low = 1 - step(p.y, kneeY - H * 0.025, kneeY + H * 0.025);
      const hip = step(p.y, hipY - H * 0.03, hipY + H * 0.02) * 0.8;
      return [['Hips', hip], [`${side}UpLeg`, Math.max(0, 1 - low - hip)], [`${side}Leg`, low]];
    };
    const hang: Weigh = (p) => {
      const top = step(p.y, hipY - H * 0.03, hipY + H * 0.02);
      return [['Hips', top], [`${side}UpLeg`, 1 - top]];
    };
    if (!short) {
      const kind = b.kind === 'skinny-jeans' && b.color2 ? 'ripped' : (b.kind as keyof typeof LEG);
      const at = (t: number) => hipY - t * (hipY - ankleY);
      const rings = LEG[kind].map(([t, r]): Ring => ({ y: at(t!), rx: H * r! * k, rz: H * r! * 1.12 * k, x: x(at(t!)), z: z(at(t!)), n: 2.5 })).reverse();
      // Creases run at a slant: every other column of a bunch sits lower.
      const slack: LoftOpts['shape'] = (p, a, row) => void (row > 0 && row < rings.length - 3 && (p.y += Math.sin(a + row * 1.7) * H * (kind === 'cargo-pants' ? 0.005 : 0.0035)));
      put(`${side}UpLeg`, loft(rings, { segments: kind === 'cargo-pants' ? 12 : 9, jitter: kind === 'cargo-pants' ? 0.1 : 0.05, seed: 5 + sx, shape: slack, paint: print ?? (({ row, col }) => shade(b.color, (noise(row, col, 3 + sx) - 0.5) * 0.006)) }), cloth, bend);
      if (kind === 'cargo-pants') {
        const y = at(0.44);
        const r = ringAt(rings, y);
        const pocket = (h: number, dy: number, out: number, color: string) => {
          const g = box(H * out, H * h, H * 0.058, { taperX: 0.8 });
          g.translate(r.x + sx * (r.rx + H * 0.002), y + H * dy, r.z);
          put(`${side}Leg`, g, mat(color, 'cloth'));
        };
        pocket(0.05, -0.008, 0.016, camo[2]!);
        pocket(0.016, 0.02, 0.021, camo[1]!);
      }
      if (kind === 'trousers' && b.color2) {
        // Dress stripe down the outside, over the bunched hem.
        const ys = [0, 0.2, 0.4, 0.6, 0.79, 0.835, 0.87, 0.9, 0.925, 0.975].map(at);
        const pts = ys.map((y) => (((r) => new THREE.Vector3(r.x + sx * r.rx * 0.97, y, r.z)))(ringAt(rings, y))).reverse();
        put(`${side}UpLeg`, ribbon(pts, pts.map(() => new THREE.Vector3(sx, 0, 0)), H * 0.0185, H * 0.0022), mat(b.color2, 'cloth'), bend);
      }
      if (kind === 'ripped') {
        // Two slashes above and below the knee: skin behind, bright frayed threads across.
        for (const [t, h, tilt] of [[0.455, 0.013, 0.16], [0.52, 0.018, -0.1]] as const) {
          const y = at(t);
          const r = ringAt(rings, y);
          const w = r.rx * 0.82;
          const g = plate([[-w, 0], [-w * 0.35, -H * h * 0.55], [w * 0.75, -H * h * 0.45], [w, H * h * 0.12], [w * 0.2, H * h * 0.6], [-w * 0.7, H * h * 0.45]], H * 0.0015, 0.98, H * 0.006);
          g.rotateZ(tilt * sx);
          g.translate(r.x + sx * H * 0.003, y, r.z + r.rz * 0.985);
          put(`${side}Leg`, g, mat(def.skin), bend);
          for (const e of [0.62, -0.62]) {
            const thread = box(w * 1.7, H * 0.0022, H * 0.003);
            thread.rotateZ(tilt * sx + e * 0.25);
            thread.translate(r.x + sx * H * 0.003, y + H * h * e * 0.72, r.z + r.rz + H * 0.0005);
            put(`${side}Leg`, thread, mat(mix(b.color, '#0c1a1a', 0.55)), bend);
          }
        }
      }
      continue;
    }

    // Shorts: cut boxes for the short ones, soft barrels with a rounded hem for the long ones.
    const hemY = b.kind === 'shorts' ? hipY - H * 0.122 * b.length : kneeY - H * 0.008;
    const leg = (y: number, rx: number, rz: number, dx = 0, n = 3.4): Ring => ({ y, rx: H * rx, rz: H * rz, x: x(y) - sx * H * dx, z: z(y), n });
    const shape: Ring[] =
      b.kind === 'shorts'
        ? [leg(hemY, 0.0425, 0.045, 0.001), leg(hipY - H * 0.035, 0.0405, 0.044, 0.004), leg(hipY + H * 0.03, 0.037, 0.042, 0.012)]
        : [leg(hemY, 0.04, 0.045, 0, 3), leg(hemY + H * 0.012, 0.0455, 0.0505, 0, 3), leg(hemY + H * 0.07, 0.0465, 0.0515, 0.002, 3), leg(hipY - H * 0.045, 0.0425, 0.051, 0.006, 3), leg(hipY + H * 0.02, 0.035, 0.05, 0.014, 2.8)];
    put(`${side}UpLeg`, loft(shape, { segments: 10, jitter: 0.03, seed: 4 + sx, paint: ({ row, col }) => shade(b.color, (noise(row, col, 7) - 0.5) * 0.0042) }), cloth, hang);
    if (def.role === 'player' && b.kind === 'baggy-shorts') {
      // Turned-up hems.
      const cuff = [hemY - H * 0.003, hemY + H * 0.001, hemY + H * 0.032, hemY + H * 0.036].map((y, i): Ring => ((r) => ({ ...r, y, rx: r.rx * (i === 0 || i === 3 ? 1.01 : 1.07), rz: r.rz * (i === 0 || i === 3 ? 1.01 : 1.07) }))(ringAt(shape, Math.max(y, hemY + H * 0.012))));
      put(`${side}UpLeg`, loft(cuff, { segments: 10, jitter: 0.02, paint: ({ row, col }) => shade(b.color, 0.03 + (noise(row, col, 5) - 0.5) * 0.006) }), cloth, hang);
    }
    const lk = d.legR / (H * 0.0165);
    const skin = (y: number, r: number): Ring => ({ y, rx: H * r * lk, rz: H * r * 1.12 * lk, x: x(y), z: z(y), n: 2.4 });
    const sockTop = s.kind === 'none' ? ankleY : kneeY - H * 0.017;
    put(`${side}UpLeg`, loft([skin(sockTop - H * 0.01, 0.0162), skin(kneeY, 0.0167), skin(hemY + H * 0.03, 0.017)], { segments: 7, jitter: 0.04 }), mat(def.skin), bend);
    if (s.kind === 'none') continue;
    const sock = (y: number, r: number): Ring => ({ ...skin(y, r), n: 2.6 });
    const tube = [sock(ankleY - H * 0.004, 0.0195), sock(ankleY + H * 0.05, 0.0184), sock(sockTop, 0.0188)];
    put(`${side}Leg`, loft(tube, { segments: 9, rows: 4, jitter: 0.02 }), mat(s.color, 'cloth'));
    // [below the top, height, colour]
    const [c2, c3] = [s.color2 ?? s.color, s.color3 ?? s.color2 ?? s.color];
    const bands: [number, number, string][] =
      s.kind === 'tube' ? [[0.008, 0.007, c2], [0.021, 0.005, c2], [0.034, 0.008, c2]]
      : c2 === c3 ? [[0, 0.0125, c2], [0.0165, 0.0085, c2], [0.0285, 0.0155, c2]]
      : [[0, 0.004, '#ece7da'], [0.008, 0.003, '#1f2a4a'], [0.043, 0.006, c3], [0.05, 0.017, c2], [0.069, 0.01, '#1f2a4a'], [0.081, 0.008, '#ece7da'], [0.091, 0.01, '#1f2a4a'], [0.103, 0.008, '#ece7da'], [0.113, 0.02, '#1f2a4a']];
    for (const [dy, h, color] of bands) {
      const y = sockTop - H * dy;
      if (y - H * h < ankleY - H * 0.01) continue;
      put(`${side}Leg`, loft([ringAt(tube, y - H * h), ringAt(tube, y)].map((r) => ({ ...r, rx: r.rx * 1.045, rz: r.rz * 1.045 })), { segments: 9 }), mat(color, 'cloth'));
    }
  }
}

/**
 * Shoes drawn heel to toe: [along, half width, width on top, top of the upper]. A tall heel section is the ankle shaft,
 * and the run down to the toe box is the throat the laces climb.
 */
type Station = [u: number, half: number, crown: number, top: number];
const SHOES: Record<'hi-tops' | 'work-boots' | 'platform-sneakers', { last: Station[]; sole: number; throat: [number, number]; laces: number; tongue: [w: number, h: number] }> = {
  'hi-tops': {
    last: [[0, 0.03, 0.022, 0.13], [0.05, 0.038, 0.027, 0.14], [0.2, 0.042, 0.029, 0.133], [0.36, 0.043, 0.0285, 0.134], [0.45, 0.044, 0.027, 0.112], [0.55, 0.047, 0.027, 0.084], [0.66, 0.051, 0.033, 0.066], [0.78, 0.0535, 0.038, 0.059], [0.9, 0.049, 0.035, 0.052], [0.97, 0.039, 0.026, 0.044], [1, 0.028, 0.018, 0.036]],
    sole: 0.027, throat: [0.66, 0.37], laces: 6, tongue: [0.021, 0.034],
  },
  'work-boots': {
    last: [[0, 0.031, 0.025, 0.165], [0.05, 0.039, 0.03, 0.176], [0.2, 0.0435, 0.032, 0.172], [0.36, 0.0445, 0.032, 0.17], [0.44, 0.0455, 0.0305, 0.136], [0.53, 0.048, 0.03, 0.1], [0.64, 0.053, 0.036, 0.081], [0.77, 0.0565, 0.043, 0.079], [0.9, 0.053, 0.04, 0.071], [0.97, 0.043, 0.031, 0.058], [1, 0.031, 0.022, 0.046]],
    sole: 0.033, throat: [0.64, 0.37], laces: 7, tongue: [0.0225, 0.022],
  },
  'platform-sneakers': {
    last: [[0, 0.03, 0.022, 0.088], [0.07, 0.036, 0.026, 0.095], [0.24, 0.039, 0.027, 0.09], [0.37, 0.041, 0.026, 0.08], [0.48, 0.044, 0.028, 0.064], [0.6, 0.048, 0.036, 0.062], [0.75, 0.05, 0.04, 0.065], [0.9, 0.047, 0.038, 0.057], [0.97, 0.04, 0.031, 0.046], [1, 0.032, 0.025, 0.038]],
    sole: 0.031, throat: [0.6, 0.38], laces: 4, tongue: [0.019, 0.022],
  },
};

/** The player's hi-tops: a heel counter that sweeps down to the sole, a patch at the ankle and eyelets, laid just clear of the upper. */
function panels(cut: { last: Station[]; sole: number; throat: [number, number] }, L: number, H: number, wide: number, lean: (u: number) => number, on: (g: THREE.BufferGeometry) => void, color: string) {
  const lift = H * 0.0016;
  /** The outside of the upper at `u` along the shoe and `v` of the way up it, following the same flat facets. */
  const at = (u: number, v: number, sx: number): Point => {
    const i = Math.max(1, cut.last.findIndex((l) => l[0] >= u));
    const [a, b] = [cut.last[i - 1]!, cut.last[i]!];
    const t = (u - a[0]) / (b[0] - a[0]);
    const across = ([w, half, crown]: Station) => {
      const [low, high] = [half * 0.969 + crown * 0.051, (half * 0.45 + crown * 0.55) * (w > 0.6 ? 1.06 : 1)];
      return v < 0.3 ? half + ((low - half) * v) / 0.3 : v < 0.7 ? low + ((high - low) * (v - 0.3)) / 0.4 : high + ((crown - high) * (v - 0.7)) / 0.3;
    };
    const top = a[3] + (b[3] - a[3]) * t;
    return [lean(u) + sx * ((across(a) + (across(b) - across(a)) * t) * wide * H + lift), H * (cut.sole + (top - cut.sole) * v), u * L];
  };
  const paint = (r: number, c: number) => shade(color, (noise(r, c, 8) - 0.5) * 0.009);
  const sweep: [u: number, v: number][] = [[-lift / L, 0.5], [0.05, 0.49], [0.13, 0.46], [0.2, 0.42], [0.28, 0.33], [0.36, 0.21], [0.45, 0.08], [0.52, 0.005]];
  for (const sx of [1, -1]) {
    on(hide(sweep.map(([u, v]) => [0, Math.min(v * 0.5, 0.3), Math.min(v, Math.max(v * 0.6, 0.3)), v].map((y) => at(u, y, sx))), paint, sx < 0));
    // Patch: a kite leaning with the ankle.
    const kite = [[0.24, 0.72], [0.31, 0.88], [0.37, 0.74], [0.335, 0.5], [0.24, 0.72]].map(([u, v]) => at(u!, v!, sx));
    const mid = at(0.305, 0.7, sx);
    on(hide([kite, kite.map(() => mid)], paint, sx < 0));
    for (const [u, v] of [[0.43, 0.86], [0.5, 0.76]] as const) {
      const dot = disc(H * 0.0046, H * 0.0046, 6).map(([x, y]) => at(u + x / L, v + y / (H * 0.07), sx));
      const ring = [...dot, dot[0]!];
      const hole = at(u, v, sx);
      on(hide([ring, ring.map((): Point => [hole[0] + sx * H * 0.001, hole[1], hole[2]])], paint, sx > 0));
    }
  }
  // Round the back of the heel.
  const back = [0, 0.3, 0.5].map((v): Point[] => [1, 0.33, -0.33, -1].map((x) => ((p) => [lean(0) + (p[0] - lean(0)) * x, p[1], -lift] as Point)(at(0, v, 1))));
  on(hide(back, paint));
}

export function laced(def: CharacterDef, d: Dims, side: 'Left' | 'Right', sx: 1 | -1, put: Put) {
  const { H, footL: L } = d;
  const s = def.shoes;
  const m = d.measured!;
  const kind = s.kind as keyof typeof SHOES;
  const up = m.footHeight;
  const cut = { ...SHOES[kind], sole: SHOES[kind].sole * up, last: SHOES[kind].last.map(([u, half, crown, top]): Station => [u, half, crown, top * up]) };
  const own = def.role === 'player';
  const wide = d.footW / (H * 0.116);
  const accent = s.color2 ?? s.color;
  const sole = s.sole ?? '#f2efe8';
  const place = (g: THREE.BufferGeometry) => {
    g.translate(0, 0, -H * m.heel);
    g.rotateY(sx * m.toeOut);
    g.translate(sx * (d.hipX + H * m.stance), 0, d.ankleZ);
    return g;
  };
  const on = (g: THREE.BufferGeometry, mm: THREE.Material) => put(`${side}Foot`, place(g), mm);
  const lean = (u: number) => sx * H * (0.006 * Math.sin(u * Math.PI) - 0.004 * u);
  const base = H * (cut.sole - 0.004);
  const rows = cut.last.map(([u, half, crown, top]): Point[] => {
    const z = u * L;
    const x = lean(u);
    const low = H * (cut.sole + (top - cut.sole) * 0.3);
    const high = H * (cut.sole + (top - cut.sole) * 0.7);
    const [a, b, c] = [half * wide * H, (half * 0.95 + crown * 0.05) * wide * H, (half * 0.45 + crown * 0.55) * (u > 0.6 ? 1.06 : 1) * wide * H];
    const e = crown * wide * H;
    const flat = H * (top + (u > 0.6 ? 0.0015 : -0.003));
    return [[x + a, base, z], [x + b * 1.02, low, z], [x + c, high, z], [x + e, H * top * 0.985, z], [x + e * 0.62, H * top, z], [x + e * 0.22, flat, z], [x - e * 0.22, flat, z], [x - e * 0.62, H * top, z], [x - e, H * top * 0.985, z], [x - c, high, z], [x - b * 1.02, low, z], [x - a, base, z]];
  });
  const toe = s.toe ?? s.color;
  const lining = shade(s.color, -0.12);
  const paint = (r: number, c: number) => {
    const k = Math.min(c, 10 - c);
    const u = (cut.last[r]![0] + cut.last[r + 1]![0]) / 2;
    const facet = (color: string) => shade(color, (noise(r, k, 6) - 0.5) * 0.0072);
    if (k >= 4 && u < 0.38) return lining;
    if (kind === 'work-boots') return facet(k === 3 && u < 0.4 ? mix(s.color, accent, 0.6) : u < 0.08 ? mix(s.color, accent, 0.4) : u > 0.68 ? shade(s.color, 0.03) : s.color);
    if (kind === 'platform-sneakers') return facet(u > 0.68 ? shade(s.color, 0.03) : k === 2 && u > 0.3 && u < 0.5 ? shade(s.color, 0.09) : s.color);
    // The player's: plain, with panels laid on top (below).
    if (own && !s.toe) return facet(s.color);
    if (u > 0.6) return facet(k === 0 && u < 0.7 ? accent : toe);
    if (k >= 3) return facet(u > 0.4 ? s.color : accent);
    if (k === 2) return facet(u > 0.3 ? accent : s.color);
    return facet(u < 0.1 || u > 0.38 ? (k ? accent : s.color) : s.color);
  };
  on(hide(rows, paint), mat(s.color));
  const closed = (open: Point[]) => {
    const p = [...open, open[0]!];
    const mid = p.reduce((q, v) => [q[0] + v[0] / p.length, q[1] + v[1] / p.length, q[2] + v[2] / p.length] as Point, [0, 0, 0] as Point);
    return [p, p.map(() => mid)];
  };
  on(hide(closed(rows[rows.length - 1]!), () => toe), mat(toe));
  on(hide(closed(rows[0]!), (_, c) => (kind === 'hi-tops' && !own && c > 2 && c < 8 ? accent : s.color), true), mat(s.color));

  if (kind === 'hi-tops' && own && !s.toe) panels(cut, L, H, wide, lean, (g) => on(g, mat(accent)), accent);

  // Cupsole: a slab with moulded lines round it, lifting a little at the toe.
  const edge = (k: number): [number, number][] => {
    const pts = cut.last.map(([u, half]): [number, number] => [half * wide * H * k, u * L + (u - 0.5) * L * (k - 1)]);
    const ring: [number, number][] = [...pts.map(([w, z], i): [number, number] => [lean(cut.last[i]![0]) + w, z]), ...pts.map(([w, z], i): [number, number] => [lean(cut.last[i]![0]) - w, z]).reverse()];
    return [...ring, ring[0]!];
  };
  const spring = (z: number) => H * 0.007 * step(z / L, 0.7, 1);
  const layers: [k: number, y: number, color: string][] =
    kind === 'platform-sneakers' ? [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((t, i) => [1.09 - (i % 2) * 0.015, t, i % 2 ? accent : sole])
    : kind === 'work-boots' ? [[1.07, 0, shade(sole, -0.03)], [1.1, 0.12, sole], [1.1, 0.72, shade(sole, -0.14)], [1.085, 0.8, sole], [1.08, 1, sole]]
    : [[1.06, 0, sole], [1.09, 0.1, sole], [1.09, 0.34, accent], [1.09, 0.56, sole], [1.07, 1, sole]];
  const level = (k: number, t: number): Point[] => edge(k).map(([x, z]) => [x, H * cut.sole * t + spring(z) * (1 - t), z]);
  on(hide([...layers.map(([k, t]) => level(k, t)), level(0.9, 1)], (r, c) => shade(layers[Math.min(r, layers.length - 1)]![2], -noise(c, r, 4) * 0.015), true), mat(sole));
  on(hide([level(1.06, 0), level(0.01, 0)]), mat(shade(sole, -0.12)));

  // Laces cross the throat from the toe box up to the collar.
  const topAt = (u: number) => {
    const i = Math.max(1, cut.last.findIndex((l) => l[0] >= u));
    const [a, b] = [cut.last[i - 1]!, cut.last[i]!];
    const t = (u - a[0]) / (b[0] - a[0]);
    return { y: H * (a[3] + (b[3] - a[3]) * t), z: u * L, w: H * wide * (a[2] + (b[2] - a[2]) * t) };
  };
  const throat = Array.from({ length: 25 }, (_, i) => topAt(cut.throat[0] + ((cut.throat[1] - cut.throat[0]) * i) / 24));
  const long = throat.slice(1).map((p, i) => Math.hypot(p.y - throat[i]!.y, p.z - throat[i]!.z));
  const total = long.reduce((a, b) => a + b, 0);
  const climb = (t: number) => {
    let left = t * total;
    for (let i = 0; i < long.length; i++) {
      if (left <= long[i]!) return { y: THREE.MathUtils.lerp(throat[i]!.y, throat[i + 1]!.y, left / long[i]!), z: THREE.MathUtils.lerp(throat[i]!.z, throat[i + 1]!.z, left / long[i]!), w: throat[i]!.w };
      left -= long[i]!;
    }
    return throat[throat.length - 1]!;
  };
  const lace = mat(s.laces ?? '#17171a', 'cloth');
  const cord = H * (kind === 'platform-sneakers' ? 0.0036 : 0.0046);
  for (let i = 0; i < cut.laces; i++) {
    const p = climb((i + 0.4) / cut.laces);
    for (const cross of i < cut.laces - 1 ? [1, -1] : [0]) {
      const g = box(p.w * 1.95, cord, cord * 1.2);
      g.rotateZ(cross * 0.17);
      g.translate(lean(0.5), p.y + cord * 0.7, p.z + cord * 0.8);
      on(g, lace);
    }
  }
  // Tongue standing above the collar, with a bow in front of it.
  const collar = climb(1);
  const [tw, th] = [H * cut.tongue[0] * Math.sqrt(wide), H * cut.tongue[1]];
  const tongue = (w: number, h: number, thick: number, color: string, dy = 0) => {
    const g = plate([[-w, -H * 0.03], [w, -H * 0.03], [w * 1.02, h * 0.8], [w * 0.8, h], [-w * 0.8, h], [-w * 1.02, h * 0.8]], thick, 0.92, thick);
    g.rotateX(-0.2);
    g.translate(lean(0.4), collar.y + dy, collar.z);
    on(g, mat(color, 'cloth'));
  };
  tongue(tw, th, H * 0.0055, kind === 'work-boots' ? accent : s.color);
  if (kind === 'hi-tops' && !s.strap) tongue(tw * 0.72, th * 0.86, H * 0.0068, s.toe || own ? shade(s.color, 0.02) : '#f1efea', H * 0.002);
  for (const k of [1, -1]) {
    const loop = torus(H * 0.0125, cord * 0.42, { radial: 4, tubular: 8 });
    loop.scale(1.35, 0.8, 1);
    loop.rotateX(-0.5);
    loop.rotateZ(-k * 0.5);
    loop.translate(lean(0.4) + k * H * 0.017, collar.y - H * 0.008, collar.z + H * 0.012);
    on(loop, lace);
    const end = box(cord * 0.8, H * 0.034, cord * 0.8, { anchor: 'top' });
    end.rotateZ(k * 0.75);
    end.rotateX(-0.35);
    end.translate(lean(0.4) + k * H * 0.006, collar.y - H * 0.008, collar.z + H * 0.012);
    on(end, lace);
  }
  if (kind === 'work-boots') {
    // Stamped badge on the outside of the ankle.
    for (const [r, thick, color] of [[0.0115, 0.0035, mix(s.color, accent, 0.5)], [0.0075, 0.0048, shade(s.color, 0.02)]] as const) {
      const g = plate(disc(H * r, H * r, 8), H * thick, 0.9, H * 0.006);
      g.rotateY((sx * Math.PI) / 2);
      g.translate(lean(0.25) + sx * H * 0.041 * wide, H * 0.082, L * 0.27);
      on(g, mat(color));
    }
  }
  if (s.strap) {
    const band = loft([0, 0.015].map((dy): Ring => ({ y: H * (0.088 + dy), rx: H * 0.0405 * wide, rz: L * 0.235, z: L * 0.225, n: 2.8 })), { segments: 12, capTop: false, capBottom: false, shape: (p) => void (p.y += p.z * 0.12) });
    on(band, mat(s.strap, 'cloth'));
    const knot = lump(H * 0.009, H * 0.0075, H * 0.007, { detail: 0 });
    knot.translate(-sx * H * 0.03 * wide, H * 0.099, L * 0.42);
    on(knot, mat(shade(s.strap, -0.03), 'cloth'));
  }
}

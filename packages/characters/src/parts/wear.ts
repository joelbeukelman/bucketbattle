import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Dims, Rig } from '../rig';
import { add, box, decal, facets, loft, lump, mat, mix, noise, patches, plate, rect, ribbon, ringAt, rng, shade, simplify, torus, type LoftOpts, type Ring } from '../geometry';
import { armCover, eyeLayout, legCover, type Profile } from './body';

const SIDES = ['Left', 'Right'] as const;
/** World Y → local Y inside the chest pivot (Spine2). */
export const chestLocal = (d: Dims, y: number) => y - (d.hipY + d.torsoLen * 0.6);

// ---------------------------------------------------------------- hats

export function buildHat(def: CharacterDef, d: Dims, rig: Rig) {
  const { kind, color, color2, color3 } = def.hat;
  if (kind === 'none') return;
  const head = rig.Head;
  const m = mat(color, 'cloth');
  const { headH: h, headW: w, headD: dd, hero } = d;
  const ring = (y: number, k: number, z = 0, n = 2.3): Ring => ({ y: y * h, rx: w * k, rz: dd * k * 1.04, z: z * dd, n });

  if (kind === 'snapback-back') {
    // Worn tipped back: high on the forehead, low at the nape, adjuster opening showing hair at the front.
    const seg = hero ? 14 : 8;
    const tip: LoftOpts['shape'] = (p) => void (p.y += (p.z / dd) * h * 0.16);
    const open = def.hair.kind === 'none' ? shade(color, -0.04) : mix(def.hair.color, '#000000', 0.25);
    add(head, loft([ring(0.67, 0.54, -0.01, 2.7), ring(0.735, 0.54, -0.01, 2.7), ring(0.98, 0.465, -0.015, 3), ring(1.03, 0.26, -0.02, 2.6), ring(1.05, 0.06, -0.02)], { segments: seg, shape: tip, paint: ({ row, a, col }) => (Math.abs(a) < 0.4 && row === 1 ? open : row === 0 ? shade(color, -0.012) : col % 2 ? shade(color, 0.008) : color) }), m);
    // Brim points backwards, sloping down.
    const brim = loft([{ y: 0, rx: w * 0.44, rz: dd * 0.34, n: 3 }, { y: h * 0.04, rx: w * 0.43, rz: dd * 0.33, n: 3 }], { segments: hero ? 12 : 8, shape: (p) => void (p.y -= (p.x / w) ** 2 * h * 0.18) });
    add(head, brim, mat(shade(color, 0.015), 'cloth'), [0, h * 0.53, -dd * 0.76], [-0.34, 0, 0]);
    add(head, lump(h * 0.03, h * 0.022, h * 0.03, { detail: 0 }), m, [0, h * 1.05, -dd * 0.02]);
  } else if (kind === 'beanie') {
    // Ribbed knit: alternate columns sit proud. Slouches back a little.
    const seg = hero ? 40 : 9;
    const rib: LoftOpts['shape'] = (p, _a, _r, c) => {
      if (!hero) return;
      const k = c % 2 ? 1.018 : 0.982;
      p.x *= k;
      p.z *= k;
    };
    const knit = (base: string) => ({ col }: { col: number }) => (hero && col % 2 ? shade(base, -0.008) : base);
    add(head, loft([ring(0.76, 0.545, -0.02), ring(0.98, 0.56, -0.06), ring(1.12, 0.47, -0.11), ring(1.2, 0.3, -0.16), ...(hero ? [ring(1.23, 0.1, -0.18)] : [])], { capBottom: hero, segments: seg, shape: rib, paint: knit(color) }), m);
    const cuff = shade(color, 0.025);
    add(head, loft([ring(0.68, 0.545, -0.015), ring(0.7, 0.59, -0.02), ring(0.85, 0.6, -0.035), ring(0.88, 0.55, -0.04)].slice(hero ? 0 : 1), { capTop: hero, segments: seg, shape: rib, paint: knit(cuff) }), mat(cuff, 'cloth'));
    if (color2) add(head, plate(rect(w * 0.24, h * 0.09), h * 0.018), mat(color2), [0, h * 0.775, dd * 0.585], [-0.03, 0, 0]);
  } else if (kind === 'cowboy') {
    const seg = hero ? 20 : 10;
    const R = w * 1.12;
    // Brim: sides rolled up, front and back dipped.
    const curl: LoftOpts['shape'] = (p, a) => {
      const k = Math.hypot(p.x, p.z / 0.86) / R;
      p.y += (Math.sin(a) ** 2 * 0.3 - Math.cos(a) ** 2 * 0.07) * h * k ** 2.4;
    };
    const flat = (r: number, y: number): Ring => ({ y: y * h, rx: r, rz: r * 0.86 });
    add(head, loft([flat(w * 0.46, 0.76), ...(hero ? [flat(w * 0.8, 0.755)] : []), flat(R, 0.76), flat(R * 1.01, 0.785), flat(w * 0.8, 0.79), flat(w * 0.5, 0.8)], { segments: seg, capTop: hero, capBottom: hero, shape: curl, paint: ({ row }) => (row < (hero ? 2 : 1) ? shade(color, -0.09) : row === (hero ? 2 : 1) ? shade(color, 0.05) : color) }), m);
    // Crown with a pinched front and a crease along the top.
    const crown = [ring(0.78, 0.53, -0.02, 2.4), ring(0.92, 0.51, -0.02, 2.4), ring(1.2, 0.44, -0.03, 2.4), ring(1.34, 0.38, -0.04, 2.6), ring(1.35, 0.2, -0.04, 2.2)];
    add(head, loft(crown, {
      capBottom: hero,
      segments: hero ? 16 : 9,
      shape: (p, a, row) => {
        if (row >= 3) p.y -= Math.cos(a) ** 2 * h * 0.07 * (Math.cos(a) > 0 ? 1.3 : 0.6);
        if (row === 4) p.y -= h * 0.09;
        if (row >= 2 && Math.cos(a) > 0.2) p.x *= 0.86;
      },
    }), m);
    const band = color2 ?? shade(color, -0.25);
    add(head, loft([ring(0.79, 0.54, -0.02, 2.4), ring(0.89, 0.53, -0.02, 2.4)], { segments: hero ? 16 : 9, capTop: hero, capBottom: hero }), mat(band));
  } else if (kind === 'shako') {
    // Eight broad planes, cut like folded card: tall, flaring, tipped back and low over the nape.
    const [y0, y1] = [0.7, 1.86];
    const lean: LoftOpts['shape'] = (p, a) => {
      if (Math.abs(Math.cos(a)) > 0.8) p.x *= 1.3;
      const back = THREE.MathUtils.clamp(0.5 - p.z / dd, 0, 1);
      const up = (p.y / h - y0) / (y1 - y0);
      p.z -= h * up * (0.28 + back * 0.36);
      p.y -= h * back ** 1.35 * 0.48;
    };
    // Cut wider than the head, whatever its width.
    const hat = (y: number, k: number): Ring => ({ ...ring(y, k, 0, 3.2), rx: h * 0.95 * k });
    const wall = [hat(y0, 0.535), hat(y1, 0.57)];
    add(head, loft([hat(y0 - 0.03, 0.55), hat(y0 + 0.02, 0.555)], { segments: 8, shape: lean, capTop: false, capBottom: hero }), mat(shade(color, 0.03), 'cloth'));
    add(head, loft([...wall, hat(y1 + 0.03, 0.51)], { segments: 8, capBottom: hero, shape: lean, paint: ({ row, col }) => shade(color, row ? 0.05 : col % 2 ? 0.02 : 0) }), m);
    /** Point on the hat's planes: `u` counts edges round from the front (0.5 = first edge), `y` in head heights. */
    const on = (u: number, y: number) => {
      const edge = (k: number) => {
        const a = (k * Math.PI) / 4;
        const r = ringAt(wall, y * h);
        const n = (Math.abs(Math.sin(a)) ** r.n + Math.abs(Math.cos(a)) ** r.n) ** (-1 / r.n) * 1.035;
        const p = new THREE.Vector3(Math.sin(a) * n * r.rx, y * h, r.z + Math.cos(a) * n * r.rz + h * 0.004);
        lean(p, a, 0, 0);
        return p;
      };
      const k = Math.floor(u - 0.5) + 0.5;
      return edge(k).lerp(edge(k + 1), u - k);
    };
    const crest = (color: string, ...outline: [number, number][]) => add(head, facets(outline.map(([u, y]) => on(u, y))), mat(color));
    const orange = color2 ?? '#f7941d';
    const red = color3 ?? '#e8152c';
    for (const sx of [1, -1]) {
      const side = (color: string, ...pts: [number, number][]) => crest(color, ...(sx > 0 ? pts : pts.map(([u, y]): [number, number] => [-u, y]).reverse()));
      side(sx > 0 ? orange : shade(orange, 0.03), [0, 0.96], [0.5, 1.12], [0.5, 1.36], [0, 1.36]);
      side(red, [0, 1.36], [0.5, 1.36], [0, 1.72]);
      side(mix(orange, red, 0.3), [0.5, 1.12], [1.5, 1.02], [1.5, 1.22], [0.5, 1.36]);
      side(mix(orange, red, 0.75), [1.5, 1.02], [1.85, 0.98], [1.8, 1.19], [1.5, 1.22]);
    }
    crest(shade(orange, 0.06), [0, 1.73], [0.13, 1.775], [0, 1.82], [-0.13, 1.775]);
  } else if (kind === 'bucket-hat') {
    // Soft crown, stitched brim sloping down all round.
    const seg = hero ? 18 : 9;
    const band = color2 ?? shade(color, -0.12);
    add(head, loft([ring(0.79, 0.545, -0.02), ring(0.88, 0.545, -0.02), ring(1.14, 0.47, -0.03), ring(1.18, 0.38, -0.03), ...(hero ? [ring(1.17, 0.1, -0.03)] : [])], { segments: seg, capBottom: hero, paint: ({ row, col }) => (row === 0 ? band : col % 2 ? shade(color, 0.014) : color) }), m);
    add(head, loft([ring(0.8, 0.54, -0.02), ring(0.62, 0.79, -0.01), ring(0.645, 0.815, -0.01), ...(hero ? [ring(0.73, 0.69, -0.015)] : []), ring(0.83, 0.55, -0.02)], { segments: seg, capTop: false, capBottom: false, paint: ({ row }) => (row === 0 ? shade(color, -0.09) : row === 1 ? band : color) }), m);
  } else if (kind === 'crown') {
    // Beaten gold: every other edge is a point, the whole thing tipped back a little.
    const points = hero ? 8 : 5;
    const zig: LoftOpts['shape'] = (p, _a, row, col) => {
      if (row === 2 || row === 3) p.y += (col % 2 ? -0.03 : 0.26) * h;
      p.y -= (p.z / dd) * h * -0.08;
    };
    const metal = mat(color, 'metal');
    add(head, loft([ring(0.84, 0.545, -0.03), ring(0.93, 0.555, -0.03), ring(1.1, 0.6, -0.03), ring(1.1, 0.57, -0.03), ring(0.95, 0.5, -0.03)], { segments: points * 2, capTop: false, capBottom: false, shape: zig, paint: ({ row, col }) => (row === 0 ? shade(color, -0.07) : row > 2 ? shade(color, -0.13) : col % 2 ? shade(color, 0.04) : color) }), metal);
    const gem = mat(color2 ?? '#e5573f', 'gloss');
    for (const a of hero ? [-0.8, 0, 0.8] : [0]) add(head, lump(h * 0.05, h * 0.065, h * 0.03, { detail: 0 }), gem, [Math.sin(a) * w * 0.57, h * (0.92 + Math.cos(a) * 0.045), Math.cos(a) * dd * 0.58 - dd * 0.03], [0, a, 0]);
  } else if (kind === 'headband') {
    add(head, loft([ring(0.68, 0.53, -0.02), ring(0.69, 0.56, -0.02), ring(0.85, 0.55, -0.03), ring(0.87, 0.51, -0.03)], { segments: hero ? 16 : 9, capTop: hero, capBottom: hero }), m);
  }
}

// ---------------------------------------------------------------- tops

interface TorsoSpec {
  /** Half-width / half-depth at the hem and chest, in units of the bare torso. */
  hem: [number, number];
  chest: [number, number];
  /** Hem below the hips, in units of height. */
  drop: number;
  /** Cloth blouses out this much just above the hem. */
  puff?: number;
  n?: number;
}

/** Cross-sections from hem to neck, following the turnarounds: flared hem, sloped shoulders. */
function torsoRings(d: Dims, s: TorsoSpec): Ring[] {
  const W = d.torsoW / 2;
  const D = d.torsoD / 2;
  const y0 = d.hipY - d.H * s.drop;
  const y1 = d.shoulderY;
  const n = s.n ?? 2.8;
  const at = (t: number, wx: number, wz: number, z = 0): Ring => ({ y: y0 + (y1 - y0) * t, rx: W * wx, rz: D * wz, z, n });
  const [hx, hz] = s.hem;
  const [cx, cz] = s.chest;
  const puff = s.puff ?? 0.02;
  return [
    at(0, hx, hz),
    at(0.09, hx + puff, hz + puff * 1.6),
    at(0.4, hx * 0.55 + cx * 0.45, hz * 0.55 + cz * 0.45),
    at(0.75, cx, cz),
    at(0.93, cx * 0.97, cz * 0.88, -D * 0.05),
    { ...at(1.02, cx * 0.7, cz * 0.68, -D * 0.1), n: 2.4 },
    { ...at(1.06, 0.36, 0.55, -D * 0.1), n: 2 },
  ];
}

/** Point on the front (or back) of the garment at (x, world y), with its outward direction. */
export function onTorso(d: Dims, x: number, y: number, back = false) {
  const r = ringAt(d.torso, y);
  const u = THREE.MathUtils.clamp((x - r.x) / r.rx, -0.97, 0.97);
  const sign = back ? -1 : 1;
  const k = (1 - Math.abs(u) ** r.n) ** (1 / r.n);
  const normal = new THREE.Vector3((Math.sign(u) * Math.abs(u) ** (r.n - 1)) / r.rx, 0, (sign * k ** (r.n - 1)) / r.rz).normalize();
  return { p: new THREE.Vector3(x, chestLocal(d, y), r.z + sign * k * r.rz), n: normal };
}

/** Stick a flat piece (badge, print, pocket) on the garment. */
export function stick(d: Dims, rig: Rig, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, o: { back?: boolean; roll?: number; lift?: number } = {}) {
  const { p, n } = onTorso(d, x, y, o.back);
  const q = p.addScaledVector(n, d.H * (o.lift ?? 0));
  geo.rotateZ(o.roll ?? 0);
  add(rig.Spine2, geo, m, [q.x, q.y, q.z], [0, Math.atan2(n.x, n.z), 0]);
}

/** Strap running up the garment: x may change with height (sash). */
export function strap(d: Dims, rig: Rig, m: THREE.Material, from: [number, number], to: [number, number], width: number, o: { back?: boolean; lift?: number; steps?: number } = {}) {
  const pts: THREE.Vector3[] = [];
  const out: THREE.Vector3[] = [];
  const steps = o.steps ?? (d.hero ? 8 : 3);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { p, n } = onTorso(d, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, o.back);
    pts.push(p.addScaledVector(n, d.H * (o.lift ?? 0.001)));
    out.push(n);
  }
  // The strap's outward side depends on travel direction; ribbon() expects bottom-to-top.
  add(rig.Spine2, ribbon(pts, out, width, d.H * 0.006), m);
}

function shell(d: Dims, rig: Rig, rings: Ring[], m: THREE.Material, o: LoftOpts = {}) {
  const local = (d.hero ? rings : simplify(rings, (r) => [r.y, r.rx], 0.045)).map((r) => ({ ...r, y: chestLocal(d, r.y) }));
  add(rig.Spine2, loft(local, { segments: d.hero ? 16 : 9, capBottom: d.hero, jitter: 0.03, seed: 3, capTop: false, ...o }), m);
}

/** Band round the hem (ribbing, turned hems). */
function hemBand(d: Dims, rig: Rig, rings: Ring[], height: number, m: THREE.Material, scale = 0.97, gap?: number) {
  const r = rings[0]!;
  shell(d, rig, [{ ...r, y: r.y - height, rx: r.rx * scale * 0.97, rz: r.rz! * scale * 0.97 }, { ...r, y: r.y - height * 0.8, rx: r.rx * scale, rz: r.rz! * scale }, { ...r, y: r.y + height * 0.15, rx: r.rx * scale, rz: r.rz! * scale }].slice(d.hero ? 0 : 1), m, { jitter: 0, gap });
}

/** Thick folded hood lying round the neck, open at the throat. */
function hood(d: Dims, rig: Rig, color: string, size: number) {
  const y = chestLocal(d, d.shoulderY);
  const R = d.torsoW * 0.36 * size;
  const m = mat(color, 'cloth');
  const lift = d.neckLen * (d.hero ? 0.95 : 0.6) * size;
  add(
    rig.Spine2,
    loft(
      [
        { y: y - lift * 0.35, rx: R * 1.12, rz: R * 1.0 },
        { y: y + lift * 0.15, rx: R * 1.3, rz: R * 1.12 },
        { y: y + lift * 0.62, rx: R * 1.12, rz: R * 0.98 },
        { y: y + lift * 0.7, rx: R * 0.86, rz: R * 0.76 },
        { y: y + lift * 0.1, rx: R * 0.66, rz: R * 0.6 },
      ],
      {
        segments: d.hero ? 14 : 7,
        jitter: 0.05,
        seed: 5,
        capBottom: false,
        capTop: false,
        shape: (p, a, row) => {
          const front = Math.max(0, Math.cos(a));
          p.y -= front ** 2 * lift * (row === 2 || row === 3 ? 0.75 : 0.45);
          p.z -= d.torsoD * 0.1;
        },
        paint: ({ row }) => (row === 3 ? shade(color, -0.05) : color),
      },
    ),
    m,
  );
  // Hood bag hanging down the back.
  add(rig.Spine2, loft([{ y: -lift * 1.5, rx: R * 0.35, rz: R * 0.14 }, { y: -lift * 0.9, rx: R * 0.95, rz: R * 0.34 }, { y: 0, rx: R * 1.15, rz: R * 0.45 }, { y: lift * 0.5, rx: R * 0.85, rz: R * 0.3 }], { segments: d.hero ? 10 : 5, jitter: 0.06, capTop: d.hero, capBottom: d.hero }), m, [0, y, -d.torsoD * 0.55 - R * 0.18], [0.12, 0, 0]);
}

/** Low hoodie hood (Rap): a V-necked folded collar that wings out at the shoulders and droops to a point behind. */
function hoodieHood(d: Dims, rig: Rig, color: string) {
  const { H, hero } = d;
  const y = chestLocal(d, d.shoulderY);
  const k = hero ? 1 : 1.25;
  const R = d.torsoW * 0.4;
  const D = d.torsoD * 0.62;
  add(
    rig.Spine2,
    loft(
      [
        { y: y - H * 0.03 * k, rx: R * 0.86, rz: D * 0.95 },
        { y: y - H * 0.004 * k, rx: R * 1.06, rz: D * 1.15 },
        { y: y + H * 0.02 * k, rx: R * 1.0, rz: D * 1.1 },
        { y: y + H * 0.024 * k, rx: R * 0.74, rz: D * 0.78 },
        { y: y - H * 0.012 * k, rx: R * 0.58, rz: D * 0.6 },
      ],
      {
        segments: hero ? 12 : 8,
        capBottom: false,
        capTop: false,
        shape: (p, a, row) => {
          const front = Math.max(0, Math.cos(a));
          const back = Math.max(0, -Math.cos(a));
          p.y -= front ** 3 * H * (row > 1 ? 0.052 : 0.036) * k;
          if (row < 2) p.y -= back ** 2 * H * (row === 0 ? 0.045 : 0.03) * k;
          if (row < 3) p.z -= back ** 1.5 * D * 0.45;
        },
        paint: ({ row }) => (row === 3 ? shade(color, -0.05) : row === 2 ? shade(color, 0.012) : color),
      },
    ),
    mat(color, 'cloth'),
  );
}

export function buildTop(def: CharacterDef, d: Dims, rig: Rig) {
  const t = def.top;
  const m = mat(t.color, 'cloth');
  const c2 = t.color2 ?? shade(t.color, -0.1);
  const R = d.armR;
  const { H, hero } = d;
  const sleeves = (p: Profile, mm: THREE.Material, o?: Parameters<typeof armCover>[5]) => {
    for (const side of SIDES) armCover(rig, d, side, p.map(([a, r]) => [a, r * R]), mm, o);
  };
  /** Rounded shoulder: the sleeve starts above the joint and narrows. */
  const cap: Profile = [[-0.055, 0.7], [-0.03, 1.7]];
  const crew = (color: string, k = 1) => {
    const y = chestLocal(d, d.shoulderY + H * 0.006);
    add(rig.Spine2, torus(R * 2.0 * k, R * 0.45, { radial: hero ? 4 : 3, tubular: hero ? 12 : 7 }), mat(color, 'cloth'), [0, y, -d.torsoD * 0.03], [Math.PI / 2 - 0.12, 0, 0]);
  };

  if (t.kind === 'hoodie') {
    // A-line: narrow shoulders, hem as deep as it is wide, folding over a tucked-in band.
    d.torso = torsoRings(d, { hem: [1.14, 1.68], chest: [0.86, 1.08], drop: -0.012, puff: 0.05, n: 2.6 });
    shell(d, rig, d.torso, m, { segments: hero ? 12 : 9, jitter: 0.07 });
    const hem = d.torso[0]!;
    if (hero) {
      // Tee showing at the throat and under the hem.
      crew('#e9e6de', 0.95);
      shell(d, rig, [{ ...hem, y: hem.y - H * 0.036, rx: hem.rx * 0.88, rz: hem.rz! * 0.86 }, { ...hem, y: hem.y, rx: hem.rx * 0.88, rz: hem.rz! * 0.86 }], mat('#e2ddcc', 'cloth'), { jitter: 0 });
    }
    hemBand(d, rig, d.torso, H * 0.03, mat(shade(t.color, -0.012), 'cloth'), 0.93);
    hoodieHood(d, rig, t.color);
    if (hero)
      for (const sx of [1, -1]) {
        const [x, y1] = [sx * H * 0.013, d.shoulderY - H * 0.05];
        const cord = mat(shade(t.color, -0.05));
        strap(d, rig, cord, [x, y1 - H * 0.045], [x, y1 - H * 0.004], H * 0.0055, { steps: 4, lift: 0.003 });
        stick(d, rig, lump(H * 0.006, H * 0.007, H * 0.005, { detail: 0 }), cord, x, y1 - H * 0.05, { lift: 0.004 });
      }
    sleeves([...cap, [0.03, 2.2], [0.35, 2.15], [0.63, 2.45]], m, { segments: 8 });
    // Printed forearms: solid colour with irregular patches lying on it, puffed over a tight cuff.
    const cuff: Profile = [[0.63, 2.5], [0.7, 2.6], [0.84, 2.9], [0.895, 2.65], [0.91, 1.75], [1.0, 1.65]];
    sleeves(cuff, mat(c2, 'cloth'), { segments: hero ? 12 : 7 });
    if (t.color3) {
      const len = d.upperArm + d.foreArm;
      const rings: Ring[] = [...cuff].reverse().map(([v, r]) => ({ y: d.upperArm - v * len, rx: r * R, n: 2.3 }));
      const surface = (a: number, y: number) => {
        const r = ringAt(rings, y);
        const k = (Math.abs(Math.sin(a)) ** r.n + Math.abs(Math.cos(a)) ** r.n) ** (-1 / r.n) * r.rx * 1.012 + H * 0.0008;
        return new THREE.Vector3(Math.sin(a) * k, y, Math.cos(a) * k);
      };
      for (const side of SIDES) {
        const rand = rng(def.id + side);
        const cells: Parameters<typeof patches>[1] = [];
        const levels = hero ? [0.668, 0.735, 0.8, 0.865, 0.955] : [0.7, 0.8, 0.88];
        levels.forEach((v, row) => {
          const n = hero ? (v > 0.9 ? 5 : 6) : 4;
          for (let i = 0; i < n; i++) cells.push({ a: ((i + (row % 2) * 0.5 + (rand() - 0.5) * 0.35) / n) * Math.PI * 2, y: d.upperArm - v * len, ra: hero ? 0.42 + rand() * 0.16 : 0.55, ry: len * (v > 0.9 ? 0.03 : hero ? 0.045 : 0.06), roll: (rand() - 0.5) * 2.2 });
        });
        add(rig[`${side}ForeArm`], patches(surface, cells, side === 'Left' ? 4 : 8), mat(t.color3, 'cloth'));
      }
    }
  } else if (t.kind === 'tee') {
    const long = !!t.color3;
    d.torso = torsoRings(d, { hem: long ? [1.12, 1.42] : [1.02, 1.2], chest: [1.0, 1.12], drop: long ? 0.055 : -0.01 });
    shell(d, rig, d.torso, m);
    crew(shade(t.color, long ? 0.05 : -0.05));
    sleeves([...cap, [0.03, 2.3], [0.2, 2.6], [0.38, 2.8]], m);
    if (t.color2) print(def, d, rig);
  } else if (t.kind === 'raglan') {
    // Baseball tee: sleeves in the second colour run up to the collar and stop below the elbow.
    d.torso = torsoRings(d, { hem: hero ? [1.16, 1.5] : [1.2, 1.62], chest: [0.98, 1.1], drop: 0.02 });
    const body = d.torso[0]!.y;
    shell(d, rig, d.torso, m, { rows: hero ? 12 : 6, paint: ({ v, a }) => (v > 0.9 || (v > 0.72 && Math.abs(Math.sin(a)) > 0.86) ? c2 : t.color) });
    hemBand(d, rig, [{ ...d.torso[0]!, y: body }], H * 0.008, mat(shade(t.color, -0.04), 'cloth'), 0.99);
    crew(c2);
    sleeves([...cap, [0.03, 2.2], [0.35, 2.3], [0.6, 2.5]], mat(c2, 'cloth'));
    if (hero) sleeves([[0.585, 2.6], [0.62, 2.55]], mat(shade(c2, -0.04), 'cloth'));
    if (t.color3) {
      // A burst cut out by hand, no two points alike.
      const R = d.torsoW * 0.24;
      const points = hero ? 9 : 6;
      const burst = Array.from({ length: points * 2 }, (_, i): [number, number] => {
        const a = (-i / (points * 2)) * Math.PI * 2;
        const r = i % 2 ? R * 0.5 : R * (0.82 + noise(i, 3) * 0.3);
        return [Math.sin(a) * r, Math.cos(a) * r];
      });
      stick(d, rig, hero ? plate(burst, H * 0.003) : decal(burst, H * 0.004), mat(t.color3), 0, d.hipY + d.torsoLen * 0.46, { lift: 0.002 });
    }
  } else if (t.kind === 'flannel-open') {
    const [red, navy] = [t.color, c2];
    const plaid = ({ row, col }: { row: number; col: number }) => {
      const [a, b] = [row % 2, col % 2];
      return a && b ? red : a || b ? mix(red, navy, 0.62) : navy;
    };
    const inner = torsoRings(d, { hem: [0.98, 1.2], chest: [0.9, 1.05], drop: 0.005 });
    d.torso = inner;
    shell(d, rig, inner, mat(t.under ?? '#2ec4b6', 'cloth'));
    crew(shade(t.under ?? '#2ec4b6', -0.05));
    const outer = torsoRings(d, { hem: [1.2, 1.5], chest: [1.06, 1.26], drop: 0.035, puff: 0.03 });
    shell(d, rig, outer, m, { gap: 0.5, segments: hero ? 23 : 11, rows: hero ? 15 : 7, jitter: 0.015, paint: plaid });
    d.torso = blend(inner, outer);
    // Pointed collar.
    for (const sx of [1, -1]) {
      const pts: [number, number][] = [[0, -H * 0.045], [H * 0.036, -H * 0.004], [H * 0.022, H * 0.024], [-H * 0.004, H * 0.018]];
      const g = plate(sx > 0 ? pts : pts.map(([x, y]) => [-x, y] as [number, number]).reverse(), H * 0.008);
      add(rig.Spine2, g, mat(mix(red, navy, 0.25), 'cloth'), [sx * d.torsoW * 0.17, chestLocal(d, d.shoulderY - H * 0.004), d.torsoD * 0.5], [-0.35, sx * 0.35, 0]);
    }
    sleeves([...cap, [0.03, 2.5], [0.4, 2.7], [0.78, 3.1], [0.86, 2.9]], m, { rows: hero ? 11 : 5, segments: hero ? 10 : 6, paint: plaid, joint: mat(navy, 'cloth') });
    sleeves([[0.85, 2.7], [0.93, 2.6]], mat(shade(navy, -0.04), 'cloth'));
  } else if (t.kind === 'bomber') {
    const under = t.under ?? '#1f4d3a';
    const inner = torsoRings(d, { hem: [1.0, 1.3], chest: [0.92, 1.1], drop: 0.045 });
    shell(d, rig, inner, mat(under, 'cloth'));
    const outer = torsoRings(d, { hem: [1.24, 1.7], chest: [1.12, 1.4], drop: -0.012, puff: 0.09 });
    const gap = 0.32;
    shell(d, rig, outer, m, { gap, jitter: 0.03 });
    hemBand(d, rig, outer, H * 0.032, mat(c2, 'cloth'), 0.98, gap);
    d.torso = outer;
    if (hero) for (const sx of [1, -1]) zip(d, rig, outer, sx * gap, '#1b1b1b');
    hood(d, rig, under, 1.3);
    sleeves([...cap, [0.03, 2.9], [0.35, 3.1], [0.7, 3.6], [0.84, 3.7], [0.9, 2.9]], m, { jitter: 0.04 });
    sleeves([[0.88, 2.5], [0.92, 2.6], [1.03, 2.35]], mat(under, 'cloth'));
    if (t.color3) {
      // Dark cloth panels on the chest and sleeves.
      const panel = mat(t.color3, 'cloth');
      for (const sx of [1, -1]) stick(d, rig, plate(rect(d.torsoW * 0.27, H * 0.045), H * 0.006), panel, sx * d.torsoW * 0.36, d.hipY + d.torsoLen * 0.76);
      for (const side of SIDES) {
        const sx = side === 'Left' ? 1 : -1;
        add(rig[`${side}Arm`], plate(rect(R * 3.2, d.upperArm * 0.42), R * 0.35), panel, [sx * R * 2.75, -d.upperArm * 0.5, 0], [0, (sx * Math.PI) / 2, 0]);
      }
    }
  } else if (t.kind === 'colorblock-jacket') {
    const under = t.under ?? '#c2357a';
    const navy = t.color3 ?? '#1f2a44';
    const inner = torsoRings(d, { hem: [1.0, 1.25], chest: [0.92, 1.08], drop: 0.015 });
    // Two-tone sweater: jacket colour across the shoulders, zig-zag into the body colour.
    shell(d, rig, inner, mat(under, 'cloth'), { rows: hero ? 12 : 6, paint: ({ v }) => (v > 0.66 && v < 0.92 ? mix(t.color, '#ffffff', 0.12) : under) });
    crew(under);
    hemBand(d, rig, inner, H * 0.018, mat(shade(under, -0.05), 'cloth'), 0.97);
    const outer = torsoRings(d, { hem: [1.26, 1.6], chest: [1.08, 1.3], drop: -0.005, puff: 0.1 });
    const gap = 0.5;
    shell(d, rig, outer, m, { gap });
    hemBand(d, rig, outer, H * 0.022, mat(navy, 'cloth'), 0.98, gap);
    if (hero) for (const sx of [1, -1]) zip(d, rig, outer, sx * gap, c2);
    d.torso = blend(inner, outer);
    // Stand-up collar.
    const y = chestLocal(d, d.shoulderY);
    add(rig.Spine2, loft([{ y: y - H * 0.012, rx: R * 3.4, rz: R * 3 }, { y: y + H * 0.03, rx: R * 3.0, rz: R * 2.6 }, { y: y + H * 0.028, rx: R * 2.5, rz: R * 2.1 }, { y: y - H * 0.01, rx: R * 2.4, rz: R * 2 }], { segments: hero ? 10 : 5, gap: 0.6, capTop: false, capBottom: false }), mat(navy, 'cloth'), [0, 0, -d.torsoD * 0.08]);
    // Yellow shoulders, jacket-colour forearms, dark ribbed cuffs.
    sleeves([...cap, [0.03, 2.7], [0.32, 2.9]], mat(c2, 'cloth'));
    sleeves([[0.32, 2.95], [0.6, 3.2], [0.82, 3.7], [0.88, 3.0]], m, { jitter: 0.04 });
    sleeves([[0.87, 2.2], [0.97, 2.0]], mat(navy, 'cloth'));
  } else if (t.kind === 'band-jacket') {
    // Frock coat: slim chest, skirt flaring below the waist.
    d.torso = torsoRings(d, { hem: hero ? [1.2, 1.55] : [1.24, 1.6], chest: [0.94, 1.14], drop: 0.055, puff: -0.03 });
    shell(d, rig, d.torso, m, { segments: hero ? 14 : 9, jitter: 0.02 });
    const braid = t.color2 ?? '#d6a521';
    const gold = mat(braid, 'metal');
    if (hero) strap(d, rig, mat(shade(t.color, -0.05), 'cloth'), [0, d.hipY - H * 0.05], [0, d.shoulderY - d.torsoLen * 0.7], H * 0.004, { steps: 4 });
    // Close rows of braid narrowing to a point, a loop at each end and buttons down the middle.
    const rows = hero ? 10 : 4;
    for (let i = 0; i < rows; i++) {
      const v = i / (rows - 1);
      const y = d.shoulderY - d.torsoLen * (0.1 + v * 0.56);
      const half = d.torsoW * (0.31 - v * 0.09) * (hero ? 0.95 + noise(i, 2) * 0.1 : 1);
      strapAcross(d, rig, gold, -half, half, y, H * (hero ? 0.0065 : 0.014));
      if (hero) for (const sx of [1, -1]) stick(d, rig, lump(H * 0.007, H * 0.0075, H * 0.006, { detail: 0 }), gold, sx * half, y - H * 0.002, { lift: 0.003 });
      if (hero && i % 3 === 1) stick(d, rig, lump(H * 0.009, H * 0.009, H * 0.007, { detail: 0 }), gold, 0, y, { lift: 0.003 });
    }
    if (hero) stick(d, rig, lump(H * 0.009, H * 0.013, H * 0.006, { detail: 0 }), gold, 0, d.shoulderY - d.torsoLen * 0.72, { lift: 0.003 });
    // Stand-up collar, open over a dark stock.
    const y = chestLocal(d, d.shoulderY);
    add(rig.Spine2, loft([{ y: y - H * 0.008, rx: R * 2.9, rz: R * 2.7 }, { y: y + d.neckLen * 0.85, rx: R * 2.2, rz: R * 2.15 }], { segments: hero ? 10 : 7, capBottom: hero, paint: ({ a }) => (Math.abs(a) < 0.4 ? '#17181b' : (t.under ?? '#cf1520')) }), mat(t.under ?? '#cf1520', 'cloth'));
    sleeves([...cap, [0.03, 2.1], [0.4, 2.0], [0.8, 2.15]], m);
    // Deep turned-back cuffs, a red edge and a shimmer across the cloth.
    const cuff = t.color3 ?? '#1fc46a';
    sleeves([[0.75, 2.85], [0.77, 3.0], [1.0, 2.55]], mat(cuff, 'cloth'), {
      segments: hero ? 10 : 6,
      rows: hero ? 4 : undefined,
      paint: ({ row, col }) => {
        const k = noise(row, col, 11);
        return !hero ? cuff : k > 0.9 ? mix(cuff, '#6a4fd0', 0.55) : k > 0.72 ? mix(cuff, '#1fb8c4', 0.55) : k < 0.2 ? shade(cuff, -0.05) : cuff;
      },
    });
    sleeves([[0.785, 3.06], [0.835, 3.0]], mat(t.under ?? '#cf1520', 'cloth'), { segments: hero ? 10 : 6, capTop: hero, capBottom: hero });
    for (const side of SIDES) {
      const sx = side === 'Left' ? 1 : -1;
      if (hero) for (const [dy, dz] of [[0.76, -0.8], [0.8, 0.6]] as const) add(rig[`${side}ForeArm`], lump(H * 0.007, H * 0.007, H * 0.007, { detail: 0 }), gold, [sx * R * 2.75, -d.foreArm * dy, dz * R]);
      // Epaulettes ride on the shoulders, not the arms: a corded board with a curtain of bullion fringe.
      const [ex, ey] = [H * 0.071, chestLocal(d, d.shoulderY - H * 0.002)];
      const [rx, rz] = [H * 0.048, d.torsoD * 0.5 + H * 0.004];
      const tilt = (x: number) => -Math.max(0, x) * 0.16;
      const slope: LoftOpts['shape'] = (p) => void (p.y += tilt(p.x * sx));
      const board: Ring[] = [{ y: 0, rx: rx * 1.02, rz: rz * 1.02, n: 2.6 }, { y: H * 0.009, rx: rx * 1.04, rz: rz * 1.04, n: 2.6 }, { y: H * 0.017, rx: rx * 0.86, rz: rz * 0.86, n: 2.6 }];
      add(rig.Spine2, loft(board, { segments: hero ? 16 : 8, capBottom: hero, shape: slope, paint: ({ row }) => (row === 1 ? shade(braid, 0.05) : braid) }), gold, [sx * ex, ey, 0]);
      const n = hero ? 34 : 10;
      add(rig.Spine2, loft([{ y: -H * 0.056, rx: rx * 1.03, rz: rz * 1.03, n: 2.6 }, { y: 0, rx, rz, n: 2.6 }], {
        segments: n,
        capTop: false,
        capBottom: false,
        shape: (p, a, row, col) => {
          slope(p, a, row, col);
          if (hero && row === 0) p.y += (noise(col % n, 5) - 0.5) * H * 0.012;
          if (hero && col % 2) (p.x *= 0.95), (p.z *= 0.95);
        },
        paint: ({ col }) => (col % 2 ? mix(braid, '#1a1206', 0.72) : braid),
      }), gold, [sx * ex, ey, 0]);
    }
  }
}

/** Accessories rest on whichever layer is further out at each height. */
function blend(inner: Ring[], outer: Ring[]): Ring[] {
  return inner.map((r) => {
    const o = ringAt(outer, r.y);
    return { ...r, rx: Math.max(r.rx, o.rx), rz: (r.rz! + o.rz) / 2 };
  });
}

/** Horizontal braid across the chest. */
export function strapAcross(d: Dims, rig: Rig, m: THREE.Material, x0: number, x1: number, y: number, width: number) {
  const pts: THREE.Vector3[] = [];
  const out: THREE.Vector3[] = [];
  const steps = d.hero ? 6 : 3;
  for (let i = 0; i <= steps; i++) {
    const { p, n } = onTorso(d, x0 + ((x1 - x0) * i) / steps, y);
    pts.push(p.addScaledVector(n, d.H * 0.001));
    out.push(n);
  }
  add(rig.Spine2, ribbon(pts, out, width, d.H * 0.008), m);
}

/** Zip tape down one edge of an open jacket. */
export function zip(d: Dims, rig: Rig, rings: Ring[], a: number, color: string) {
  const pts: THREE.Vector3[] = [];
  const out: THREE.Vector3[] = [];
  for (const r of rings.slice(0, -2)) {
    const n = r.n ?? 2;
    const k = (Math.abs(Math.sin(a)) ** n + Math.abs(Math.cos(a)) ** n) ** (-1 / n);
    pts.push(new THREE.Vector3(Math.sin(a) * k * r.rx, chestLocal(d, r.y), (r.z ?? 0) + Math.cos(a) * k * r.rz! + d.H * 0.001));
    out.push(new THREE.Vector3(Math.sin(a) * 0.3, 0, 1));
  }
  add(rig.Spine2, ribbon(pts, out, d.H * 0.011, d.H * 0.005), mat(color));
}

/** Graffiti print: three rows of chunky letters with drips. */
export function print(def: CharacterDef, d: Dims, rig: Rig) {
  const t = def.top;
  const rand = rng(def.id + 'print');
  const rows = [t.color2!, t.color3 ?? t.color2!, '#2ec4b0'];
  const width = d.torsoW * 0.72;
  const letterH = d.torsoLen * 0.16;
  rows.forEach((color, r) => {
    const y = d.hipY + d.torsoLen * (0.66 - r * 0.17);
    const n = d.hero ? 4 + (r % 2) : 2;
    const lw = width / n;
    for (let i = 0; i < n; i++) {
      const x = -width / 2 + lw * (i + 0.5);
      const roll = (rand() - 0.5) * 0.22;
      if (!d.hero) {
        stick(d, rig, plate(rect(lw * 0.92, letterH * 0.9), d.H * 0.005), mat(color), x, y, { roll });
        continue;
      }
      // Each letter is two or three strokes, so it reads as lettering without spelling anything.
      const stroke = lw * 0.36;
      stick(d, rig, plate(rect(stroke, letterH), d.H * 0.004), mat(color), x - lw * 0.27, y, { roll });
      stick(d, rig, plate(rect(lw * 0.72, stroke), d.H * 0.0045), mat(color), x, y + letterH * (rand() < 0.5 ? 0.36 : 0.05), { roll });
      if (rand() < 0.75) stick(d, rig, plate(rect(stroke, letterH * (0.6 + rand() * 0.4)), d.H * 0.004), mat(color), x + lw * 0.25, y - letterH * 0.05, { roll });
      if (r === 2) stick(d, rig, plate(rect(stroke * 0.45, letterH * 0.9), d.H * 0.003), mat(color), x + lw * (rand() - 0.5) * 0.5, y - letterH * 0.8);
    }
  });
  if (d.hero) stick(d, rig, plate(rect(d.torsoW * 0.18, d.torsoLen * 0.13), d.H * 0.007), mat('#f0dc3a'), -d.torsoW * 0.1, d.hipY + d.torsoLen * 0.43, { roll: 0.08 });
}

// ---------------------------------------------------------------- bottoms, socks, shoes

export function buildBottom(def: CharacterDef, d: Dims, rig: Rig) {
  const b = def.bottom;
  const m = mat(b.color, 'cloth');
  const L = d.legR;
  const { hero, H } = d;
  const wide = b.kind === 'baggy-shorts' || b.kind === 'cargo-pants' ? 1.08 : b.kind === 'skinny-jeans' ? 0.86 : 0.98;
  const W = (d.torsoW / 2) * wide;
  const D = (d.torsoD / 2) * wide * 1.1;
  const camo = [b.color, b.color2 ?? shade(b.color, -0.1), mix(b.color, '#8c7a4a', 0.6), mix(b.color, '#1c2014', 0.6)];
  const paint: LoftOpts['paint'] = b.kind === 'cargo-pants' ? ({ row, col, y }) => camo[Math.floor(noise(Math.floor(row / 1.5), Math.floor(col / 2), Math.round(y * 9)) * 4)]! : undefined;
  add(rig.Hips, loft([{ y: -H * 0.05, rx: W * 0.92, rz: D * 0.86, n: 2.8 }, { y: -H * 0.01, rx: W, rz: D, n: 2.8 }, { y: H * 0.05, rx: W * 0.96, rz: D * 0.96, n: 2.6 }], { segments: hero ? 14 : 9, paint }), m);

  const profile: Record<typeof b.kind, Profile> = {
    shorts: [[0, 2.25], [0.1, 2.45], [0.42 * b.length, 2.65]],
    'baggy-shorts': [[0, 2.5], [0.1, 2.9], [0.4, 3.1], [0.62, 3.25]],
    'skinny-jeans': [[0, 1.75], [0.3, 1.55], [0.5, 1.5], [0.8, 1.3], [0.9, 1.45], [1.0, 1.3]],
    'cargo-pants': [[0, 2.4], [0.2, 2.6], [0.45, 2.5], [0.58, 2.75], [0.72, 2.3], [0.8, 2.65], [0.88, 2.1], [0.95, 2.35], [1.0, 1.7]],
    // Slim, bunched up where they meet the shoe.
    trousers: [[0, 1.8], [0.4, 1.6], [0.84, 1.5], [0.865, 2.0], [0.89, 1.55], [0.92, 2.15], [0.95, 1.7], [1.0, 2.2]],
  };
  const p = profile[b.kind];
  const hang = b.kind === 'baggy-shorts';
  const end = p[p.length - 1]!;
  for (const side of SIDES) {
    const sx = side === 'Left' ? 1 : -1;
    legCover(rig, d, side, p.map(([t, r]) => [t, r * L]), m, { hang, paint, jitter: b.kind === 'cargo-pants' ? 0.12 : b.kind === 'shorts' ? 0.02 : 0.05, rows: paint && hero ? 13 : undefined, segments: hero ? 10 : 6, joint: paint ? mat(camo[1]!, 'cloth') : undefined });
    if (b.kind === 'cargo-pants') {
      const pocket = mat(mix(b.color, camo[1]!, 0.4), 'cloth');
      add(rig[`${side}Leg`], box(L * 1.3, d.shin * 0.3, L * 3.1, { taperX: 0.8 }), pocket, [sx * L * 2.5, -d.shin * 0.12, 0]);
      add(rig[`${side}Leg`], box(L * 1.5, d.shin * 0.09, L * 3.3), mat(camo[1]!, 'cloth'), [sx * L * 2.5, d.shin * 0.02, 0]);
    } else if (b.kind === 'trousers' && b.color2) {
const stripe = mat(b.color2, 'cloth');
      const wide = L * (hero ? 1.25 : 1.5);
      add(rig[`${side}UpLeg`], box(L * 0.35, d.thigh, wide, { anchor: 'top' }), stripe, [sx * L * 1.62, 0, 0], [0, 0, sx * -0.012]);
      add(rig[`${side}Leg`], box(L * 0.35, d.shin * 0.72, wide, { anchor: 'top' }), stripe, [sx * L * 1.5, 0, 0]);
      if (hero) add(rig[`${side}Leg`], box(L * 0.7, d.shin * 0.27, wide, { anchor: 'top' }), stripe, [sx * L * 1.8, -d.shin * 0.7, 0], [0, 0, sx * 0.08]);
    } else if (b.kind === 'skinny-jeans') {
      if (b.color2) {
        // Ripped knee: skin showing through, frayed threads across.
        const z = L * 1.42;
        add(rig[`${side}Leg`], plate([[-L * 1.05, 0], [-L * 0.7, -d.shin * 0.16], [L * 0.8, -d.shin * 0.12], [L * 1.0, d.shin * 0.03], [L * 0.3, d.shin * 0.12], [-L * 0.8, d.shin * 0.1]], L * 0.25), mat(def.skin), [0, 0, z]);
        if (hero) for (let i = 0; i < 3; i++) add(rig[`${side}Leg`], box(L * 1.8, L * 0.12, L * 0.12), mat(mix(b.color, '#ffffff', 0.45)), [0, d.shin * (0.06 - i * 0.06), z + L * 0.28], [0, 0, (i - 1) * 0.12]);
      }
      if (hero) for (const t of [0.52, 0.6]) legCover(rig, d, side, [[t, L * 1.5], [t + 0.02, L * 1.66], [t + 0.05, L * 1.45]], mat(shade(b.color, -0.02), 'cloth'), { jitter: 0.1 });
    } else if (b.kind !== 'shorts') {
      // Turned-up hem on long shorts.
      legCover(rig, d, side, [[end[0] - 0.05, end[1] * L * 1.03], [end[0] + 0.005, end[1] * L * 1.05]], mat(shade(b.color, b.kind === 'baggy-shorts' ? 0.03 : -0.04), 'cloth'), { hang, segments: hero ? 10 : 5 });
    }
  }
}

export function buildSocks(def: CharacterDef, d: Dims, rig: Rig) {
  const s = def.socks;
  if (s.kind === 'none') return;
  const L = d.legR;
  for (const side of SIDES) {
    // Tube socks are pulled right up to the knee and flare into the shoe.
    const tall = s.kind === 'tube' && d.hero;
    legCover(rig, d, side, tall ? [[0.502, L * 1.26], [0.7, L * 1.2], [1.0, L * 1.5]] : [[0.6, L * 1.32], [0.8, L * 1.25], [1.0, L * 1.15]], mat(s.color, 'cloth'), { segments: d.hero ? 8 : 5 });
    const stripes = s.kind === 'striped' ? [s.color2, s.color3, s.color2, s.color3, s.color2] : [s.color2, s.color2, s.color2];
    const [step, h] = s.kind === 'striped' ? [0.062, 0.036] : [0.042, 0.022];
    const top = tall ? 0.525 : 0.625;
    stripes.forEach((c, i) => {
      if (c) legCover(rig, d, side, [[top + i * step, L * (tall ? 1.32 : 1.38)], [top + i * step + (tall && i === 1 ? h * 0.6 : h), L * (tall ? 1.32 : 1.38)]], mat(c, 'cloth'), { segments: d.hero ? 8 : 5, capTop: d.hero, capBottom: d.hero });
    });
  }
}

/**
 * Shoes are the second read after the head: long, wide toe box, sculpted sole, proper lacing.
 * Each is a stack of footprints that shortens towards the ankle, so the side view slopes like a real shoe.
 */
export function buildShoes(def: CharacterDef, d: Dims, rig: Rig) {
  const s = def.shoes;
  const { hero, H, ankleY: ay } = d;
  const kind = s.kind;
  const size = { 'chunky-sneakers': [1.2, 1.04], 'hi-tops': [0.98, 1.06], 'work-boots': [1.12, 1.08], 'platform-sneakers': [1.02, 0.96] }[kind] as [number, number];
  const w = d.footW * size[0];
  const l = d.footL * size[1];
  const soleH = H * { 'chunky-sneakers': 0.036, 'hi-tops': 0.02, 'work-boots': 0.024, 'platform-sneakers': 0.036 }[kind];
  const upperH = H * { 'chunky-sneakers': 0.096, 'hi-tops': 0.125, 'work-boots': 0.13, 'platform-sneakers': 0.088 }[kind] * (hero ? 1 : 0.85);
  const accent = s.color2 ?? shade(s.color, -0.2);
  const sole = s.sole ?? '#f2efe8';
  const seg = hero ? 14 : 8;
  // Wider at the ball of the foot than at the heel.
  const lastShape: LoftOpts['shape'] = (p) => void (p.x *= 1 + (p.z / l) * 0.28);
  const high = kind === 'hi-tops' || kind === 'work-boots';
  const k = high ? 0.62 : 1;
  const chunky = kind === 'chunky-sneakers';
  const platform = kind === 'platform-sneakers';
  // Chunky trainers carry a tall, blunt toe box; the rest slope from the ground.
  const upper: Ring[] = chunky || platform ? [
    { y: 0, rx: w * 0.49, rz: l * 0.485, n: 3 },
    { y: upperH * 0.17, rx: w * 0.5, rz: l * 0.485, n: 3 },
    { y: upperH * 0.46, rx: w * 0.47, rz: l * 0.455, z: -l * 0.012, n: 3 },
    { y: upperH * 0.55, rx: w * 0.4, rz: l * 0.37, z: -l * 0.08, n: 2.8 },
    { y: upperH * 0.64, rx: w * 0.36, rz: l * 0.29, z: -l * 0.15, n: 2.5 },
    { y: upperH * 0.82, rx: w * 0.32, rz: l * 0.235, z: -l * 0.2, n: 2.4 },
  ] : [
    { y: 0, rx: w * 0.48, rz: l * 0.485, n: 2.7 },
    { y: upperH * 0.24 * k, rx: w * 0.48, rz: l * 0.48, z: -l * 0.005, n: 2.7 },
    { y: upperH * 0.42 * k, rx: w * 0.44, rz: l * 0.42, z: -l * 0.05, n: 2.6 },
    { y: upperH * 0.66 * k, rx: w * 0.37, rz: l * 0.315, z: -l * 0.145, n: 2.5 },
    { y: upperH * 0.95 * k, rx: w * 0.34, rz: l * 0.235, z: -l * 0.215, n: 2.4 },
  ];
  if (high) upper.push({ y: upperH * 0.86, rx: w * 0.34, rz: l * 0.225, z: -l * 0.225, n: 2.3 });
  upper.push({ y: upperH, rx: w * 0.36, rz: l * 0.24, z: -l * 0.22, n: 2.3 });

  const paint: LoftOpts['paint'] = ({ row, a, z }) => {
    const b = Math.abs(a);
    const top = row === upper.length - 2;
    if (kind === 'chunky-sneakers') {
      // Mudguard, blunt toe cap, then a bright panel sweeping from the arch to the instep.
      const u = z / l;
      if (row === 0) return shade(s.color, 0.035);
      if (row <= 2 && u > 0.2) return s.color;
      if (row === 1) return u > -0.2 ? accent : s.color;
      if (row === 2) return u > -0.05 || b > 2.4 ? accent : s.color;
      if (row === 3) return b < 1.3 ? accent : s.color;
      if (row === 4) return b > 2.0 ? accent : s.color;
      return s.color;
    }
    if (kind === 'hi-tops') {
      if (b < 0.95 && row <= 1) return row === 0 ? accent : s.color2 ? mix(s.color, accent, 0.85) : s.color;
      if (b > 2.4) return row <= 2 || top ? accent : s.color;
      return (row === 1 && b > 1.2) || row === upper.length - 3 ? accent : s.color;
    }
    if (kind === 'work-boots') return top ? shade(s.color, -0.12) : b < 0.8 && row <= 1 ? shade(s.color, 0.05) : b > 2.5 ? shade(s.color, -0.05) : s.color;
    return s.color;
  };

  for (const side of SIDES) {
    const foot = rig[`${side}Foot`];
    const turn = (side === 'Left' ? 1 : -1) * (hero ? (chunky ? 0.36 : 0.2) : 0.12);
    // Bake the toe-out into each part: consolidate() only looks at direct children of a bone.
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, tilt = 0, yaw = 0) => {
      geo.rotateX(tilt);
      geo.rotateY(yaw);
      geo.translate(x, y - ay, z + l * 0.24);
      geo.rotateY(turn);
      add(foot, geo, m);
    };
    const tread = kind === 'chunky-sneakers' || kind === 'work-boots';
    put(
      platform ? loft((hero ? [0, 0.2, 0.4, 0.6, 0.8, 1] : [0, 0.33, 0.66, 1]).map((t) => ({ y: soleH * t, rx: w * (0.53 - t * 0.015), rz: l * (0.515 - t * 0.01), n: 2.8 })), { capBottom: hero, segments: seg, shape: lastShape, paint: ({ row }) => (row % 2 ? accent : sole) }) :
      loft([{ y: 0, rx: w * 0.5, rz: l * 0.49, n: 2.8 }, { y: soleH * 0.5, rx: w * 0.535, rz: l * 0.515, n: 2.8 }, { y: soleH, rx: w * 0.52, rz: l * 0.505, n: 2.8 }].filter((_, i) => hero || i !== 1), {
        capBottom: hero,
        segments: chunky && hero ? 42 : tread && hero ? 26 : seg,
        shape: (p, a, row, col) => {
          lastShape(p, a, row, col);
          // Moulded blocks: every third column is a groove on chunky soles.
          if (tread && hero && row < 2 && (chunky ? col % 3 === 0 : col % 2)) p.multiply(new THREE.Vector3(0.95, 1, 0.965));
          // Tread wraps up over the toe.
          if (chunky && row > 0 && p.z > l * 0.2) p.y += soleH * 0.35;
          // Toe spring.
          if (row === 0) p.y += soleH * 0.4 * THREE.MathUtils.smoothstep(p.z, l * 0.15, l * 0.5);
        },
        paint: ({ row, col, a }) => (hero && kind === 'hi-tops' && row === 0 ? (s.color2 ?? sole) : kind === 'hi-tops' && Math.abs(a) > 1.3 && col % 4 === 0 ? accent : chunky ? (hero && col % 3 === 0 && row === 0 ? shade(sole, -0.14) : sole) : tread && col % 2 && row === 0 ? shade(sole, -0.06) : sole),
      }),
      mat(sole),
      0, 0, 0,
    );
    put(loft(upper, { segments: chunky && hero ? 18 : seg, capBottom: hero, capTop: hero, jitter: 0.02, seed: 9, shape: lastShape, paint }), mat(s.color), 0, soleH, 0);

    // Tongue and laces follow the slope of the instep.
    const front = (t: number) => {
      const r = ringAt(upper, upperH * t);
      return { y: soleH + upperH * t, z: r.z + r.rz, w: r.rx * 0.62 };
    };
    const tongueTop = front(0.98);
    const tongue = kind === 'work-boots' ? shade(s.color, -0.1) : high || platform ? s.color : accent;
    if (hero || !high) put(box(w * 0.4, upperH * (high ? 0.26 : 0.34), l * 0.06, { taperX: 0.85 }), mat(tongue, 'cloth'), 0, tongueTop.y + upperH * 0.02, tongueTop.z - l * 0.01, high ? -0.1 : -0.35);
    const lace = mat(s.laces ?? (kind === 'work-boots' ? accent : '#17171a'), 'cloth');
    const [t0, t1] = high ? [0.3, 0.86] : chunky || platform ? [0.58, 0.88] : [0.46, 0.86];
    const n = hero ? (high ? 5 : 4) : 2;
    for (let i = 0; i < n; i++) {
      const t = t0 + ((t1 - t0) * i) / (n - 1);
      const f = front(t);
      const thick = H * (chunky ? 0.004 : 0.0055);
      if (hero) for (const cross of [1, -1]) put(box(f.w * 1.75, thick, thick * 1.4), lace, 0, f.y, f.z + thick * 0.4, 0, cross * 0.02 + 0);
      else put(box(f.w * 1.7, thick * 1.6, thick * 2), lace, 0, f.y, f.z, 0);
      if (hero && i < n - 1) {
        const g = front(t + (t1 - t0) / (n - 1));
        const len = Math.hypot(g.y - f.y, g.z - f.z, f.w * 1.5);
        for (const sx of [1, -1]) {
          const b = box(len, thick * 0.9, thick * 0.9);
          b.rotateZ(sx * Math.atan2(Math.hypot(g.y - f.y, g.z - f.z), f.w * 1.5));
          put(b, lace, 0, (f.y + g.y) / 2, (f.z + g.z) / 2 + thick * 1.2, Math.atan2(g.z - f.z, g.y - f.y));
        }
      }
    }
    if (platform && hero) {
      // Square buckle on the outer side of the instep.
      const f = front(0.5);
      const out = side === 'Left' ? 1 : -1;
      put(box(H * 0.005, H * 0.022, H * 0.02), lace, out * w * 0.47, soleH + upperH * 0.42, f.z - l * 0.28);
      put(box(H * 0.006, H * 0.012, H * 0.009), mat(s.color), out * w * 0.475, soleH + upperH * 0.4, f.z - l * 0.28);
    }
    if (hero) {
      // Bow.
      const f = front(t1);
      for (const sx of [1, -1]) {
        const big = chunky ? 1.35 : 1;
        const loop = torus(H * 0.014 * big, H * 0.0026, { radial: 4, tubular: 8 });
        loop.scale(1.45, 0.6, 1);
        put(loop, lace, sx * H * 0.02 * big, f.y + H * 0.002, f.z + H * 0.012, 0.9, sx * 0.3);
      }
    }
  }
}

/** Big square shades: the lenses cover the eyes completely (Metal). */
export function buildSunglasses(d: Dims, rig: Rig, color: string) {
  const e = eyeLayout(d);
  const frame = mat(shade(color, 0.03));
  const lens = mat('#060608');
  const { headW: w, headH: h, headD: dd } = d;
  const [lw, lh] = [w * 0.46, h * 0.34];
  const z = e.z + e.r * 0.45;
  for (const sx of [1, -1]) {
    const pts = (k: number): [number, number][] => {
      const [a, b] = [(lw / 2) * k, (lh / 2) * k];
      const q: [number, number][] = [[-a * 0.82, -b], [a * 0.82, -b], [a, -b * 0.5], [a, b], [-a, b], [-a, -b * 0.5]];
      return q;
    };
    add(rig.Head, plate(pts(1), h * 0.055, 0.97), frame, [sx * w * 0.245, e.y - h * 0.012, z], [0, sx * 0.12, 0]);
    add(rig.Head, plate(pts(0.82), h * 0.01, 0.97), lens, [sx * w * 0.245 + sx * h * 0.006, e.y - h * 0.012, z + h * 0.053], [0, sx * 0.12, 0]);
    add(rig.Head, box(h * 0.03, h * 0.05, dd * 0.62), frame, [sx * w * 0.5, e.y + h * 0.08, z - dd * 0.3]);
  }
  add(rig.Head, box(w * 0.08, h * 0.045, h * 0.05), frame, [0, e.y + h * 0.09, z + h * 0.035]);
}

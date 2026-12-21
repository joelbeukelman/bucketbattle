import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Dims, Rig } from '../rig';
import { add, box, cyl, disc, loft, lump, mat, mix, noise, plate, ringAt, rng, shade, type LoftOpts, type Ring } from '../geometry';

/** Head profile in units of head height / width / depth, chin to crown. The face is the flat +Z side. */
const HEAD: [y: number, rx: number, rz: number, z: number, n: number][] = [
  [0.0, 0.17, 0.14, 0.19, 2.6],
  [0.07, 0.3, 0.25, 0.13, 2.6],
  [0.17, 0.405, 0.36, 0.07, 2.5],
  [0.3, 0.46, 0.44, 0.02, 2.5],
  [0.45, 0.5, 0.485, 0, 2.6],
  [0.62, 0.5, 0.5, -0.01, 2.6],
  [0.78, 0.465, 0.48, -0.02, 2.5],
  [0.91, 0.36, 0.39, -0.03, 2.3],
  [1.0, 0.18, 0.2, -0.03, 2],
];
export const headRings = (d: Dims, grow = 1): Ring[] =>
  HEAD.map(([y, rx, rz, z, n]) => ({ y: y * d.headH, rx: rx * d.headW * grow, rz: rz * d.headD * grow, z: z * d.headD, n }));

/** Face surface depth at a height (fraction of head height). */
export function faceZ(d: Dims, y: number) {
  const r = ringAt(headRings(d), y * d.headH);
  return r.z + r.rz;
}

/** Eye layout shared by the face, lids and sunglasses. */
export function eyeLayout(d: Dims) {
  const r = d.headH * 0.14;
  return { r, y: d.headH * 0.485, x: d.headW * 0.235, z: faceZ(d, 0.485) - r * 0.42 };
}

type Bones = [THREE.Object3D, number, number][];
const armBones = (rig: Rig, d: Dims, side: 'Left' | 'Right'): Bones => [
  [rig[`${side}Arm`], 0, d.upperArm],
  [rig[`${side}ForeArm`], d.upperArm, d.upperArm + d.foreArm],
];
const legBones = (rig: Rig, d: Dims, side: 'Left' | 'Right'): Bones => [
  [rig[`${side}UpLeg`], 0, d.thigh],
  [rig[`${side}Leg`], d.thigh, d.thigh + d.shin],
];

/** [position along the limb (0 = shoulder/hip, 1 = wrist/ankle), radius]. */
export type Profile = [t: number, r: number][];

/**
 * Garment or skin on a limb, drawn as a profile. Split at the elbow/knee so it bends with the
 * pose, with a joint ball filling the outside of the bend.
 */
function limb(bones: Bones, profile: Profile, material: THREE.Material, d: Dims, o: LoftOpts & { joint?: THREE.Material } = {}) {
  const total = bones[1]![2];
  const at = (t: number) => {
    const i = Math.max(1, profile.findIndex((p) => p[0] >= t - 1e-9));
    const [a, b] = [profile[i - 1]!, profile[i]!];
    return a[1] + (b[1] - a[1]) * THREE.MathUtils.clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1);
  };
  const [t0, t1] = [profile[0]![0], profile[profile.length - 1]![0]];
  bones.forEach(([bone, s0, s1], i) => {
    const lo = Math.max(t0, i === 0 ? -1 : s0 / total);
    const hi = Math.min(t1, s1 / total);
    if (hi - lo < 1e-4) return;
    const ts = [lo, ...profile.map((p) => p[0]).filter((t) => t > lo + 1e-4 && t < hi - 1e-4), hi].reverse();
    const rows = o.rows ? Math.max(1, Math.round((o.rows * (hi - lo)) / (t1 - t0))) : undefined;
    add(bone, loft(ts.map((t) => ({ y: -(t * total - s0), rx: at(t), n: 2.3 })), { segments: d.hero ? 9 : 5, capTop: d.hero || i === 0, capBottom: d.hero || i === 1, seed: i + 1, ...o, rows }), material);
  });
  const mid = bones[0]![2] / total;
  if (d.hero && t0 < mid && t1 > mid) {
    const r = at(mid) * 0.98;
    add(bones[1]![0], lump(r, r, r, { detail: d.hero ? 1 : 0 }), o.joint ?? material);
  }
}
export const armCover = (rig: Rig, d: Dims, side: 'Left' | 'Right', p: Profile, m: THREE.Material, o?: LoftOpts & { joint?: THREE.Material }) => limb(armBones(rig, d, side), p, m, d, o);
export const legCover = (rig: Rig, d: Dims, side: 'Left' | 'Right', p: Profile, m: THREE.Material, o?: LoftOpts & { joint?: THREE.Material }) => limb(legBones(rig, d, side), p, m, d, o);

/** Skin: limbs, hands, neck. Garments are layered on top by other builders. */
export function buildBody(def: CharacterDef, d: Dims, rig: Rig, grip: boolean) {
  const skin = mat(def.skin);
  const R = d.armR;
  for (const side of ['Left', 'Right'] as const) {
    armCover(rig, d, side, [[0, R * 1.15], [0.3, R], [0.5, R * 0.98], [0.62, R * 1.08], [1, R * 0.8]], skin);
    legCover(rig, d, side, [[0, d.legR * 1.2], [0.45, d.legR * 0.98], [0.52, d.legR * 1.08], [0.66, d.legR * 1.1], [1, d.legR * 0.82]], skin);
    buildHand(rig[`${side}Hand`], d, skin, side === 'Left' ? -1 : 1, grip);
  }
  add(rig.Neck, cyl(R * 1.25, R * 1.6, d.neckLen + d.headH * 0.22, { anchor: 'bottom', segments: d.hero ? 8 : 6 }), skin, [0, -R * 1.5, 0]);
}

/** Palm facing the body, thumb forward. Fingers hang loose, or fold into a fist round the stick. */
function buildHand(hand: THREE.Object3D, d: Dims, skin: THREE.Material, inward: number, grip: boolean) {
  const L = d.hand;
  const w = d.hero ? L * 0.46 : d.armR * 2;
  const t = d.hero ? L * 0.24 : d.armR * 1.4;
  if (!d.hero) {
    add(hand, box(t, L * 0.95, w, { anchor: 'top', taperX: 1.1, taperZ: 0.85 }), skin);
    return;
  }
  add(hand, loft([{ y: -L * 0.5, rx: t * 0.5, rz: w * 0.54, n: 3 }, { y: -L * 0.28, rx: t * 0.56, rz: w * 0.5, n: 3 }, { y: L * 0.04, rx: d.armR * 0.82, rz: d.armR * 0.85 }], { segments: 8 }), skin);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * w * 0.27;
    const len = L * [0.4, 0.46, 0.48, 0.42][i]!;
    const fw = w * 0.25;
    if (grip) {
      add(hand, box(L * 0.2, fw * 1.1, fw), skin, [inward * t * 0.35, -L * 0.5, z], [0, 0, 0]);
      add(hand, box(t * 0.5, L * 0.3, fw), skin, [inward * t * 0.95, -L * 0.36, z], [0, 0, inward * 0.15]);
    } else {
      add(hand, box(fw, len * 0.56, fw, { anchor: 'top' }), skin, [0, -L * 0.47, z], [0, 0, inward * 0.12]);
      add(hand, box(fw * 0.88, len * 0.5, fw * 0.88, { anchor: 'top', taperX: 1.2, taperZ: 1.2 }), skin, [inward * len * 0.07, -L * 0.47 - len * 0.52, z], [0, 0, inward * 0.42]);
    }
  }
  const thumb: [number, number, number] = grip ? [0.5, 0, inward * 0.7] : [-0.5, 0, inward * 0.25];
  add(hand, box(w * 0.28, L * 0.42, w * 0.3, { anchor: 'top', taperX: 1.15, taperZ: 1.15 }), skin, [inward * t * 0.25, -L * 0.12, w * 0.42], thumb);
}

/** Faceted head after the turnarounds: flat face, square jaw, wedge nose, half-lidded eyes, cupped ears (C5, C7). */
export function buildHead(def: CharacterDef, d: Dims, rig: Rig) {
  const head = rig.Head;
  const skin = mat(def.skin);
  const { headH: h, headW: w, headD: dd } = d;
  const hero = d.hero;
  const warm = mix(def.skin, '#c8432c', 0.22);
  const dark = shade(def.skin, -0.07);
  const hair = def.hair.color;
  const covered = def.hair.kind !== 'none';
  const seg = hero ? 16 : 9;

  add(
    head,
    loft(headRings(d), {
      segments: seg,
      jitter: 0.025,
      seed: def.id.charCodeAt(1),
      paint: ({ a, y }) => {
        const v = y / h;
        const back = Math.abs(a);
        if (covered) {
          // Hairline: round the back and temples, with a short fade above the neck and a sideburn.
          if (v > 0.8 || (back > 1.9 && v > 0.36) || (back > 1.35 && back < 1.9 && v > 0.52)) return hair;
          if (back > 1.9 && v > 0.22) return mix(hair, def.skin, 0.45);
        }
        if (def.face.beard && ((v < 0.12 && back < 1.3) || (back > 0.95 && back < 1.5 && v < 0.5))) return hair;
        return def.skin;
      },
    }),
    skin,
    [0, 0, 0],
    [0, 0, 0],
    'skull',
  );

  // Ears: a rim with a sunken, warmer bowl, turned to face forward like the sheets.
  const e = d.earScale;
  const [ex, ey] = [h * 0.11 * e, h * 0.13 * e];
  for (const sx of [1, -1]) {
    const ear = loft(
      [
        { y: -h * 0.03, rx: ex * 0.6, rz: ey * 0.6 },
        { y: h * 0.02, rx: ex, rz: ey, n: 2.4 },
        { y: h * 0.055, rx: ex * 0.92, rz: ey * 0.93, n: 2.4 },
        { y: h * 0.05, rx: ex * 0.64, rz: ey * 0.68, n: 2.4 },
        { y: h * 0.012, rx: ex * 0.42, rz: ey * 0.46 },
      ],
      { segments: hero ? 10 : 6, capBottom: hero, paint: ({ row }) => (row === 3 ? mix(warm, '#2a100a', 0.18) : row === 2 ? warm : def.skin) },
    );
    ear.rotateX(Math.PI / 2);
    add(head, ear, skin, [sx * (w * 0.485 + ex * 0.7), h * 0.4, -dd * 0.06], [0, sx * 0.42, sx * -0.1]);
  }

  // Eyes: skin socket, white cut flat by the lid, a big pupil tucked under it.
  const eye = eyeLayout(d);
  const cut = 1 - def.face.lids * 1.55;
  const r = eye.r;
  for (const sx of [1, -1]) {
    const yaw = sx * 0.24;
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, roll = 0) => {
      geo.rotateZ(roll);
      geo.translate(x, y, z);
      geo.rotateY(yaw);
      add(head, geo, m, [sx * eye.x, eye.y, eye.z]);
    };
    if (hero) put(plate(disc(r * 1.16, r * 1.12, 12), r * 0.24, 0.9, r * 0.7), mat(dark), 0, -r * 0.04, 0);
    put(plate(disc(r, r * 0.98, hero ? 16 : 10, cut), r * 0.36, 0.94, r * 0.4), mat('#f6f3ec', 'gloss'), 0, 0, 0);
    // Pupils sit slightly inwards, clipped by the same lid line.
    const pr = r * 0.66;
    put(plate(disc(pr, pr * 1.05, hero ? 14 : 8, THREE.MathUtils.clamp((cut * r * 0.98 + r * 0.06) / (pr * 1.05), -0.9, 1)), r * 0.05, 0.96), mat('#12100f'), -sx * r * 0.08, -r * 0.06, r * 0.36);
    if (def.face.lids > 0.02) {
      const lid = disc(r * 1.12, r * 1.12, hero ? 14 : 8, 1, cut * 0.86);
      put(plate(lid, r * 0.5, 0.86, r * 0.7), mat(shade(def.skin, -0.025)), 0, 0, 0);
      if (hero) put(box(r * 2 * Math.sqrt(Math.max(0.1, 1 - cut * cut)) * 1.04, r * 0.09, r * 0.2), mat('#1c1210'), 0, cut * r * 0.97, r * 0.44);
    }
    const brow: [number, number][] = [[-r * 1.15, -r * 0.24], [r * 1.05, -r * 0.2], [r * 1.22, r * 0.05], [r * 0.95, r * 0.28], [-r * 1.1, r * 0.28]];
    put(plate(sx > 0 ? brow : brow.map(([x, y]) => [-x, y] as [number, number]).reverse(), r * 0.36, 0.86, r * 0.6), mat(def.face.brows), 0, r * 1.22, r * 0.3, sx * 0.07);
  }

  // Nose: narrow bridge, broad flat tip, slightly warmer.
  const nz = faceZ(d, 0.34);
  add(
    head,
    loft(
      [
        { y: h * 0.285, rx: h * 0.05, rz: h * 0.035, z: nz + h * 0.01, n: 2.6 },
        { y: h * 0.315, rx: h * 0.082, rz: h * 0.075, z: nz + h * 0.02, n: 2.8 },
        { y: h * 0.355, rx: h * 0.062, rz: h * 0.078, z: nz + h * 0.018, n: 2.8 },
        { y: h * 0.5, rx: h * 0.032, rz: h * 0.035, z: nz, n: 3 },
      ],
      { segments: hero ? 8 : 6, paint: ({ row }) => (row === 0 ? mix(warm, '#2a100a', 0.3) : row === 1 ? mix(def.skin, warm, 0.7) : def.skin) },
    ),
    skin,
  );

  // Mouth: deadpan, corners turned down.
  const my = 0.185;
  const mz = faceZ(d, my);
  const lipDark = mix(def.skin, '#1a0806', 0.72);
  add(head, box(h * 0.15, h * 0.016, h * 0.03), mat(lipDark), [0, h * my, mz]);
  for (const sx of [1, -1]) add(head, box(h * 0.075, h * 0.015, h * 0.03), mat(lipDark), [sx * h * 0.106, h * (my - 0.009), mz - h * 0.008], [0, sx * 0.25, sx * -0.26]);
  if (hero) {
    add(head, plate([[-h * 0.105, h * 0.001], [h * 0.105, h * 0.001], [h * 0.035, h * 0.024], [0, h * 0.019], [-h * 0.035, h * 0.024]], h * 0.014, 0.75), mat(mix(def.skin, warm, 0.3)), [0, h * (my + 0.004), mz - h * 0.002]);
    add(head, plate([[-h * 0.055, h * 0.004], [-h * 0.035, -h * 0.032], [h * 0.035, -h * 0.032], [h * 0.055, h * 0.004]], h * 0.02, 0.75), mat(mix(def.skin, warm, 0.4)), [0, h * (my - 0.014), faceZ(d, my - 0.02) - h * 0.002], [0.25, 0, 0]);
  }

  if (def.face.beard) {
    const cz = dd * 0.2;
    add(head, loft([{ y: -h * 0.1, rx: w * 0.06, rz: dd * 0.05, z: cz + dd * 0.05 }, { y: -h * 0.03, rx: w * 0.16, rz: dd * 0.13, z: cz + dd * 0.02 }, { y: h * 0.06, rx: w * 0.24, rz: dd * 0.2, z: cz }, { y: h * 0.12, rx: w * 0.2, rz: dd * 0.24, z: cz - dd * 0.03 }], { segments: 8, jitter: 0.05 }), mat(hair, 'cloth'));
  }
}

/** Hair styles. Hats sit on top; the scalp itself is painted on the skull. */
export function buildHair(def: CharacterDef, d: Dims, rig: Rig) {
  const { kind, color } = def.hair;
  if (kind === 'none' || kind === 'buzz') return;
  const head = rig.Head;
  const { headH: h, headW: w, headD: dd, hero } = d;
  const r = rng(def.id + 'hair');
  const m = mat(color, 'cloth');
  const tint = () => mat(shade(color, (r() - 0.35) * 0.045), 'cloth');

  /** One rope or lock hanging from (or standing on) a point, with uneven thickness. */
  const lock = (len: number, rad: number, pos: [number, number, number], rot: [number, number, number], up = false) => {
    const n = hero ? 5 : 2;
    const rings: Ring[] = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return { y: (up ? t : t - 1) * len, rx: rad * (0.82 + r() * 0.36) * (up ? 1 - t * 0.15 : 0.8 + t * 0.2) };
    });
    add(head, loft(rings, { segments: hero ? 6 : 4 }), tint(), pos, rot);
  };

  if (kind === 'twists') {
    // Short twists poking through the cap opening and hanging at the temples.
    const beads = (x: number, y: number, z: number, n: number, dx: number, dy: number) => {
      for (let i = 0; i < n; i++) add(head, lump(h * 0.026, h * 0.022, h * 0.026, { detail: 0, jitter: 0.3, seed: i }), tint(), [x + dx * i, y + dy * i, z], [i * 0.7, i, 0]);
    };
    const fz = dd * 0.57;
    beads(-w * 0.13, h * 0.96, fz * 0.9, hero ? 4 : 2, -h * 0.012, -h * 0.032);
    beads(0, h * 0.97, fz * 0.92, hero ? 4 : 2, h * 0.004, -h * 0.034);
    beads(w * 0.1, h * 0.96, fz * 0.9, hero ? 5 : 2, h * 0.028, -h * 0.026);
    if (hero) for (const sx of [1, -1]) for (let k = 0; k < 3; k++) beads(sx * w * 0.5, h * (0.7 - k * 0.01), dd * (0.12 - k * 0.2), 3, 0, -h * 0.036);
  } else if (kind === 'long-straight') {
    // Sheets of straight hair: long down the back, shorter panels framing the face.
    const drop = h * 0.72 + d.torsoLen * (hero ? 0.72 : 0.6);
    const n = hero ? 17 : 7;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.36 + (1.28 * i) / (n - 1));
      const side = Math.abs(Math.cos(a)) < 0.75;
      const len = drop * (0.92 + r() * 0.12);
      const width = ((w * 0.56 * Math.PI * 1.28) / n) * 0.68;
      const g = loft([{ y: -len, rx: width * 0.45, rz: h * 0.012 }, { y: -len * 0.85, rx: width, rz: h * 0.03, n: 3 }, { y: -len * 0.35, rx: width * 1.05, rz: h * 0.035, n: 3 }, { y: 0, rx: width * 0.9, rz: h * 0.03, n: 3 }], { segments: 6 });
      add(head, g, tint(), [Math.sin(a) * w * 0.56, h * 0.82, Math.cos(a) * dd * 0.56], [0, a, 0]);
      if (hero && side) add(head, loft([{ y: -len * 0.98, rx: width * 0.2, rz: h * 0.01 }, { y: 0, rx: width * 0.35, rz: h * 0.02 }], { segments: 4 }), tint(), [Math.sin(a) * w * 0.6, h * 0.82, Math.cos(a) * dd * 0.6], [0, a, 0]);
    }
  } else if (kind === 'dreads-up') {
    // A tied burst on top, long dreads round the sides and back.
    const top = hero ? 24 : 12;
    for (let i = 0; i < top; i++) {
      const a = (i / top) * Math.PI * 2 * 2.6;
      const tilt = 0.25 + (i / top) * 1.15;
      lock(h * (0.48 + r() * 0.16), h * 0.066, [Math.sin(a) * w * 0.1, h * 0.98, Math.cos(a) * dd * 0.08 - dd * 0.05], [Math.cos(a) * tilt, 0, -Math.sin(a) * tilt], true);
    }
    add(head, loft([{ y: h * 0.93, rx: w * 0.3 }, { y: h * 1.02, rx: w * 0.24 }, { y: h * 1.08, rx: w * 0.22 }], { segments: 9 }), mat(mix(color, '#7a3b22', 0.5), 'cloth'), [0, 0, -dd * 0.05]);
    const side = hero ? 16 : 9;
    for (let i = 0; i < side; i++) {
      const a = Math.PI * (0.3 + (1.4 * i) / (side - 1));
      const front = Math.cos(a) > 0.1;
      lock(h * (front ? 1.05 : 1.2) * (0.88 + r() * 0.2), h * 0.058, [Math.sin(a) * w * 0.545, h * 0.72, Math.cos(a) * dd * 0.55], [-Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06]);
    }
  } else if (kind === 'braids') {
    const back = hero ? 9 : 5;
    const len = h * 0.75 + d.torsoLen * 0.95;
    for (let i = 0; i < back; i++) {
      const a = Math.PI * (0.66 + (0.68 * i) / (back - 1));
      const width = w * 0.11 * (9 / back);
      add(head, loft([{ y: -len * (0.92 + r() * 0.1), rx: width * 0.4, rz: h * 0.012 }, { y: -len * 0.5, rx: width, rz: h * 0.035, n: 3 }, { y: 0, rx: width, rz: h * 0.03, n: 3 }], { segments: 6 }), tint(), [Math.sin(a) * w * 0.54, h * 0.75, Math.cos(a) * dd * 0.54], [0, a, 0]);
    }
    // Plaits: alternating lobes crossing over each other, tied near the end.
    const n = hero ? 15 : 7;
    const step = (h * 0.62 + d.torsoLen * 0.62) / n;
    for (const sx of [1, -1]) {
      const [x, y, z] = [sx * w * 0.53, h * 0.46, dd * 0.16];
      for (let i = 0; i < n; i++) {
        const k = i % 2 ? 1 : -1;
        const s = 1 - (i / n) * 0.35;
        add(head, lump(h * 0.05 * s, step * 0.85, h * 0.045 * s, { detail: 0 }), noise(i, 1) > 0.5 ? m : tint(), [x + k * h * 0.02 * s, y - i * step, z], [0, 0, k * 0.6]);
      }
      add(head, cyl(h * 0.045, h * 0.045, h * 0.05, { segments: 7 }), mat('#d23a2e'), [x, y - n * step, z]);
      add(head, loft([{ y: -h * 0.16, rx: h * 0.012 }, { y: -h * 0.06, rx: h * 0.05 }, { y: 0, rx: h * 0.03 }], { segments: 5 }), m, [x, y - n * step, z]);
    }
  }
}

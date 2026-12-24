import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Dims, Rig } from '../rig';
import { buildLips } from './lips';
import { sculptedEye, sculptedHead } from './sculpted';
import { add, box, cyl, decal, disc, loft, lump, mat, mix, noise, plate, rect, ringAt, rng, shade, simplify, type LoftOpts, type Ring } from '../geometry';

/** Head profile in units of head height / width / depth, chin to crown. The face is the flat +Z side. */
const HEAD: [y: number, rx: number, rz: number, z: number, n: number][] = [
  [0.0, 0.21, 0.27, 0.1, 2.6],
  [0.07, 0.32, 0.35, 0.05, 2.6],
  [0.17, 0.41, 0.41, 0.025, 2.5],
  [0.3, 0.465, 0.455, 0.005, 2.5],
  [0.45, 0.5, 0.485, 0, 2.6],
  [0.62, 0.5, 0.5, -0.01, 2.6],
  [0.78, 0.465, 0.48, -0.02, 2.5],
  [0.91, 0.36, 0.39, -0.03, 2.3],
  [1.0, 0.18, 0.2, -0.03, 2],
];
export const headRings = (d: Dims, grow = 1): Ring[] =>
  d.sculpted ? sculptedHead(d) : HEAD.map(([y, rx, rz, z, n]) => ({ y: y * d.headH, rx: rx * d.headW * grow, rz: rz * d.headD * grow, z: z * d.headD, n }));

/** Face surface depth at a height (fraction of head height). */
export function faceZ(d: Dims, y: number) {
  const r = ringAt(headRings(d), y * d.headH);
  return r.z + r.rz;
}

/** Eye layout shared by the face, lids and sunglasses. */
export function eyeLayout(d: Dims) {
  if (d.sculpted) return sculptedEye(d);
  const r = d.headH * 0.14;
  return { r, y: d.headH * 0.46, x: d.headW * 0.235, z: faceZ(d, 0.46) - r * 0.42 };
}

/** Hang the moving lid from the edge of the resting one, so it closes from there and never reaches the brow. */
export function hangLid(lid: THREE.Object3D, y: number) {
  lid.position.y = y;
  (lid.userData.rest as THREE.Vector3).y = y;
}
/** The moving upper lid, from the resting lid's edge (`cut`) to the bottom of the eye, squarer than the eye so its edge stays fairly straight half shut. */
export const lidOutline = (r: number, cut: number, segments = 14) =>
  disc(1, 1, segments, cut).map(([x, y]) => (y < 0 ? [Math.sign(x) * Math.abs(x) ** 0.7 * r, (y > cut - 1e-6 ? y : -(Math.abs(y) ** 0.8)) * r] : [x * r, y * r]) as [number, number]);
/** The lower lid: the bottom of the eye with a straight top. `setFace` narrows it to the width of the eye at its height. */
export const cheekOutline = (r: number) => disc(r * 1.12, r * 1.12, 12, -0.1);

/** The mouth line: its middle runs `x` to either side, and the corners turn from there. */
export function mouthLayout(d: Dims) {
  const [x, y] = [d.headH * 0.06 * (d.measured?.mouth ?? 1), d.headH * (d.measured?.mouthY ?? 0.154)];
  return { x, y, side: mouthZ(d, x, y), front: mouthZ(d, 0, y) };
}
/** The face surface at a point. */
export function mouthZ(d: Dims, x: number, y: number) {
  const r = ringAt(headRings(d), y);
  return r.z + r.rz * (1 - Math.min(0.97, Math.abs(x) / r.rx) ** r.n) ** (1 / r.n);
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

type CoverOpts = LoftOpts & {
  joint?: THREE.Material;
  /** Loose cloth that hangs from the upper bone in one piece instead of bending with the elbow or knee. */
  hang?: boolean;
};

/**
 * Garment or skin on a limb, drawn as a profile. Split at the elbow/knee so it bends with the
 * pose, with a joint ball filling the outside of the bend.
 */
function limb(both: Bones, drawn: Profile, material: THREE.Material, d: Dims, o: CoverOpts = {}) {
  const total = both[1]![2];
  const bones: Bones = o.hang ? [[both[0]![0], 0, total]] : both;
  const profile = d.hero ? drawn : simplify(drawn, (p) => p, 0.1);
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
    add(bone, loft(ts.map((t) => ({ y: -(t * total - s0), rx: at(t), n: 2.3 })), { segments: d.hero ? 9 : 5, capTop: d.hero || i === 0, capBottom: d.hero || i === bones.length - 1, seed: i + 1, ...o, rows, jitter: d.hero ? o.jitter : 0 }), material);
  });
  const mid = bones[0]![2] / total;
  if (!o.hang && d.hero && t0 < mid && t1 > mid) {
    const r = at(mid) * 0.93;
    add(bones[1]![0], lump(r, r, r, { detail: d.hero ? 1 : 0 }), o.joint ?? material);
  }
}
export const armCover = (rig: Rig, d: Dims, side: 'Left' | 'Right', p: Profile, m: THREE.Material, o?: CoverOpts) => limb(armBones(rig, d, side), p, m, d, o);
export const legCover = (rig: Rig, d: Dims, side: 'Left' | 'Right', p: Profile, m: THREE.Material, o?: CoverOpts) => limb(legBones(rig, d, side), p, m, d, o);

/** Skin: limbs, hands, neck. Garments are layered on top by other builders. */
export function buildBody(def: CharacterDef, d: Dims, rig: Rig, grip: (side: 'Left' | 'Right') => boolean) {
  const skin = mat(def.skin);
  const R = d.armR;
  const L = d.legR;
  // The street rendition only models skin that shows: forearms below a tee, legs between shorts and socks.
  const shortSleeves = def.top.kind === 'tee' || def.top.kind === 'raglan';
  const legFrom = { shorts: 0.32 * def.bottom.length, 'baggy-shorts': 0.55, 'skinny-jeans': 1, 'cargo-pants': 1, trousers: 1 }[def.bottom.kind];
  for (const side of ['Left', 'Right'] as const) {
    if (d.hero) {
      armCover(rig, d, side, [[0, R * 1.15], [0.3, R], [0.5, R * 0.98], [0.62, R * 1.08], [1, R * 0.8]], skin);
      legCover(rig, d, side, [[0, L * 1.2], [0.45, L * 0.98], [0.52, L * 1.08], [0.66, L * 1.1], [1, L * 0.82]], skin);
    } else {
      if (shortSleeves) armCover(rig, d, side, [[0.3, R * 1.15], [1, R * 1.05]], skin);
      if (legFrom < 1) legCover(rig, d, side, [[legFrom, L * 1.05], [def.socks.kind === 'none' ? 0.95 : 0.66, L]], skin);
    }
    buildHand(rig[`${side}Hand`], d, skin, side === 'Left' ? -1 : 1, grip(side));
  }
  add(rig.Neck, cyl(R * 1.12, R * 1.4, d.neckLen + d.headH * 0.3, { anchor: 'bottom', segments: d.hero ? 8 : 5, open: !d.hero }), skin, [0, -R * 1.5, 0]);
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
  const seg = hero ? 16 : 10;
  const skull = headRings(d).filter((_, i) => hero || ![1, 3, 5].includes(i));

  add(
    head,
    loft(skull, {
      capBottom: hero,
      segments: seg,
      jitter: 0.025,
      // Jawline climbs from the chin back to the neck, as in the side views.
      shape: (p) => {
        const v = p.y / h;
        if (v < 0.36) p.y += h * 0.24 * THREE.MathUtils.clamp(0.32 - p.z / dd, 0, 1) * (1 - v / 0.36);
      },
      seed: def.id.charCodeAt(1),
      paint: ({ a, y }) => {
        const v = y / h;
        const back = Math.abs(a);
        if (def.hair.kind === 'twists') {
          // Skin fade under the cap with a sideburn in front of the ear.
          const fade = mix(hair, def.skin, 0.3);
          if (v > 0.78) return hair;
          if (back > 1.75 && v > 0.16) return v < 0.3 ? mix(hair, def.skin, 0.55) : fade;
          if (back > 1.3 && v > 0.36) return fade;
        } else if (covered) {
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

  // Ears: a blocky cup on a short stalk, sunken warmer bowl, angled so front and side both see in.
  const e = d.earScale;
  const [ex, ey] = [h * 0.105 * e, h * 0.13 * e];
  for (const sx of [1, -1]) {
    const ear = loft(
      [
        ...(hero ? [{ y: -h * 0.12, rx: ex * 0.5, rz: ey * 0.5, x: -sx * ex * 0.5 }] : []),
        { y: -h * 0.02, rx: ex * 0.95, rz: ey * 0.95, n: 3 },
        { y: h * 0.05, rx: ex, rz: ey, n: 3 },
        { y: h * 0.056, rx: ex * 0.7, rz: ey * 0.72, n: 2.6 },
        ...(hero ? [{ y: -h * 0.005, rx: ex * 0.4, rz: ey * 0.45 }] : []),
      ],
      {
        segments: hero ? 8 : 5,
        capBottom: !hero,
        // Lobe end is narrower than the top.
        shape: (p) => void (p.x *= 1 - (p.z / ey) * 0.16),
        paint: ({ row, v }) => (row === 3 || v === 1 ? mix(warm, '#2a100a', 0.16) : hero && row === 2 ? mix(def.skin, warm, 0.6) : def.skin),
      },
    );
    ear.rotateX(Math.PI / 2);
    add(head, ear, skin, [sx * (w * 0.47 + ex * 0.72), h * 0.35, -dd * 0.05], [0, sx * 0.62, sx * -0.06]);
  }

  // Eyes: skin socket, white cut flat by the lid, a big pupil tucked under it.
  const eye = eyeLayout(d);
  const cut = 1 - def.face.lids * 1.55;
  const r = eye.r;
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    const yaw = sx * 0.24;
    /** Placed from the middle of the eye, whichever joint carries it. */
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, roll = 0, joint: THREE.Object3D = head) => {
      geo.rotateZ(roll);
      geo.translate(x, y, z);
      geo.rotateY(yaw);
      const at = joint === head ? new THREE.Vector3() : (joint.userData.rest as THREE.Vector3);
      add(joint, geo, m, [sx * eye.x - at.x, eye.y - at.y, eye.z - at.z]);
    };
    if (hero) put(plate(disc(r * 1.16, r * 1.12, 12), r * 0.24, 0.9, r * 0.7), mat(dark), 0, -r * 0.04, 0);
    put(hero ? plate(disc(r, r * 0.98, 16, cut), r * 0.36, 0.94, r * 0.4) : decal(disc(r, r * 0.98, 10, cut), r * 0.42), mat('#f6f3ec', hero ? 'gloss' : 'matte'), 0, 0, 0);
    // Pupils sit slightly inwards, clipped by the same lid line.
    const pr = r * 0.66;
    const pupil = disc(pr, pr * 1.05, hero ? 14 : 8, THREE.MathUtils.clamp((cut * r * 0.98 + r * 0.06) / (pr * 1.05), -0.9, 1));
    put(hero ? plate(pupil, r * 0.05, 0.96) : decal(pupil, r * 0.12), mat('#12100f'), -sx * r * 0.08, -r * 0.06, r * 0.36, 0, rig[`${side}Eye`]);
    // A catchlight gives the gaze a direction.
    if (hero) put(plate(disc(r * 0.15, r * 0.15, 6), r * 0.02), mat('#ffffff'), -sx * r * 0.08 + r * 0.2, -r * 0.06 + Math.min(r * 0.24, cut * r * 0.5), r * 0.41, 0, rig[`${side}Eye`]);
    if (def.face.lids > 0.02) {
      const lid = disc(r * 1.12, r * 1.12, hero ? 14 : 8, 1, cut * 0.86);
      put(hero ? plate(lid, r * 0.5, 0.86, r * 0.7) : decal(lid, r * 0.52), mat(shade(def.skin, -0.025)), 0, 0, 0);
      if (hero) put(box(r * 2 * Math.sqrt(Math.max(0.1, 1 - cut * cut)) * 1.04, r * 0.09, r * 0.2), mat('#1c1210'), 0, cut * r * 0.97, r * 0.44);
    }
    // Moving lids: folded away until a blink, a squint or a smile brings them in (setFace).
    const shut = mat(shade(def.skin, -0.03));
    hangLid(rig[`${side}Lid`], eye.y + cut * r);
    const over = lidOutline(r * 1.08, cut, hero ? 14 : 6);
    if (hero) put(plate(over, r * 0.5, 0.97), mat('#1c1210'), 0, -r * 0.09, 0, 0, rig[`${side}Lid`]);
    put(hero ? plate(over, r * 0.55, 0.92) : decal(over, r * 0.56), shut, 0, 0, 0, 0, rig[`${side}Lid`]);
    if (hero) put(plate(cheekOutline(r), r * 0.48, 0.92), shut, 0, 0, 0, 0, rig[`${side}Cheek`]);
    const brow: [number, number][] = [[-r * 1.12, -r * 0.24], [r * 0.95, -r * 0.2], [r * 1.08, r * 0.05], [r * 0.86, r * 0.28], [-r * 1.06, r * 0.28]];
    put(plate(sx > 0 ? brow : brow.map(([x, y]) => [-x, y] as [number, number]).reverse(), r * 0.36, 0.86, r * 0.6), mat(def.face.brows), 0, r * (0.68 + 0.5 * Math.max(0, cut)), r * 0.3, sx * 0.07, rig[`${side}Brow`]);
  }

  // Nose: narrow bridge into a wide flat wedge, warmer at the tip, dark nostrils underneath.
  const nz = faceZ(d, 0.32);
  const nostril = mix(warm, '#2a100a', 0.55);
  add(
    head,
    loft(
      [
        { y: h * 0.25, rx: h * 0.045, rz: h * 0.05, z: nz + h * 0.02, n: 3 },
        { y: h * 0.285, rx: h * 0.09, rz: h * 0.1, z: nz + h * 0.03, n: 3 },
        ...(hero ? [{ y: h * 0.335, rx: h * 0.098, rz: h * 0.1, z: nz + h * 0.03, n: 3 }] : []),
        { y: h * 0.365, rx: h * 0.06, rz: h * 0.075, z: nz + h * 0.012, n: 3 },
        { y: h * 0.52, rx: h * 0.042, rz: h * 0.04, z: nz - h * 0.004, n: 3 },
      ],
      { segments: hero ? 8 : 4, capBottom: hero, capTop: hero, paint: ({ row, v }) => (v === 0 ? nostril : row === 0 ? mix(def.skin, warm, 0.7) : row < 3 ? mix(def.skin, warm, 0.8) : def.skin) },
    ),
    skin,
  );

  if (hero) buildLips(def, d, rig);
  else streetMouth(def, d, rig);
  if (def.face.goatee) {
    // Tuft on the point of the chin, jutting forward.
    add(head, loft([{ y: -h * 0.11, rx: h * 0.045, rz: h * 0.04, z: dd * 0.42 }, { y: -h * 0.06, rx: h * 0.08, rz: h * 0.06, z: dd * 0.39 }, { y: h * 0.0, rx: h * 0.1, rz: h * 0.075, z: dd * 0.35 }, { y: h * 0.06, rx: h * 0.06, rz: h * 0.04, z: dd * 0.36 }], { segments: hero ? 7 : 4, jitter: hero ? 0.2 : 0 }), mat(hair, 'cloth'));
  }
  if (def.face.beard) {
    const cz = dd * 0.2;
    add(head, loft([{ y: -h * 0.1, rx: w * 0.06, rz: dd * 0.05, z: cz + dd * 0.05 }, { y: -h * 0.03, rx: w * 0.16, rz: dd * 0.13, z: cz + dd * 0.02 }, { y: h * 0.06, rx: w * 0.24, rz: dd * 0.2, z: cz }, { y: h * 0.12, rx: w * 0.2, rz: dd * 0.24, z: cz - dd * 0.03 }], { segments: 8, jitter: 0.05 }), mat(hair, 'cloth'));
  }
}

/** The street version's mouth: one wide line. The corners turn on their own joints, and a talking or laughing mouth opens under it. */
function streetMouth(def: CharacterDef, d: Dims, rig: Rig) {
  const h = d.headH;
  const { y: my } = mouthLayout(d);
  const lipDark = mix(def.skin, '#1a0806', 0.78);
  const lip = (joint: THREE.Object3D, x0: number, y0: number, x1: number, y1: number) => {
    const s = (x: number, y: number) => new THREE.Vector3(x * h, y, mouthZ(d, x * h, y));
    const [a, b] = [s(x0, y0), s(x1, y1)];
    const c = a.clone().add(b).multiplyScalar(0.5);
    const long = a.distanceTo(b) * 1.06;
    if (joint !== rig.Head) c.sub(joint.userData.rest as THREE.Vector3);
    add(joint, decal(rect(long, h * 0.026, 0), h * 0.016), mat(lipDark), [c.x, c.y, c.z], [0, -Math.atan2(b.z - a.z, b.x - a.x), Math.atan2(b.y - a.y, b.x - a.x)]);
  };
  const corner = my + def.face.mouth * (def.face.mouth > 0 ? 0.075 : 0.034) * h;
  // How far each corner already turns up, so a smile gets past a deadpan rest (setFace).
  rig.MouthLeft.userData.curve = rig.MouthRight.userData.curve = Math.atan2(corner - my, 0.125 * h);
  lip(rig.Head, -0.06, my, 0.06, my);
  lip(rig.MouthLeft, 0.06, my, 0.185, corner);
  lip(rig.MouthRight, -0.185, corner, -0.06, my);
  // Hangs from the lip line and leans back with the chin.
  const inside = (geo: THREE.BufferGeometry, color: string, y: number, z: number) => {
    geo.translate(0, y, z);
    geo.rotateX(0.3);
    add(rig.Jaw, geo, mat(color), [0, 0, 0]);
  };
  const open = disc(h * 0.125, h * 0.125, 6, 0.02);
  inside(decal(open, h * 0.014), '#3a100e', 0, 0);
}

/** Hair styles. Hats sit on top; the scalp itself is painted on the skull. */
export function buildHair(def: CharacterDef, d: Dims, rig: Rig) {
  const { kind, color } = def.hair;
  if (kind === 'none' || kind === 'buzz') return;
  const head = rig.Head;
  const { headH: h, headW: w, headD: dd, hero } = d;
  /** Under a closed hat, whatever would stand up through it is tucked in. */
  const tucked = !['none', 'headband'].includes(def.hat.kind);
  const r = rng(def.id + 'hair');
  const m = mat(color, 'cloth');
  const tint = () => mat(shade(color, (r() - 0.35) * 0.045), 'cloth');

  /** One rope or lock hanging from (or standing on) a point, with uneven thickness. */
  const lock = (len: number, rad: number, pos: [number, number, number], rot: [number, number, number], up = false) => {
    const n = hero ? 5 : 1;
    const rings: Ring[] = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return { y: (up ? t : t - 1) * len, rx: rad * (0.82 + r() * 0.36) * (up ? 1 - t * 0.15 : 0.8 + t * 0.2) };
    });
    add(head, loft(rings, { segments: hero ? 6 : 4, capTop: hero || up, capBottom: hero || !up }), tint(), pos, rot);
  };

  if (kind === 'twists') {
    // Chunky twists spilling through the cap opening, small ones along the cap edge at the sides.
    const rope = (from: [number, number, number], to: [number, number, number], n: number, size: number, sag = 0) => {
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : i / (n - 1);
        const at = from.map((v, k) => v + (to[k]! - v) * t) as [number, number, number];
        at[1] += Math.sin(t * Math.PI) * sag;
        const s = size * (1 - t * 0.2);
        add(head, lump(s, s * 0.8, s, { detail: hero && size > h * 0.035 ? 1 : 0, jitter: 0.25, seed: i }), tint(), at, [i * 0.8, i, i % 2 ? 0.5 : -0.5]);
      }
    };
    const fz = dd * 0.53;
    const n = hero ? 4 : 2;
    if (!tucked || def.hat.kind === 'snapback-back') {
      rope([-w * 0.12, h * 1.0, fz * 0.9], [-w * 0.19, h * 0.83, fz * 1.04], n, h * 0.058);
      rope([-w * 0.02, h * 1.0, fz * 0.92], [w * 0.0, h * 0.86, fz * 1.05], n, h * 0.046);
      rope([w * 0.07, h * 0.99, fz * 0.9], [w * 0.28, h * 0.81, fz * 1.0], hero ? 6 : 2, h * 0.046, h * 0.03);
    }
    if (hero)
      for (const sx of [1, -1])
        for (let k = 0; k < 4; k++) {
          const a = 1.5 + k * 0.42;
          const [x, z] = [Math.sin(a) * w * 0.52 * sx, Math.cos(a) * dd * 0.53];
          const y = 0.73 - k * 0.045;
          rope([x, h * y, z], [x, h * (y - 0.09 - (k % 2) * 0.03), z], 3, h * 0.028);
        }
  } else if (kind === 'long-straight') {
    // Sheets of straight hair: long down the back, shorter panels framing the face.
    const drop = h * 0.72 + d.torsoLen * (hero ? 0.72 : 0.6);
    const n = hero ? 17 : 6;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.36 + (1.28 * i) / (n - 1));
      const side = Math.abs(Math.cos(a)) < 0.75;
      const len = drop * (0.92 + r() * 0.12);
      const width = ((w * 0.56 * Math.PI * 1.28) / n) * 0.68;
      const sheet: Ring[] = [{ y: -len, rx: width * 0.45, rz: h * 0.012 }, { y: -len * 0.85, rx: width, rz: h * 0.03, n: 3 }, { y: -len * 0.35, rx: width * 1.05, rz: h * 0.035, n: 3 }, { y: 0, rx: width * 0.9, rz: h * 0.03, n: 3 }];
      const g = loft(hero ? sheet : [sheet[0]!, sheet[1]!, sheet[3]!], { segments: hero ? 6 : 4, capTop: hero });
      add(head, g, tint(), [Math.sin(a) * w * 0.56, h * 0.82, Math.cos(a) * dd * 0.56], [0, a, 0]);
      if (hero && side) add(head, loft([{ y: -len * 0.98, rx: width * 0.2, rz: h * 0.01 }, { y: 0, rx: width * 0.35, rz: h * 0.02 }], { segments: 4 }), tint(), [Math.sin(a) * w * 0.6, h * 0.82, Math.cos(a) * dd * 0.6], [0, a, 0]);
    }
  } else if (kind === 'dreads-up') {
    // A tied burst on top, long dreads round the sides and back.
    const top = tucked ? 0 : hero ? 24 : 8;
    for (let i = 0; i < top; i++) {
      const a = (i / top) * Math.PI * 2 * 2.6;
      const tilt = 0.25 + (i / top) * 1.15;
      lock(h * (0.48 + r() * 0.16), h * 0.066, [Math.sin(a) * w * 0.1, h * 0.98, Math.cos(a) * dd * 0.08 - dd * 0.05], [Math.cos(a) * tilt, 0, -Math.sin(a) * tilt], true);
    }
    if (!tucked) add(head, loft([{ y: h * 0.93, rx: w * 0.3 }, { y: h * 1.02, rx: w * 0.24 }, { y: h * 1.08, rx: w * 0.22 }], { segments: 9 }), mat(mix(color, '#7a3b22', 0.5), 'cloth'), [0, 0, -dd * 0.05]);
    const side = hero ? 16 : 7;
    for (let i = 0; i < side; i++) {
      const a = Math.PI * (0.3 + (1.4 * i) / (side - 1));
      const front = Math.cos(a) > 0.1;
      lock(h * (front ? 1.05 : 1.2) * (0.88 + r() * 0.2), h * 0.058, [Math.sin(a) * w * 0.545, h * 0.72, Math.cos(a) * dd * 0.55], [-Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06]);
    }
  } else if (kind === 'tied-back') {
    // Pulled into a knot under the hat, two blunt tails falling to the shoulders. Sideburns in front of the ears.
    const z = -dd * 0.56;
    add(head, loft([{ y: h * 0.1, rx: h * 0.17, rz: h * 0.1, n: 3 }, { y: h * 0.2, rx: h * 0.2, rz: h * 0.13, n: 3 }, { y: h * 0.32, rx: h * 0.14, rz: h * 0.1, n: 3 }], { segments: hero ? 8 : 5, jitter: 0.06 }), m, [0, 0, z]);
    for (const sx of [1, -1]) {
      add(head, loft([{ y: -h * 0.42, rx: h * 0.125, rz: h * 0.05, n: 3.4 }, { y: -h * 0.12, rx: h * 0.1, rz: h * 0.07, n: 3.2 }, { y: 0, rx: h * 0.06, rz: h * 0.06, n: 3 }].filter((_, i) => hero || i !== 1), { segments: hero ? 7 : 4, jitter: 0.08 }), m, [sx * h * 0.1, h * 0.2, z - h * 0.03], [0.12, 0, sx * 0.4]);
      if (hero) add(head, plate([[-h * 0.05, -h * 0.17], [h * 0.03, -h * 0.13], [h * 0.05, h * 0.16], [-h * 0.05, h * 0.16]], h * 0.02, 0.9, h * 0.03), m, [sx * w * 0.485, h * 0.44, dd * 0.2], [0, sx * 1.25, 0]);
    }
  } else if (kind === 'afro' && tucked) {
    // What a hat leaves showing: a round puff behind the ears.
    add(head, lump(w * 0.6, h * 0.27, dd * 0.42, { detail: hero ? 3 : 1, jitter: 0.12, seed: 4 }), m, [0, h * 0.5, -dd * 0.27]);
  } else if (kind === 'afro') {
    // One big hand-cut ball, set back so the hairline and face stay clear.
    const [rx, ry, rz] = [w * 0.78, h * 0.56, dd * 0.8];
    const at = [0, h * 0.86, -dd * 0.1] as const;
    add(head, lump(rx, ry, rz, {
      detail: hero ? 3 : 1,
      jitter: hero ? 0.13 : 0.08,
      seed: 4,
      shape: (v) => {
        // Tapers in towards the nape and ears.
        if (v.y < 0) v.x *= 1 + (v.y / ry) * 0.22;
        const low = THREE.MathUtils.smoothstep(-v.y, -h * 0.06, h * 0.06);
        const front = dd * 0.2;
        if (v.z > front) v.z += (front - v.z) * low;
      },
    }), m, [...at]);
  } else if (kind === 'braids') {
    const back = hero ? 9 : 4;
    const len = h * 0.75 + d.torsoLen * 0.95;
    for (let i = 0; i < back; i++) {
      const a = Math.PI * (0.66 + (0.68 * i) / (back - 1));
      const width = w * 0.11 * (9 / back);
      add(head, loft([{ y: -len * (0.92 + r() * 0.1), rx: width * 0.4, rz: h * 0.012 }, { y: -len * 0.5, rx: width, rz: h * 0.035, n: 3 }, { y: 0, rx: width, rz: h * 0.03, n: 3 }], { segments: hero ? 6 : 4, capTop: hero }), tint(), [Math.sin(a) * w * 0.54, h * 0.75, Math.cos(a) * dd * 0.54], [0, a, 0]);
    }
    // Plaits: alternating lobes crossing over each other, tied near the end.
    const n = hero ? 15 : 5;
    const step = (h * 0.62 + d.torsoLen * 0.62) / n;
    for (const sx of [1, -1]) {
      const [x, y, z] = [sx * w * 0.53, h * 0.46, dd * 0.16];
      for (let i = 0; i < n; i++) {
        const k = i % 2 ? 1 : -1;
        const s = 1 - (i / n) * 0.35;
        add(head, lump(h * (hero ? 0.05 : 0.08) * s, step * (hero ? 0.85 : 0.75), h * (hero ? 0.045 : 0.07) * s, { detail: 0 }), noise(i, 1) > 0.5 ? m : tint(), [x + k * h * 0.02 * s, y - i * step, z], [0, 0, k * 0.6]);
      }
      add(head, cyl(h * 0.045, h * 0.045, h * 0.05, { segments: hero ? 7 : 4, open: !hero }), mat('#d23a2e'), [x, y - n * step, z]);
      add(head, loft([{ y: -h * 0.16, rx: h * 0.012 }, { y: -h * 0.06, rx: h * 0.05 }, { y: 0, rx: h * 0.03 }], { segments: hero ? 5 : 3 }), m, [x, y - n * step, z]);
    }
  }
}

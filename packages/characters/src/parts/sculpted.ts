import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Weigh } from '../consolidate';
import type { BoneName, Dims, Rig } from '../rig';
import { add, box, disc, loft, lump, mat, mix, noise, patches, plate, ringAt, rng, shade, torus, type LoftOpts, type Ring } from '../geometry';
import { eyeLayout, faceZ, headRings, cheekOutline, hangLid, lidOutline } from './body';
import { buildLips } from './lips';
import { chestLocal, onTorso, stick, strap } from './wear';
import { dress, hair, hat, trinkets } from './sculpted-wear';
import { laced, trousers, tuck } from './sculpted-legs';

/**
 * The sculpted form (docs/characters/SCULPTED.md): proportions and shapes measured off the turnaround sheet, for one
 * character first. Differences from the classic parts: the head is a forward-set wedge on a thin leaning neck, sleeves
 * grow out of the shoulders as one bending skin, and shoes are modelled heel to toe.
 *
 * Shapes are written in character space (feet at y = 0) as shares of standing height, `H`.
 */
export function sculptedDims(def: CharacterDef): Dims {
  const b = def.body;
  const drawn = def.measured;
  const grown = Math.sqrt(b.shoes);
  const m = {
    ...drawn,
    // Eyes never touch over the nose, however narrow the face.
    eye: Math.min(drawn.eye * b.eyes, ((drawn.headWidth * b.headWidth) / drawn.head) * drawn.eyeX * 0.95),
    brow: drawn.brow * b.brows,
    nose: drawn.nose * b.nose,
    jaw: drawn.jaw * b.jaw,
    footLength: drawn.footLength * b.shoes,
    footWidth: drawn.footWidth * grown,
    footHeight: drawn.footHeight * grown,
    // Bigger shoes stand further apart.
    stance: drawn.stance + Math.max(0, (drawn.footWidth * (grown - 1)) / 2),
  };
  const H = b.height;
  const hipY = H * m.hip * b.legs;
  const torsoLen = H * (m.shoulder - m.hip);
  const shoulderY = hipY + torsoLen;
  const neckLen = H * (m.chin - m.shoulder) * b.neck;
  const headH = H * m.head * b.headScale;
  const armR = H * m.arm * b.build;
  const armLen = torsoLen + H * (m.hip - m.wrist) - armR * 1.3;
  const kneeY = H * m.knee * b.legs;
  return {
    H,
    ankleY: H * m.ankle,
    kneeY,
    hipY,
    shoulderY,
    headBase: shoulderY + neckLen,
    neckLen,
    headH,
    headW: H * m.headWidth * b.headScale * b.headWidth,
    headD: headH * 0.96,
    shoulderX: H * m.shoulderX * b.shoulders,
    hipX: H * m.hipX,
    upperArm: armLen * 0.514,
    foreArm: armLen * 0.486,
    hand: H * m.hand,
    thigh: hipY - kneeY,
    shin: kneeY - H * m.ankle,
    armR,
    legR: H * m.leg * b.build,
    torsoW: H * m.shoulderX * 2.21 * b.shoulders,
    torsoD: H * 0.115,
    torsoLen,
    footL: H * m.footLength,
    footW: H * m.footWidth,
    earScale: b.earScale * m.ear,
    headZ: H * m.headForward,
    kneeZ: -H * m.ankleBack * 0.394,
    ankleZ: -H * m.ankleBack,
    sculpted: true,
    measured: m,
    hero: true,
    torso: [],
  };
}

/** Skull from chin to crown, in head heights: [y, half width, front, back]. The jaw line climbs steeply to the nape. */
const HEAD: [y: number, half: number, front: number, back: number, n: number][] = [
  [0.0, 0.12, 0.46, 0.24, 2.8],
  [0.06, 0.24, 0.495, 0.08, 2.8],
  [0.14, 0.345, 0.51, -0.08, 2.8],
  [0.24, 0.415, 0.51, -0.25, 2.8],
  [0.36, 0.458, 0.505, -0.38, 2.9],
  [0.5, 0.468, 0.505, -0.44, 2.9],
  [0.7, 0.468, 0.5, -0.45, 2.8],
  [0.86, 0.43, 0.46, -0.42, 2.6],
  [0.97, 0.26, 0.28, -0.26, 2.3],
];
/** Softer than the measured box (2026-12-26): the face turns into the cheeks in a curve, not at a corner. */
const ROUND = (n: number) => 2 + (n - 2) * 0.6;
const foreheadSlope = (d: Dims, y: number) => d.measured!.forehead * THREE.MathUtils.smoothstep(y, 0.5, 0.9);
export const sculptedHead = (d: Dims): Ring[] => {
  const h = d.headH;
  const wide = d.headW / (h * 0.93);
  // The jaw widens or narrows the lower third only.
  const jaw = (y: number) => 1 + (d.measured!.jaw - 1) * Math.max(0, 1 - y / 0.36);
  const slope = (y: number) => foreheadSlope(d, y);
  return HEAD.map(([y, half, f, back, n]) => [y, half, f - slope(y), back * d.measured!.headBack, n] as const).map(([y, half, f, b, n]) => ({ y: y * h, rx: Math.min(half * jaw(y), 0.468) * h * wide, rz: ((f - b) / 2) * h, z: ((f + b) / 2) * h - d.headZ, n: ROUND(n) }));
};
export function sculptedEye(d: Dims) {
  const h = d.headH;
  const { eye, eyeX, eyeY } = d.measured!;
  return { r: h * eye, y: h * eyeY, x: d.headW * eyeX, z: faceZ(d, eyeY) - h * eye * 0.665 };
}

export type Point = [x: number, y: number, z: number];

/** Skin a grid of points (rows of equal length) with flat facets; `paint` colours each quad. */
export function hide(rows: Point[][], paint?: (row: number, col: number) => string, flip = false): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (let r = 0; r < rows.length - 1; r++)
    for (let k = 0; k < rows[r]!.length - 1; k++) {
      const [a, b, e, f] = [rows[r]![k]!, rows[r]![k + 1]!, rows[r + 1]![k + 1]!, rows[r + 1]![k]!];
      for (const t of (r + k) % 2 ? [[a, b, e], [a, e, f]] : [[a, b, f], [b, e, f]]) for (const p of flip ? t.reverse() : t) pos.push(...p);
      if (paint) c.set(paint(r, k));
      for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export const SIDES = [['Left', 1], ['Right', -1]] as const;
export const step = THREE.MathUtils.smoothstep;

export function buildSculpted(def: CharacterDef, d: Dims, rig: Rig, grips: (side: 'Left' | 'Right') => boolean) {
  const origin = (bone: BoneName) => {
    const p = new THREE.Vector3();
    for (let o: THREE.Object3D | null = rig[bone]; o?.userData.rest; o = o.parent) p.add(o.userData.rest as THREE.Vector3);
    return p;
  };
  /** Add geometry drawn in character space to a joint, optionally sharing it with its neighbours so it bends. */
  const put = (bone: BoneName, geo: THREE.BufferGeometry, m: THREE.Material, weights?: Weigh) => {
    const o = origin(bone);
    const mesh = add(rig[bone], geo, m, [-o.x, -o.y, -o.z]);
    if (weights) mesh.userData.weights = weights;
    return mesh;
  };
  if (def.top.kind === 'hoodie') {
    torso(def, d, rig, put);
    arms(def, d, put);
  } else dress(def, d, rig, put);
  hands(def, d, rig, grips);
  legs(def, d, put);
  for (const [side, sx] of SIDES) shoe(def, d, side, sx, put);
  neckAndHead(def, d, rig, put);
  if (def.hat.kind === 'snapback-back' || def.hair.kind === 'twists') capAndHair(def, d, rig);
  if (def.hat.kind !== 'snapback-back') hat(def, d, rig);
  if (def.hair.kind !== 'twists') hair(def, d, rig);
  const heavy = (a: CharacterDef['accessories'][number]) => a.kind === 'chain' && !a.color2 && a.size > 0.7;
  for (const a of def.accessories) if (heavy(a)) chain(d, rig, a.color, a.size, def.role === 'player');
  trinkets({ ...def, accessories: def.accessories.filter((a) => !heavy(a)) }, d, rig);
}
export type Put = (bone: BoneName, geo: THREE.BufferGeometry, m: THREE.Material, weights?: Weigh) => THREE.Mesh;

// ---------------------------------------------------------------- hoodie

function torso(def: CharacterDef, d: Dims, rig: Rig, put: Put) {
  const { H, hipY, shoulderY } = d;
  const t = def.top;
  const k = d.torsoW / (H * 0.17);
  // Heights run from the hem (0) to the shoulder line (1), so longer torsos and legs carry the garment along.
  const y = (v: number) => hipY + H * 0.023 + (shoulderY - hipY - H * 0.023) * v;
  const ring = (v: number, rx: number, rz: number, z = 0, n = 2.7): Ring => ({ y: y(v), rx: H * rx * k, rz: H * rz, z: H * z, n });
  // A tent: tiny shoulders, hem as deep as it is wide, folding over a tucked-in band.
  d.torso = [ring(0, 0.097, 0.094, -0.004), ring(0.07, 0.0985, 0.095, -0.003), ring(0.34, 0.089, 0.079, 0.002), ring(0.7, 0.078, 0.053, 0), ring(0.9, 0.066, 0.043, 0, 2.5), ring(1.0, 0.05, 0.036, 0, 2.3), ring(1.06, 0.032, 0.03, 0.004, 2.1)];
  const cloth = mat(t.color, 'cloth');
  // Folds: broad planes that break differently on every column, pulled in under the arms.
  const fold: LoftOpts['shape'] = (p, a, row, col) => {
    if (row === 0) p.y += (noise(col % 12, 3) - 0.5) * H * 0.012 - Math.max(0, Math.cos(a)) * H * 0.006;
    if (row === 1) p.y += (noise(col % 12, 9) - 0.3) * H * 0.026;
    if (row >= 4) p.y -= Math.max(0, Math.cos(a)) ** 2 * H * [0.004, 0.026, 0.05][row - 4]!;
    if (row === 2) p.y += (noise(col % 12, 5) - 0.5) * H * 0.05;
  };
  const shape: LoftOpts = { segments: 12, jitter: 0.06, seed: 6, shape: fold, capTop: false };
  put('Spine2', loft(d.torso, { ...shape, paint: ({ row, col }) => shade(t.color, (noise(row, col, 4) - 0.5) * 0.0066) }), cloth, yoke(d));
  const hem = d.torso[0]!;
  const band = (dy0: number, dy1: number, s: number): Ring[] => [{ ...hem, y: hem.y + H * dy0, rx: hem.rx * s * 0.98, rz: hem.rz! * s * 0.98 }, { ...hem, y: hem.y + H * dy1, rx: hem.rx * s, rz: hem.rz! * s }];
  put('Spine2', loft(band(-0.041, -0.02, 0.8), { segments: 12, capTop: false }), mat('#cfc8b4', 'cloth'));
  put('Spine2', loft([{ ...band(-0.036, 0, 0.88)[0]! }, ...band(-0.03, 0.012, 0.9)], { segments: 12, capTop: false, jitter: 0.03, shape: (p, a) => void (Math.cos(a) > 0.4 && p.y < hem.y - H * 0.02 && (p.y += H * 0.004)) }), mat(shade(t.color, -0.015), 'cloth'));

  // Tee at the throat, then the hood: a V-necked fold that wings out over the shoulders and slumps behind.
  const top = shoulderY;
  put('Spine2', loft([{ y: top - H * 0.03, rx: H * 0.04, rz: H * 0.037, z: H * 0.006 }, { y: top + H * 0.004, rx: H * 0.03, rz: H * 0.03, z: H * 0.006 }, { y: top - H * 0.004, rx: H * 0.019, rz: H * 0.019, z: H * 0.006 }], { segments: 9, capTop: false, capBottom: false, shape: (p, a) => void (p.y -= Math.max(0, Math.cos(a)) ** 4 * H * 0.016) }), mat('#e4e2df', 'cloth'));
  const rim = (dy: number, rx: number, rz: number, z = 0): Ring => ({ y: top + H * dy, rx: H * rx * k, rz: H * rz, z: H * z, n: 2.4 });
  put(
    'Spine2',
    loft([rim(-0.022, 0.066, 0.042, -0.002), rim(-0.002, 0.075, 0.049, -0.006), rim(0.012, 0.067, 0.046, -0.01), rim(0.013, 0.046, 0.033, -0.004), rim(-0.014, 0.036, 0.029, 0.002)], {
      segments: 12,
      capTop: false,
      capBottom: false,
      jitter: 0.03,
      seed: 5,
      shape: (p, a, row) => {
        const front = Math.max(0, Math.cos(a));
        const back = Math.max(0, -Math.cos(a));
        p.y -= front ** 3 * H * [0.018, 0.03, 0.043, 0.045, 0.034][row]!;
        if (row < 3) p.z -= back ** 1.4 * H * [0.016, 0.03, 0.018][row]!;
        if (row === 0) p.y -= back ** 2 * H * 0.018;
        if (row === 1) p.y -= back ** 2 * H * 0.006;
      },
      paint: ({ row, col }) => shade(t.color, (row === 3 ? -0.05 : row === 2 ? 0.02 : 0) + (noise(row, col, 8) - 0.5) * 0.006),
    }),
    cloth,
  );
  for (const sx of [1, -1]) {
    const cord = mat(shade(t.color, -0.09), 'cloth');
    const [x, y1] = [sx * H * 0.0125, top - H * 0.03];
    strap(d, rig, cord, [x, y1 - H * 0.05], [x * 0.9, y1], H * 0.0035, { steps: 4, lift: 0.002 });
    stick(d, rig, lump(H * 0.0045, H * 0.006, H * 0.0045, { detail: 0 }), cord, x, y1 - H * 0.053, { lift: 0.003 });
  }
}

/** The cloth over each shoulder goes along when it lifts. */
export const yoke = (d: Dims): Weigh => (p) => {
  const k = step(Math.abs(p.x), d.shoulderX * 0.35, d.shoulderX * 0.95) * step(p.y, d.shoulderY - d.H * 0.085, d.shoulderY - d.H * 0.01) * 0.55;
  return [['Spine2', 1 - k], [p.x > 0 ? 'LeftShoulder' : 'RightShoulder', k]];
};

/** Give a straight sleeve or arm an elbow: pinched at the joint, bunched above and below it, and pushed out behind. */
export function elbowed(rings: Ring[], y: number, H: number): Ring[] {
  const first = rings[0]!;
  const last = rings[rings.length - 1]!;
  if (first.y > y - H * 0.03 || last.y < y + H * 0.03) return rings;
  const joint = ([[-0.03, 1.05, -0.003], [0, 0.93, -0.0085], [0.03, 1.06, -0.003]] as const).map(([dy, k, z]) => {
    const r = ringAt(rings, y + H * dy);
    return { ...r, rx: r.rx * k, rz: r.rz * k, z: r.z + H * z };
  });
  return [...rings.filter((r) => r.y < y - H * 0.04), ...joint, ...rings.filter((r) => r.y > y + H * 0.04)];
}

/** One skin from collar to cuff: the shoulder belongs partly to the chest and the elbow is shared, so nothing splits. */
function arms(def: CharacterDef, d: Dims, put: Put) {
  const { H } = d;
  const t = def.top;
  const k = d.armR / (H * 0.0135);
  const c2 = t.color2 ?? t.color;
  const y0 = d.shoulderY - d.armR * 1.3;
  const len = d.upperArm + d.foreArm;
  // [share of the way to the wrist, half width, half depth, sideways]
  const line: [number, number, number, number][] = [
    [-0.06, 0.012, 0.02, -0.03], [-0.005, 0.021, 0.031, -0.014], [0.1, 0.0255, 0.036, -0.005], [0.33, 0.0285, 0.037, 0], [0.5, 0.0305, 0.039, 0], [0.615, 0.034, 0.042, 0.001],
    [0.75, 0.0365, 0.045, 0.001], [0.865, 0.0385, 0.046, 0.001], [0.925, 0.0335, 0.039, 0], [0.945, 0.0235, 0.027, 0], [1.02, 0.0215, 0.0245, 0],
  ];
  const elbowY = y0 - d.upperArm;
  for (const [side, sx] of SIDES) {
    const weigh: Weigh = (p) => {
      const fore = 1 - step(p.y, elbowY - H * 0.035, elbowY + H * 0.035);
      const chest = step(p.y, y0 - H * 0.035, y0 + H * 0.02) * 0.4;
      return [[`${side}Arm`, 1 - fore - chest], [`${side}ForeArm`, fore], [`${side}Shoulder`, chest]];
    };
    const rings = line.map(([v, rx, rz, x]): Ring => ({ y: y0 - v * len, rx: H * rx * (0.5 + k * 0.5), rz: H * rz * (0.5 + k * 0.5), x: sx * (d.shoulderX + H * x), n: 2.5 })).reverse();
    const cloth = elbowed(rings.slice(5), elbowY, H);
    const print = rings.slice(0, 6);
    put(`${side}Arm`, loft(cloth, { segments: 9, jitter: 0.09, seed: 4 + sx, capBottom: false, paint: ({ row, col }) => shade(t.color, (noise(row, col, 6 + sx) - 0.5) * 0.0066) }), mat(t.color, 'cloth'), weigh);
    // Fills the shoulder when the arm goes up and the sleeve turns inside the chest.
    put(`${side}Arm`, lump(H * 0.024, H * 0.026, H * 0.03, { detail: 1 }).translate(sx * (d.shoulderX - H * 0.008), y0 - H * 0.006, 0), mat(t.color, 'cloth'));
    put(`${side}ForeArm`, loft(print, { segments: 12, capTop: false }), mat(c2, 'cloth'), weigh);
    // Skin inside the cuff.
    put(`${side}ForeArm`, loft([{ y: y0 - len * 1.08, rx: H * 0.0125 * k, rz: H * 0.014 * k, x: sx * d.shoulderX }, { y: y0 - len * 0.9, rx: H * 0.014 * k, x: sx * d.shoulderX }], { segments: 7 }), mat(def.skin));
    if (!t.color3) continue;
    const surface = (a: number, y: number) => {
      const r = ringAt(print, y);
      const s = (Math.abs(Math.sin(a)) ** r.n + Math.abs(Math.cos(a)) ** r.n) ** (-1 / r.n) * 1.012;
      return new THREE.Vector3(r.x + Math.sin(a) * s * r.rx + Math.sin(a) * H * 0.0007, y, r.z + Math.cos(a) * s * r.rz + Math.cos(a) * H * 0.0007);
    };
    const rand = rng(def.id + side);
    const cells: Parameters<typeof patches>[1] = [];
    for (const [row, v] of [0.655, 0.72, 0.785, 0.85, 0.905].entries())
      for (let i = 0; i < 6; i++) cells.push({ a: ((i + (row % 2) * 0.5 + (rand() - 0.5) * 0.4) / 6) * Math.PI * 2, y: y0 - v * len, ra: 0.46 + rand() * 0.22, ry: len * (0.046 + rand() * 0.014), roll: (rand() - 0.5) * 2.6 });
    for (let i = 0; i < 5; i++) cells.push({ a: ((i + rand() * 0.4) / 5) * Math.PI * 2, y: y0 - 0.983 * len, ra: 0.42, ry: len * 0.026, roll: (rand() - 0.5) * 1.2 });
    put(`${side}ForeArm`, patches(surface, cells, sx > 0 ? 4 : 8), mat(t.color3, 'cloth'), weigh);
  }
}

/** Long tapering fingers, each bent at two knuckles; a fist is the same hand curled further. */
function hands(def: CharacterDef, d: Dims, rig: Rig, grips: (side: 'Left' | 'Right') => boolean) {
  const skin = mat(def.skin);
  const tip = mat(mix(def.skin, '#c8432c', 0.14));
  const L = d.hand;
  const t = L * 0.1 + d.H * 0.008;
  const w = L * 0.22 + d.H * 0.021;
  for (const [side, sx] of SIDES) {
    const grip = grips(side);
    // Hanging, the back of the hand turns forward; round a stick it has to face the way the grip does.
    const place = (g: THREE.BufferGeometry, m: THREE.Material, at: Point = [0, 0, 0]) => {
      g.translate(...at);
      if (!grip) g.rotateY(-sx * d.measured!.handTurn);
      add(rig[`${side}Hand`], g, m);
    };
    const inward = -sx;
    place(loft([{ y: -L * 0.42, rx: t * 0.44, rz: w * 0.5, n: 3.2 }, { y: -L * 0.2, rx: t * 0.56, rz: w * 0.46, n: 3 }, { y: L * 0.03, rx: d.armR * 0.86, rz: d.armR * 0.98, n: 2.4 }], { segments: 8 }), skin);
    /** Bones of one finger, bending in the plane that `yaw` turns towards the palm. */
    const finger = (from: Point, lens: number[], bends: number[], thick: number, yaw = 0) => {
      const at = new THREE.Vector3(...from);
      let bend = 0;
      lens.forEach((len, i) => {
        bend += bends[i]!;
        const r = thick * (1 - i * 0.12);
        const g = box(r * 2 * 0.86, len * 1.12, r * 2 * 0.86, { anchor: 'top', taperX: 1.16, taperZ: 1.16 });
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, inward * bend, 'YXZ'));
        g.applyQuaternion(q);
        place(g, i === lens.length - 1 ? tip : skin, [at.x, at.y, at.z]);
        at.add(new THREE.Vector3(0, -len, 0).applyQuaternion(q));
      });
    };
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * w * 0.255;
      const len = L * [0.5, 0.58, 0.6, 0.54][i]!;
      const curl = grip ? [0.5, 1.45, 1.2] : def.stance === 'straps' ? [0.4, 0.75, 0.6] : [0.1 + i * 0.03, 0.24 - i * 0.03, 0.26].map((a) => a * d.measured!.curl);
      finger([0, -L * 0.4, z], grip ? [len * 0.4, len * 0.34, len * 0.26] : [len * 0.42, len * 0.33, len * 0.25], curl, w * 0.132, (1.5 - i) * 0.03);
    }
    finger([inward * t * 0.1, -L * 0.1, w * 0.36], [L * 0.2, L * 0.2, L * 0.13], grip ? [0.5, 0.7, 0.5] : [0.3, 0.05, 0.12], w * 0.15, grip ? 0.6 : 1.15 * inward);
  }
}

// ---------------------------------------------------------------- legs and shoes

function legs(def: CharacterDef, d: Dims, put: Put) {
  if (def.bottom.kind !== 'shorts' || def.socks.kind !== 'tube') return trousers(def, d, put);
  const { H, hipY, kneeY, ankleY, hipX } = d;
  const k = d.legR / (H * 0.0165);
  const b = def.bottom;
  const s = def.socks;
  const dark = mat(b.color, 'cloth');
  /** Leg axis: straight down, drifting back to the ankle. */
  const z = (y: number) => d.ankleZ * THREE.MathUtils.clamp((hipY - y) / (hipY - ankleY), 0, 1) ** 0.9;
  const hemY = hipY - H * 0.088 * (b.length / 0.72);
  put('Hips', loft([{ y: hipY - H * 0.012, rx: H * 0.08, rz: H * 0.04, n: 3 }, { y: hipY + H * 0.05, rx: H * 0.078, rz: H * 0.046, n: 2.8 }, ...tuck(d)], { segments: 10 }), dark);
  for (const [side, sx] of SIDES) {
    const x = sx * hipX;
    const bend: Weigh = (p) => {
      const low = 1 - step(p.y, kneeY - H * 0.025, kneeY + H * 0.025);
      return [[`${side}UpLeg`, 1 - low], [`${side}Leg`, low]];
    };
    const hang: Weigh = (p) => {
      const top = step(p.y, hipY - H * 0.03, hipY + H * 0.02);
      return [['Hips', top], [`${side}UpLeg`, 1 - top]];
    };
    // Wide straight shorts: each leg a cut box, nearly touching in the middle.
    const short = (y: number, rx: number, rz: number, dx = 0): Ring => ({ y, rx: H * rx, rz: H * rz, x: x - sx * H * dx, z: z(y), n: 3.6 });
    put(`${side}UpLeg`, loft([short(hemY, 0.0395, 0.0385, 0.007), short(hipY - H * 0.03, 0.0395, 0.039, 0.0085), short(hipY + H * 0.03, 0.0385, 0.041, 0.01)], { segments: 8, jitter: 0.02 }), dark, hang);
    const skin = (y: number, r: number): Ring => ({ y, rx: H * r * k, rz: H * r * 1.12 * k, x, z: z(y), n: 2.4 });
    put(`${side}UpLeg`, loft([skin(kneeY - H * 0.03, 0.0162), skin(kneeY - H * 0.006, 0.0165), skin(kneeY + H * 0.018, 0.0172), skin(hemY + H * 0.03, 0.0168)], { segments: 7, jitter: 0.04 }), mat(def.skin), bend);
    if (s.kind === 'none') {
      put(`${side}Leg`, loft([skin(ankleY, 0.0135), skin(kneeY - H * 0.06, 0.0175), skin(kneeY - H * 0.028, 0.0162)], { segments: 7 }), mat(def.skin));
      continue;
    }
    const sockTop = kneeY - H * 0.006;
    const sock = (y: number, r: number): Ring => ({ ...skin(y, r), n: 2.6 });
    // Ribbed tube socks: straight-sided, a touch wider at the shoe.
    const tube = [sock(ankleY - H * 0.004, 0.0205), sock(ankleY + H * 0.05, 0.0186), sock(ankleY + H * 0.11, 0.0181), sock(sockTop, 0.0183)];
    put(`${side}Leg`, loft(tube, { segments: 8, rows: 7, jitter: 0.02 }), mat(s.color, 'cloth'));
    const lines = s.color2 ? [[0.008, 0.007], [0.019, 0.004], [0.027, 0.0045], [0.036, 0.0085]] as const : [];
    for (const [dy, h] of lines) {
      const y = sockTop - H * dy;
      const [a, c] = [ringAt(tube, y - H * h), ringAt(tube, y)];
      put(`${side}Leg`, loft([a, c].map((r) => ({ ...r, rx: r.rx * 1.035, rz: r.rz * 1.035 })), { segments: 8 }), mat(s.color2!, 'cloth'));
    }
  }
}

/** Heel-to-toe stations: [along, half width, width on top, top of the upper]. Heights and widths in shares of H. */
const LAST: [u: number, half: number, crown: number, top: number][] = [
  [0.0, 0.034, 0.024, 0.104], [0.05, 0.041, 0.027, 0.113], [0.17, 0.0455, 0.028, 0.112], [0.3, 0.0465, 0.026, 0.104], [0.42, 0.0495, 0.026, 0.1], [0.54, 0.0535, 0.034, 0.094],
  [0.64, 0.057, 0.042, 0.093], [0.7, 0.058, 0.0445, 0.0945], [0.86, 0.0555, 0.0425, 0.0915], [0.955, 0.0465, 0.033, 0.078], [1.0, 0.035, 0.0225, 0.063],
];

/** Chunky trainer: tall blunt toe box, swept side panel, and a tread of upright blocks that climbs at the toe. */
function shoe(def: CharacterDef, d: Dims, side: 'Left' | 'Right', sx: 1 | -1, put: Put) {
  if (def.shoes.kind !== 'chunky-sneakers') return laced(def, d, side, sx, put);
  const { H } = d;
  const s = def.shoes;
  const accent = s.color2 ?? s.color;
  const sole = s.sole ?? '#f2efe8';
  const deep = mix(accent, '#f07a10', 0.55);
  const L = d.footL;
  const turn = sx * d.measured!.toeOut;
  /** Shoe space (x out from the middle line, z along from the heel) to character space. */
  const place = (g: THREE.BufferGeometry) => {
    g.translate(0, 0, -H * 0.054);
    g.rotateY(turn);
    g.translate(sx * (d.hipX + H * d.measured!.stance), 0, d.ankleZ);
    return g;
  };
  const on = (g: THREE.BufferGeometry, m: THREE.Material) => put(`${side}Foot`, place(g), m);
  // The toe leans outwards a little, so left and right differ.
  const lean = (u: number) => sx * H * 0.006 * Math.sin(u * Math.PI) - sx * H * 0.004 * u;
  const base = H * 0.032;
  const rows = LAST.map(([u, half, crown, top]): Point[] => {
    const z = u * L;
    const x = lean(u);
    const guard = H * (0.06 + 0.004 * Math.abs(u - 0.5));
    const shoulder = H * (0.06 + (top - 0.06) * (u > 0.6 ? 0.72 : 0.55));
    const w = (k: number) => H * k;
    return [
      [x + w(half), base, z], [x + w(half), guard, z], [x + w(half * 0.93), guard, z], [x + w(half * (u > 0.6 ? 0.92 : 0.82)), shoulder, z], [x + w(crown * 0.8), H * top, z],
      [x + w(crown * 0.3), H * (top + (u > 0.6 ? 0.0015 : -0.004)), z], [x - w(crown * 0.3), H * (top + (u > 0.6 ? 0.0015 : -0.004)), z],
      [x - w(crown * 0.8), H * top, z], [x - w(half * (u > 0.6 ? 0.92 : 0.82)), shoulder, z], [x - w(half * 0.93), guard, z], [x - w(half), guard, z], [x - w(half), base, z],
    ];
  });
  const guardColor = shade(s.color, 0.045);
  const paint = (r: number, c: number) => {
    const k = Math.min(c, 10 - c);
    const u = (LAST[r]![0] + LAST[r + 1]![0]) / 2;
    if (k <= 1) return guardColor;
    if (u > 0.68) return s.color;
    if (k === 2) return u < 0.03 ? s.color : u > 0.1 && u < 0.68 ? (u > 0.5 ? accent : deep) : u < 0.1 ? deep : s.color;
    if (k === 3) return u > 0.46 ? accent : u < 0.22 ? s.color : shade(s.color, -0.05);
    return u > 0.5 ? accent : shade(s.color, -0.07);
  };
  on(hide(rows, paint), mat(s.color));
  const closed = (open: Point[]) => {
    const p = [...open, open[0]!];
    const mid = p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length, m[2] + q[2] / p.length] as Point, [0, 0, 0] as Point);
    return [p, p.map(() => mid)];
  };
  for (const flip of [true, false]) on(hide(closed(rows[rows.length - 1]!), (_, c) => (c > 1 && c < 9 ? s.color : guardColor), flip), mat(s.color));
  on(hide(closed(rows[0]!), (_, c) => (c > 1 && c < 9 ? s.color : guardColor), true), mat(s.color));

  // Sole: a slab under everything, then blocks standing round it.
  const outline: [number, number][] = [
    ...LAST.map(([u, half]): [number, number] => [lean(u) + H * half * 1.03, u * L]),
    ...[...LAST].reverse().map(([u, half]): [number, number] => [lean(u) - H * half * 1.03, u * L]),
  ];
  const spring = (z: number) => H * 0.014 * step(z / L, 0.66, 1);
  const level = (k: number, y: (z: number) => number): Point[] => [...outline, outline[0]!].map(([x, z]) => [x * k, y(z), z * k + (L / 2) * (1 - k)]);
  const flat = [level(0.94, spring), level(1, (z) => spring(z) + H * 0.008), level(1, () => H * 0.04), level(0.93, () => H * 0.04)];
  on(hide(flat, (r, c) => shade(sole, r === 0 ? -0.1 : -0.02 - noise(c, 2) * 0.03), true), mat(sole));
  on(hide([level(0.94, spring), level(0.01, () => H * 0.004)], undefined), mat(shade(sole, -0.12)));
  const ring = [...outline, outline[0]!].map(([x, z]) => new THREE.Vector2(x, z));
  const long = ring.slice(1).reduce((a, p, i) => a + p.distanceTo(ring[i]!), 0);
  const along = (t: number) => {
    let left = t * long;
    for (let i = 1; i < ring.length; i++) {
      const e = ring[i]!.distanceTo(ring[i - 1]!);
      if (left <= e) return ring[i - 1]!.clone().lerp(ring[i]!, left / e);
      left -= e;
    }
    return ring[0]!.clone();
  };
  const blocks = 22;
  for (let i = 0; i < blocks; i++) {
    const [a, b] = [along((i + 0.03) / blocks), along((i + 0.97) / blocks)];
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const u = mid.y / L;
    const tall = i % 5 === 1 || (u > 0.82 && i % 2 === 0) || u < 0.04;
    const y0 = spring(mid.y) + H * 0.003;
    const y1 = H * (0.036 + (tall ? 0.008 : 0) + (tall ? 0.014 : 0.008) * step(u, 0.72, 0.95));
    const g = box(a.distanceTo(b), y1 - y0, H * (tall ? 0.0125 : 0.0045), { anchor: 'bottom', taperX: 0.94 });
    g.rotateY(-Math.atan2(b.y - a.y, b.x - a.x));
    g.translate(mid.x, y0, mid.y);
    on(g, mat(shade(sole, tall ? 0.025 : -noise(i, 7) * 0.03)));
  }

  // Tongue: dark tab with a bright strip, standing up in front of the ankle.
  const tab = (w: number, h: number, thick: number, color: string, dz: number) => {
    const g = plate([[-w, 0], [w, 0], [w * 0.96, h * 0.78], [0, h], [-w * 0.96, h * 0.78]], thick, 0.92, thick);
    g.rotateX(-0.42);
    g.translate(lean(0.4), H * 0.088, L * 0.52 + dz);
    on(g, mat(color, 'cloth'));
  };
  tab(H * 0.0215, H * 0.054, H * 0.006, s.color, 0);
  tab(H * 0.0135, H * 0.043, H * 0.0075, accent, H * 0.0015);
  // Laces: bars up the throat, a bow on top, loose ends.
  const lace = mat(s.laces ?? '#17171a', 'cloth');
  for (let i = 0; i < 4; i++) {
    const g = box(H * (0.05 - i * 0.004), H * 0.0032, H * 0.0036);
    g.rotateZ((i % 2 ? 1 : -1) * 0.16);
    g.translate(lean(0.45), H * (0.098 + i * 0.0045), L * (0.6 - i * 0.045));
    on(g, lace);
  }
  for (const k of [1, -1]) {
    for (const [size, droop] of [[0.0145, 0.35], [0.011, 0.75]] as const) {
      const loop = torus(H * size, H * 0.0017, { radial: 4, tubular: 9 });
      loop.scale(1.5, 0.72, 1);
      loop.rotateX(-0.9);
      loop.rotateZ(-k * droop * 0.5);
      loop.translate(lean(0.45) + k * H * size * 1.35, H * 0.114, L * 0.535);
      on(loop, lace);
    }
  }
}

// ---------------------------------------------------------------- head

function neckAndHead(def: CharacterDef, d: Dims, rig: Rig, put: Put) {
  const { H, headH: h } = d;
  const m = d.measured!;
  const R = H * m.neck;
  const skin = mat(def.skin);
  const shadow = mix(def.skin, '#2c0f08', 0.35);
  // Thin neck leaning into the back of the skull, dark where the jaw hides it.
  put('Neck', loft([{ y: d.shoulderY - H * 0.03, rx: R * 1.12, z: d.headZ * 0.3 }, { y: d.headBase - H * 0.012, rx: R, z: d.headZ * 0.85 }, { y: d.headBase + h * 0.26, rx: R * 1.05, z: d.headZ + H * 0.004 }], { segments: 8, paint: ({ row }) => (row ? shadow : mix(def.skin, shadow, 0.7)) }), skin, (p) => {
    const up = step(p.y, d.headBase - H * 0.02, d.headBase + H * 0.01);
    return [['Neck', 1 - up], ['Head', up]];
  });

  const head = rig.Head;
  const warm = mix(def.skin, '#c84a34', 0.2);
  const blush = mix(def.skin, '#e0604e', 0.55);
  const hair = def.hair.color;
  const covered = def.hair.kind !== 'none';
  add(
    head,
    loft(headRings(d), {
      segments: 20,
      rows: 18,
      seed: 3,
      shape: (p) => {
        // Rounder behind than in front.
        const back = THREE.MathUtils.clamp((-d.headZ - p.z) / (h * 0.45), 0, 1);
        p.x *= 1 - back ** 2 * 0.2;
      },
      paint: ({ a, y, row, col }) => {
        const v = y / h;
        const side = Math.abs(a);
        if (covered) {
          const fade = mix(hair, def.skin, 0.16);
          // An afro keeps a high, clear hairline.
          if (v > (['none', 'headband'].includes(def.hat.kind) ? (def.hair.kind === 'afro' ? 0.8 : 0.72) : 0.9)) return hair;
          // Shaved sides: a hard edge at the temple, a pointed sideburn before the ear, skin again under the nape.
          if (side > 1.2 && v > 0.42 && (side > 1.5 || v > 0.6)) return shade(fade, (noise(row, col, 3) - 0.5) * 0.006);
          if (side > 1.7 && v > 0.17) return mix(hair, def.skin, v > 0.3 ? 0.35 : 0.6);
        }
        // Beard: a band up the jaw to the sideburns, joined under the chin.
        if (def.face.beard && (v < 0.13 || (side > 1.05 && v < 0.42))) return shade(hair, (noise(row, col, 9) - 0.5) * 0.006);
        if (v < 0.03) return mix(def.skin, shadow, 0.5);
        // A little warmth on the cheeks, as in the art.
        const cheek = Math.max(0, 1 - Math.hypot((side - 0.7) / 0.48, (v - 0.3) / 0.15));
        return mix(def.skin, blush, Math.min(1, cheek * 1.3) * 0.3);
      },
    }),
    skin,
  );
  // Sideburns come to a point in front of the ear.
  if (covered)
    for (const sx of [1, -1]) {
      const spike: [number, number][] = [[0, -h * 0.17], [h * 0.07, h * 0.1], [-h * 0.07, h * 0.1]];
      add(head, plate(spike, h * 0.012, 0.95, h * 0.03), mat(mix(hair, def.skin, 0.16)), [sx * d.headW * 0.478, h * 0.41, h * 0.1 - d.headZ], [0, sx * 1.36, 0]);
    }
  ears(d, rig, def.skin, warm);
  eyes(def, d, rig, warm);

  // Nose: a bridge that juts at the tip, a round ball and wings on it, nostrils in shadow underneath.
  const nz = faceZ(d, m.noseY);
  const big = m.nose;
  const under = mix(warm, '#2a0c08', 0.6);
  // A bigger nose grows forward and down more than sideways, and its bridge keeps clear of the eyes.
  const slim = big / def.body.nose;
  const wide = slim * def.body.nose ** 0.75;
  const N = (y: number, rx: number, out: number, n = 2.7): Ring => ({ y: (m.noseY + (y - 0.32) * (y < 0.4 ? big : 1)) * h, rx: rx * h * (y < 0.4 ? wide : slim), rz: h * 0.1, z: nz + (out * big - 0.1 - foreheadSlope(d, y)) * h, n });
  add(head, loft([N(0.262, 0.05, 0.03), N(0.297, 0.09, 0.112), N(0.352, 0.08, 0.13), N(0.412, 0.054, 0.062), N(0.6, 0.048, 0.018), N(0.68, 0.05, 0.004)], {
    segments: 10,
    paint: ({ row, col }) => (row === 0 ? under : row === 1 ? (col === 0 ? shade(warm, 0.03) : warm) : row === 2 ? shade(warm, 0.04) : row === 3 ? mix(def.skin, warm, 0.35) : def.skin),
  }), skin);
  for (const sx of [1, -1]) add(head, lump(h * 0.026 * big, h * 0.017 * big, h * 0.03 * big, { detail: 0 }), mat(mix(under, '#120403', 0.6)), [sx * h * 0.05 * big, h * (m.noseY - 0.037 * big), nz + h * 0.075 * big]);
  // A soft ball at the tip and two round wings, rosy like the cheeks, so the nose reads as flesh, not a wedge (2026-12-26).
  const tip = N(0.33, 0.1, 0.136);
  const ball = h * 0.068 * wide;
  add(head, lump(ball, ball * 0.86, ball * 0.8, { detail: 1 }), mat(mix(warm, blush, 0.35)), [0, tip.y + ball * 0.05, tip.z! + tip.rz! - ball * 0.62]);
  const wing = N(0.3, 0.1, 0.1);
  for (const sx of [1, -1]) add(head, lump(ball * 0.52, ball * 0.5, ball * 0.6, { detail: 1 }), mat(mix(def.skin, warm, 0.7)), [sx * h * 0.072 * wide, wing.y, wing.z! + wing.rz! - ball * 0.75]);

  if (def.face.beard || def.face.goatee) {
    // A block on the chin, coming to a point: broad for a beard, a tuft for a goatee.
    const [wide, drop, up] = def.face.beard ? [0.17, 0.05, 0.13] : [0.07, 0.13, 0.08];
    const cz = faceZ(d, 0.06);
    const tuft = (y: number, k: number, out: number): Ring => ({ y: y * h, rx: h * wide * k, rz: h * 0.09 * (0.5 + k * 0.5), z: cz - h * 0.07 + out * h, n: 2.5 });
    add(head, loft([tuft(-drop, 0.35, 0.015), tuft(-drop * 0.4, 0.85, 0.02), tuft(up * 0.6, 1, 0.012), tuft(up, 0.8, -0.005)], { segments: 8, jitter: 0.05 }), mat(hair, 'cloth'));
  }

  buildLips(def, d, rig);
}

/** Thick blocky cups turned to face forwards, with a red sunken bowl. */
function ears(d: Dims, rig: Rig, skinColor: string, warm: string) {
  const h = d.headH;
  const e = d.earScale;
  const [ex, ey] = [h * 0.155 * e, h * 0.172 * e];
  for (const sx of [1, -1]) {
    const cup = loft(
      [
        { y: -h * 0.13, rx: ex * 0.5, rz: ey * 0.62, x: -sx * ex * 0.55, n: 3 },
        { y: -h * 0.05, rx: ex * 0.96, rz: ey * 0.97, n: 2.8 },
        { y: h * 0.032, rx: ex, rz: ey, n: 3.1 },
        { y: h * 0.044, rx: ex * 0.86, rz: ey * 0.87, n: 2.8 },
        { y: h * 0.036, rx: ex * 0.68, rz: ey * 0.7, x: -sx * ex * 0.06, n: 2.6 },
        { y: -h * 0.03, rx: ex * 0.42, rz: ey * 0.46, x: -sx * ex * 0.16 },
      ],
      {
        segments: 12,
        jitter: 0.05,
        seed: 2,
        // Broad at the top, lobe tucked in towards the jaw.
        shape: (p) => {
          const low = p.z / ey;
          p.x -= sx * Math.max(0, low) * ex * 0.2;
          p.x *= 1 - Math.max(0, low) * 0.14;
        },
        paint: ({ row, v, col }) => (v === 1 ? mix(warm, '#2a0c08', 0.62) : row === 4 ? mix(warm, '#2a0c08', 0.2 + (col % 3) * 0.12) : row === 3 ? mix(skinColor, warm, 0.7) : skinColor),
      },
    );
    cup.rotateX(Math.PI / 2);
    add(rig.Head, cup, mat(skinColor), [sx * (d.headW * 0.5 + ex * 0.64), h * d.measured!.earY, -h * 0.12 - d.headZ], [0, sx * 0.42, sx * -0.05]);
  }
}

/** Big whites set round the corner of the face, huge pupils with a catchlight cut off by a heavy lid and its lash line, soft arched brows. */
function eyes(def: CharacterDef, d: Dims, rig: Rig, warm: string) {
  const head = rig.Head;
  const h = d.headH;
  const { r, x: ex, y: ey, z: ez } = eyeLayout(d);
  /** Brow height, whatever the size of the eye. */
  const bh = h * 0.158 * d.measured!.brow;
  /** Bigger brows grow where they are, instead of climbing into the hair. */
  const rise = bh / def.body.brows;
  const cut = 1 - def.face.lids * 1.45;
  const socket = mix(def.skin, mix(warm, '#2a0c08', 0.55), 0.6);
  for (const [side, sx] of SIDES) {
    const yaw = sx * 0.34;
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, joint: THREE.Object3D = head) => {
      geo.translate(x, y, z);
      geo.rotateY(yaw);
      const at = joint === head ? new THREE.Vector3() : (joint.userData.rest as THREE.Vector3);
      add(joint, geo, m, [sx * ex - at.x, ey - at.y, ez - at.z]);
    };
    // Tired rim below, white, pupil. The white is a shallow dome, so it still shows from the side.
    put(plate(disc(r * 1.17, r * 1.17, 12, 0.3), r * 0.42, 0.86, r * 0.9), mat(socket), 0, -r * 0.03, 0);
    put(plate(disc(r * 1.04, r * 1.02, 14, cut + 0.08), r * 0.5, 0.86, r * 0.9), mat('#f4f3f1', 'gloss'), 0, 0, 0);
    // Big dark eyes, as in the art (2026-12-26): the pupil (or iris) fills more of the white.
    const pr = r * (def.face.iris ? 0.44 : 0.8);
    if (def.face.iris) put(plate(disc(r * 0.76, r * 0.76, 16, THREE.MathUtils.clamp((cut * r + r * 0.08) / (r * 0.76), -0.9, 1)), r * 0.025, 0.97), mat(def.face.iris), -sx * r * 0.13, r * 0.02, r * 0.51, rig[`${side}Eye`]);
    const py = r * 0.02;
    put(plate(disc(pr, pr, 16, THREE.MathUtils.clamp((cut * r + r * 0.1 - py) / pr, -0.9, 1)), r * 0.035, 0.97), mat('#0a0807'), -sx * r * 0.13, py, r * 0.525, rig[`${side}Eye`]);
    // A catchlight, on the same side in both eyes as if from one light, so the eyes look wet and alive. The lid hides it when it comes down.
    const glint = r * 0.15;
    put(plate(disc(glint, glint * 0.9, 10), r * 0.018, 0.8), mat('#fffaf2', 'gloss'), -sx * r * 0.13 + pr * 0.36, Math.min(py + pr * 0.34, cut * r - glint * 1.2), r * 0.562, rig[`${side}Eye`]);
    put(plate(disc(glint * 0.45, glint * 0.45, 8), r * 0.018, 0.8), mat('#fffaf2', 'gloss'), -sx * r * 0.13 - pr * 0.3, py - pr * 0.36, r * 0.562, rig[`${side}Eye`]);
    // Upper lid: a skin slab cut dead straight, darker along its edge.
    put(plate(disc(r * 1.16, r * 1.14, 14, Math.min(1, cut + 0.42), cut), r * 0.6, 0.94, r * 0.9), mat(mix(def.skin, warm, 0.25)), 0, 0, 0);
    const half = r * Math.sqrt(Math.max(0.1, 1 - cut * cut)) * 1.06;
    // Lash line along the lid's edge: thin at the nose, thicker outwards, ending in a small flick.
    const lash: [number, number][] = [[-half, -r * 0.035], [half * 0.9, -r * 0.065], [half + r * 0.16, r * 0.11], [half * 0.85, r * 0.075], [-half, r * 0.035]];
    put(plate(sx > 0 ? lash : lash.map(([x, y]) => [-x, y] as [number, number]).reverse(), r * 0.3, 0.85, r * 0.08), mat('#160806'), 0, cut * r, r * 0.32);
    // Moving lids, folded away until a blink or a smile (setFace scales them from their edge).
    const shut = mat(shade(def.skin, -0.02));
    hangLid(rig[`${side}Lid`], ey + cut * r);
    const over = lidOutline(r * 1.08, cut);
    // A dark edge under the lid, and its front just behind the brow's.
    put(plate(over, r * 0.6, 0.97), mat(mix(socket, '#1a0806', 0.5)), 0, -r * 0.09, 0, rig[`${side}Lid`]);
    put(plate(over, r * 0.645, 0.92), shut, 0, 0, 0, rig[`${side}Lid`]);
    put(plate(cheekOutline(r), r * 0.6, 0.92), shut, 0, 0, 0, rig[`${side}Cheek`]);
    // Brow: a soft arch, full by the nose and tapering to a point at the temple (2026-12-26; it was a square plank). The two nearly meet.
    const plank: [number, number][] = [[-r * 1.5, -r * 0.28], [-r * 0.6, -r * 0.22], [r * 0.3, -r * 0.12], [r * 1.0, r * 0.0], [r * 1.2, r * 0.12], [r * 0.8, r * 0.3], [0, r * 0.36], [-r * 0.8, r * 0.34], [-r * 1.45, r * 0.24], [-r * 1.56, 0]].map(([x, y]) => [Math.max((x! * h * 0.158) / r, -(ex - h * d.measured!.browGap)), (y! * bh) / r + x! * d.measured!.scowl] as [number, number]);
    put(plate(sx > 0 ? plank : plank.map(([x, y]) => [-x, y] as [number, number]).reverse(), r * 0.46, 0.88, r * 0.9), mat(def.face.brows), 0, r * cut + rise * 0.66, r * 0.2 - foreheadSlope(d, d.measured!.eyeY + (r * cut + rise * 0.8) / h) * h, rig[`${side}Brow`]);
  }
}

// ---------------------------------------------------------------- cap, hair, chain

function capAndHair(def: CharacterDef, d: Dims, rig: Rig) {
  const { headH: h } = d;
  const head = rig.Head;
  const wide = d.headW / (h * 0.93);
  const color = def.hat.color;
  const cloth = mat(color, 'cloth');
  /** The cap sits tipped back: high on the forehead, low behind. */
  const tip = (z: number, k = 0.15) => (z + d.headZ) * k;
  const ring = (y: number, rx: number, front: number, back: number, n = 3): Ring => ({ y: y * h, rx: rx * h * wide, rz: ((front - back) / 2) * h, z: ((front + back) / 2) * h - d.headZ, n });
  if (def.hat.kind === 'snapback-back') {
    const wall = [ring(0.725, 0.505, 0.56, -0.5), ring(0.76, 0.507, 0.562, -0.503), ring(0.975, 0.42, 0.48, -0.44)];
    add(head, loft([...wall, ring(1.045, 0.2, 0.24, -0.22, 2.4), ring(1.06, 0.03, 0.04, -0.02, 2)], {
      segments: 10,
      jitter: 0.012,
      shape: (p, _a, row) => void (p.y += tip(p.z, row < 2 ? 0.15 : 0.1)),
      paint: ({ row, col }) => shade(color, row >= 2 ? 0.012 : row === 0 ? -0.01 : (noise(col, 2) - 0.5) * 0.0036),
    }), cloth);
    add(head, box(h * 0.05, h * 0.04, h * 0.05, { taperX: 0.7, taperZ: 0.7 }), cloth, [0, h * 1.07, h * 0.01 - d.headZ]);
    // Brim: a flat board pointing back and down.
    const W = h * 0.46 * wide;
    const brim = plate([[-W * 0.7, -h * 0.5], [W * 0.7, -h * 0.5], [W * 0.97, -h * 0.3], [W, 0], [-W, 0], [-W * 0.97, -h * 0.3]], h * 0.036, 0.98);
    const under = plate([[-W, 0], [W, 0], [W * 0.97, h * 0.3], [W * 0.7, h * 0.5], [-W * 0.7, h * 0.5], [-W * 0.97, h * 0.3]], 0.0001, 1);
    brim.rotateX(Math.PI / 2);
    under.rotateX(-Math.PI / 2);
    for (const g of [brim, under]) {
      if (g === brim) g.translate(0, h * 0.036, 0);
      g.rotateX(-0.36);
    }
    for (const g of [brim, under]) add(head, g, cloth, [0, h * 0.665, -h * 0.4 - d.headZ]);
    // Opening above the strap, with the twists spilling out of it.
    const hole = plate([[-h * 0.25, 0], [h * 0.25, 0], [h * 0.21, h * 0.165], [-h * 0.215, h * 0.165]], h * 0.012, 0.98, h * 0.05);
    add(head, hole, mat(mix(color, '#000000', 0.6), 'cloth'), [0, h * 0.862, h * 0.54 - d.headZ], [-0.36, 0, 0]);
  }
  if (def.hair.kind !== 'twists') return;
  const rand = rng(def.id + 'twists');
  /** A twist: knuckles of hair, each turned against the last, thinning to the end. */
  const twist = (pts: Point[], n: number, size: number) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0] * h, p[1] * h, p[2] * h - d.headZ)));
    for (let i = 0; i < n; i++) {
      const v = n === 1 ? 0 : i / (n - 1);
      const p = curve.getPoint(v);
      const s = size * h * (1 - v * 0.3) * (0.92 + rand() * 0.16);
      add(head, lump(s, s * 0.72, s, { detail: 0, jitter: 0.2, seed: i }), mat(shade(def.hair.color, 0.03 + rand() * 0.035), 'cloth'), [p.x, p.y, p.z], [i * 0.9, i * 1.1, 0.35]);
    }
  };
  // Any other hat covers them.
  const loose = ['none', 'headband', 'snapback-back'].includes(def.hat.kind);
  if (loose) twist([[-0.13, 1.0, 0.485], [-0.165, 0.97, 0.52], [-0.18, 0.87, 0.575]], 6, 0.056);
  if (loose) twist([[-0.02, 1.005, 0.485], [0.0, 0.975, 0.52], [0.02, 0.89, 0.57]], 7, 0.043);
  if (loose) twist([[0.08, 0.995, 0.495], [0.16, 0.985, 0.505], [0.24, 0.92, 0.545], [0.29, 0.845, 0.565]], 11, 0.04);
  for (const sx of [1, -1])
    for (let k = 0; k < 5; k++) {
      const a = 1.2 + k * 0.36;
      const [x, z] = [sx * Math.sin(a) * 0.475 * wide, Math.cos(a) * 0.48 + 0.03];
      const y = 0.72 + z * 0.15;
      twist([[x, y, z], [x * 1.01, y - 0.06 - (k % 3) * 0.02, z]], 3 + (k % 2), 0.024);
    }
}

/** Heavy curb chain: fat links lying over each other, lit and shadowed by hand since there is nothing to reflect. `light` links have fewer sides: players can wear it with anything. */
function chain(d: Dims, rig: Rig, color: string, size: number, light: boolean) {
  const { H } = d;
  const top = d.shoulderY + H * 0.026;
  const low = d.shoulderY - H * 0.148;
  const w = H * 0.043;
  const y = (v: number) => top - (top - low) * v;
  const pts: THREE.Vector3[] = [[0, 0.06, -0.034], [-0.6, 0.0, -0.022], [-0.92, 0.06, 0.012]].map(([x, v, z]) => new THREE.Vector3(x! * w, chestLocal(d, y(v!)), z! * H));
  for (const [u, v] of [[-1, 0.24], [-1.05, 0.5], [-0.93, 0.78], [-0.5, 0.96], [0, 1], [0.5, 0.96], [0.93, 0.78], [1.05, 0.5], [1, 0.24]] as const) {
    const { p, n } = onTorso(d, u * w, y(v));
    pts.push(p.addScaledVector(n, H * (v < 0.3 ? 0.012 : 0.006)));
  }
  for (const [x, v, z] of [[0.92, 0.06, 0.012], [0.6, 0.0, -0.022]] as const) pts.push(new THREE.Vector3(x * w, chestLocal(d, y(v)), z * H));
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const r = H * 0.0132 * size;
  const count = Math.round(curve.getLength() / (r * 1.6));
  const gold = mat(color, 'metal');
  const [lit, dim] = [mix(color, '#ffd84a', 0.6), mix(color, '#4a1a00', 0.72)];
  for (let i = 0; i < count; i++) {
    const g = torus(r, r * 0.4, light ? { radial: 4, tubular: 6 } : { radial: 5, tubular: 8 }).toNonIndexed();
    const p = g.attributes.position!;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let f = 0; f < p.count; f += 3) {
      const [x, yy, z] = [0, 1, 2].map((k) => (p.getComponent(f, k) + p.getComponent(f + 1, k) + p.getComponent(f + 2, k)) / 3) as Point;
      const out = Math.hypot(x, yy) / r;
      c.set(z > r * 0.2 ? (out > 1 ? color : lit) : out < 0.95 || z < -r * 0.1 ? dim : color);
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.scale(1.3, 0.92, 1.15);
    g.rotateZ(0.42);
    g.rotateX(0.62);
    const t = i / count;
    // Keep each link's flat side facing away from the body.
    const along = curve.getTangentAt(t);
    const at = curve.getPointAt(t);
    const away = new THREE.Vector3(at.x * (at.z > H * 0.012 ? 0.35 : 0.9), at.z > H * 0.012 ? 0 : H * 0.03, at.z).normalize();
    const up = away.clone().addScaledVector(along, -away.dot(along)).normalize();
    g.applyMatrix4(new THREE.Matrix4().makeBasis(along, up.clone().cross(along), up));
    add(rig.Spine2, g, gold, [at.x, at.y, at.z]);
  }
}

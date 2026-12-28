import * as THREE from 'three';
import type { PlacedProp } from '@bb/world';
import { carPaint } from '../palette';
import type { PropKit } from './props';

/**
 * Street furniture close up (ADR-0021): the same pieces as props.ts, in the soft, rounded finish of the characters (ADR-0019), with the
 * small parts a real one has. Drawn only on the blocks near the camera (City.tsx); far off, props.ts draws them plainer.
 * Small parts nobody would miss in a shadow are `quiet`: they skip the shadow pass.
 */
type V3 = [number, number, number];

const pick = (list: readonly string[], v: number) => list[Math.min(list.length - 1, Math.floor(v * list.length))]!;
const shade = (hex: string, l: number) => `#${new THREE.Color(hex).offsetHSL(0, 0, l).getHexString()}`;

const TYRE = '#25232b';
const RIM = '#c9c6c2';
const GLASS = '#2f3c58';
const GLASS_LIGHT = '#4a5f82';
const TRIM = '#3b3943';
const CHROME = '#d8dadf';
const IRON = '#3b3a48';
const IRON_LIGHT = '#4b4a5a';

/** Small parts out of the shadow pass. */
function quietly(k: PropKit, draw: () => void) {
  const was = k.quiet;
  k.quiet = true;
  draw();
  k.quiet = was;
}

/** A flat four-cornered pane laid on a face, `inset` metres in from its corners and lifted off it a little: windows, plates, lights. */
function pane(k: PropKit, corners: [V3, V3, V3, V3], color: string, out: V3, inset = 0, lift = 0.008, glow?: number) {
  const pts = corners.map((c) => new THREE.Vector3(...c));
  const mid = pts.reduce((a, p) => a.clone().add(p), new THREE.Vector3()).divideScalar(4);
  const n = new THREE.Vector3().subVectors(pts[1]!, pts[0]!).cross(new THREE.Vector3().subVectors(pts[3]!, pts[0]!)).normalize();
  // Whichever way round the corners were given, it faces `out`.
  if (n.dot(new THREE.Vector3(...out)) < 0) {
    pts.reverse();
    n.negate();
  }
  const at = pts.map((p) => {
    const toward = mid.clone().sub(p);
    const len = toward.length();
    return p.clone().addScaledVector(toward, len ? Math.min(inset / len, 0.45) : 0).addScaledVector(n, lift);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...at[0]!.toArray(), ...at[1]!.toArray(), ...at[2]!.toArray(), ...at[0]!.toArray(), ...at[2]!.toArray(), ...at[3]!.toArray()], 3));
  g.computeVertexNormals();
  k.add(g, color, [0, 0, 0], [0, 0, 0], glow);
}

/** A bent tube through `points` (a lamp arm, a bench's iron end), `sides` round. */
function tube(k: PropKit, points: V3[], r: number, color: string, sides = 6, segments = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  k.add(new THREE.TubeGeometry(curve, segments, r, sides, false), color);
}

/**
 * A parked car (about 4.15 m long), rounded like a toy: body, glasshouse with pillars, wheels with tyres and rims in their arches,
 * bumpers, lights, grille, plates, mirrors, door lines and handles. About 520 triangles, the taxi about 560.
 */
function car(k: PropKit, v: number) {
  const c = pick(carPaint, v);
  const taxi = c === '#d9a13a';
  const dark = shade(c, -0.08);
  // Body, sitting on its wheels, with its sides a touch darker below the waist line.
  k.rbox(1.82, 0.6, 4.12, c, [0, 0.3, 0], undefined, 0.16);
  k.box(1.7, 0.12, 3.6, dark, [0, 0.26, 0]);
  // The glasshouse: a box narrowed and shortened towards its roof, so the windscreen leans back.
  const [bw, tw, bl, tl, y0, h, z0] = [0.8, 0.69, 1.12, 0.78, 0.86, 0.56, -0.18];
  const cabin = new THREE.BufferGeometry().copy(new THREE.BoxGeometry(2 * bw, h, 2 * bl).toNonIndexed());
  {
    const p = cabin.attributes.position!;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, Math.sign(p.getX(i)) * tw, p.getY(i), Math.sign(p.getZ(i)) * tl + (p.getZ(i) > 0 ? -0.06 : 0.02));
    cabin.computeVertexNormals();
  }
  k.add(cabin, c, [0, y0 + h / 2, z0]);
  k.rbox(2 * tw + 0.04, 0.07, 2 * tl - 0.05, c, [0, y0 + h - 0.02, z0 - 0.02], undefined, 0.03);
  // Windows on each face of it: windscreen and back window lean, the sides are split by the middle pillar.
  const corner = (sx: number, top: boolean, sz: number): V3 => [sx * (top ? tw : bw), y0 + (top ? h : 0.05), z0 + sz * (top ? tl : bl) + (top ? (sz > 0 ? -0.06 : 0.02) : 0)];
  quietly(k, () => {
    pane(k, [corner(-1, false, 1), corner(1, false, 1), corner(1, true, 1), corner(-1, true, 1)], GLASS_LIGHT, [0, 0, 1], 0.09);
    pane(k, [corner(1, false, -1), corner(-1, false, -1), corner(-1, true, -1), corner(1, true, -1)], GLASS, [0, 0, -1], 0.09);
    for (const sx of [-1, 1]) {
      const [a, b, cc, d] = sx > 0 ? [corner(1, false, -1), corner(1, false, 1), corner(1, true, 1), corner(1, true, -1)] : [corner(-1, false, 1), corner(-1, false, -1), corner(-1, true, -1), corner(-1, true, 1)];
      const lerp = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      // Front door window and back door window, the pillar between.
      pane(k, [lerp(a, b, 0.52), b, cc, lerp(d, cc, 0.52)], GLASS, [sx, 0, 0], 0.07);
      pane(k, [a, lerp(a, b, 0.46), lerp(d, cc, 0.46), d], GLASS, [sx, 0, 0], 0.07);
    }
  });
  // Wheels: a tyre, its sidewall and a pale rim, in a dark arch cut into the body.
  for (const sx of [-1, 1])
    for (const z of [1.3, -1.3]) {
      k.add(new THREE.CylinderGeometry(0.37, 0.37, 0.26, 12, 1, true), TYRE, [sx * 0.8, 0.37, z], [0, 0, Math.PI / 2]);
      k.add(new THREE.CircleGeometry(0.37, 12), TYRE, [sx * 0.93, 0.37, z], [0, (sx * Math.PI) / 2, 0]);
      quietly(k, () => {
        k.add(new THREE.CircleGeometry(0.22, 10), RIM, [sx * 0.935, 0.37, z], [0, (sx * Math.PI) / 2, 0]);
        k.add(new THREE.CircleGeometry(0.08, 6), shade(RIM, -0.18), [sx * 0.94, 0.37, z], [0, (sx * Math.PI) / 2, 0]);
        k.add(new THREE.CircleGeometry(0.47, 9, 0, Math.PI), '#1d1b22', [sx * 0.915, 0.38, z], [0, (sx * Math.PI) / 2, 0]);
      });
    }
  // Bumpers, front and back, wrapping round the corners.
  for (const sz of [1, -1]) k.rbox(1.86, 0.22, 0.26, TRIM, [0, 0.28, sz * 2.0], undefined, 0.09);
  quietly(k, () => {
    for (const sx of [-1, 1]) {
      // Headlights and tail lights.
      k.add(new THREE.PlaneGeometry(0.3, 0.13), '#fff2cc', [sx * 0.57, 0.64, 2.07], undefined, 1.15);
      k.add(new THREE.PlaneGeometry(0.36, 0.05), '#d8dadf', [sx * 0.57, 0.55, 2.068]);
      k.add(new THREE.PlaneGeometry(0.3, 0.14), '#c73a33', [sx * 0.57, 0.64, -2.07], [0, Math.PI, 0]);
      k.add(new THREE.PlaneGeometry(0.12, 0.14), '#f0a04a', [sx * 0.37, 0.64, -2.068], [0, Math.PI, 0]);
      // Mirrors on the doors, door lines and handles.
      k.box(0.16, 0.1, 0.18, c, [sx * 0.95, 0.9, 0.88]);
      k.box(0.02, 0.07, 0.13, '#8f9db0', [sx * 1.035, 0.915, 0.88]);
      for (const z of [0.95, -0.2, -1.2]) k.add(new THREE.PlaneGeometry(0.018, 0.52), dark, [sx * 0.913, 0.62, z], [0, (sx * Math.PI) / 2, 0]);
      for (const z of [0.25, -0.75]) k.add(new THREE.PlaneGeometry(0.16, 0.035), CHROME, [sx * 0.915, 0.78, z], [0, (sx * Math.PI) / 2, 0]);
      // The waist line.
      k.add(new THREE.PlaneGeometry(3.7, 0.03), shade(c, 0.1), [sx * 0.912, 0.86, 0], [0, (sx * Math.PI) / 2, 0]);
    }
    // Grille and plates.
    k.add(new THREE.PlaneGeometry(0.72, 0.16), '#2a2830', [0, 0.62, 2.07]);
    for (const y of [0.6, 0.66]) k.add(new THREE.PlaneGeometry(0.66, 0.012), shade(c, 0.05), [0, y, 2.075]);
    k.add(new THREE.PlaneGeometry(0.42, 0.13), '#f2ecd8', [0, 0.32, 2.14]);
    k.add(new THREE.PlaneGeometry(0.42, 0.13), '#f2ecd8', [0, 0.32, -2.14], [0, Math.PI, 0]);
  });
  if (taxi) {
    k.rbox(0.72, 0.2, 0.28, '#fff0c4', [0, y0 + h + 0.04, z0], undefined, 0.05);
    quietly(k, () => {
      k.add(new THREE.PlaneGeometry(0.5, 0.1), '#ffe9a8', [0, y0 + h + 0.15, z0 + 0.142], undefined, 1.2);
      for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) k.add(new THREE.PlaneGeometry(0.2, 0.1), i % 2 ? '#26242e' : '#f4ead2', [sx * 0.914, 0.7, -0.8 + i * 0.2], [0, (sx * Math.PI) / 2, 0]);
    });
  }
}

/** A city street lamp: cast foot with a collar, a tapered pole, a curved arm and a rounded head with its glass glowing underneath. */
function lamp(k: PropKit) {
  k.rcyl(0.17, 0.22, 0.42, IRON, [0, 0, 0], undefined, 10, 0.04);
  k.add(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 10).translate(0, 0.06, 0), IRON_LIGHT, [0, 0.42, 0]);
  k.add(new THREE.CylinderGeometry(0.055, 0.09, 4.0, 10, 1, true), IRON, [0, 2.53, 0]);
  k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 10).translate(0, 0.05, 0), IRON_LIGHT, [0, 2.2, 0]);
  tube(k, [[0, 4.4, 0], [0, 4.62, 0.12], [0, 4.66, 0.55], [0, 4.6, 1.0]], 0.05, IRON, 6, 6);
  k.ball([0.2, 0.11, 0.38], '#2f2e3a', [0, 4.56, 1.12], undefined, 1);
  quietly(k, () => k.add(new THREE.CircleGeometry(0.13, 12).scale(1, 1.7, 1), '#ffd08a', [0, 4.443, 1.12], [Math.PI / 2, 0, 0], 1.7));
}

/** A traffic signal: pole with its foot, a rounded yellow head with three lenses under hoods (one lit), and the walk box. */
function signal(k: PropKit, v: number) {
  k.rcyl(0.15, 0.19, 0.3, '#3a3f3a', [0, 0, 0], undefined, 12, 0.04);
  k.add(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 10, 1, true), '#3a3f3a', [0, 2.0, 0]);
  k.rbox(0.4, 1.14, 0.32, '#d9a62e', [0, 2.74, 0.1], undefined, 0.06);
  const lit = Math.floor(v * 3);
  ['#e0473a', '#f0b23a', '#4fc28a'].forEach((color, i) => {
    const y = 3.62 - i * 0.34;
    quietly(k, () => {
      k.add(new THREE.CircleGeometry(0.11, 12), i === lit ? color : shade(color, -0.25), [0, y, 0.265], undefined, i === lit ? 1.4 : undefined);
      k.add(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10, 1, true, Math.PI / 2, Math.PI), '#2c2e35', [0, y + 0.02, 0.32], [Math.PI / 2, 0, 0]);
    });
  });
  k.rbox(0.48, 0.42, 0.16, '#2c2e35', [0, 1.68, 0.1], undefined, 0.04);
  quietly(k, () => k.add(new THREE.PlaneGeometry(0.3, 0.24), '#fff3d6', [0, 1.89, 0.185], undefined, 1.1));
}

/** A fire hydrant, New York shape: flange, barrel with a band, domed bonnet with its nut, two side nozzles with caps and one in front. */
function hydrant(k: PropKit) {
  const red = '#c0452f';
  const cyl = (r: number, h: number, color: string, pos: V3, rot: V3 = [0, 0, 0], seg = 8) => k.add(new THREE.CylinderGeometry(r, r, h, seg).translate(0, h / 2, 0), color, pos, rot);
  cyl(0.22, 0.08, '#8e3325', [0, 0, 0], undefined, 12);
  k.rcyl(0.15, 0.17, 0.46, red, [0, 0.07, 0], undefined, 10, 0.03);
  k.add(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 10, 1, true), '#a83a28', [0, 0.39, 0]);
  k.ball([0.165, 0.11, 0.165], '#d95a3c', [0, 0.53, 0], undefined, 1);
  cyl(0.045, 0.08, '#d9b45a', [0, 0.6, 0], undefined, 6);
  for (const s of [-1, 1]) {
    cyl(0.07, 0.12, red, [s * 0.15, 0.32, 0], [0, 0, (-s * Math.PI) / 2]);
    cyl(0.055, 0.04, '#d9b45a', [s * 0.27, 0.32, 0], [0, 0, (-s * Math.PI) / 2], 6);
  }
  cyl(0.06, 0.1, red, [0, 0.3, 0.13], [Math.PI / 2, 0, 0]);
}

/** A city litter basket: green tapered can with bands and a rolled rim, its bag folded over, a bit of rubbish on top. */
function trashCan(k: PropKit) {
  k.rcyl(0.3, 0.25, 0.78, '#4e6a58', [0, 0, 0], undefined, 12, 0.03);
  for (const y of [0.18, 0.5]) k.add(new THREE.CylinderGeometry(0.262 + y * 0.064, 0.26 + y * 0.064, 0.04, 12, 1, true), '#3f5849', [0, y + 0.02, 0]);
  k.add(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 12, 1, true), '#3a5244', [0, 0.765, 0]);
  k.add(new THREE.CircleGeometry(0.28, 12).rotateX(-Math.PI / 2), '#23222a', [0, 0.76, 0]);
  const crease = k.crease;
  k.crease = Math.PI;
  k.ball([0.27, 0.07, 0.27], '#2b2b33', [0, 0.78, 0], undefined, 0, 0.3, 3);
  k.crease = crease;
  k.rbox(0.2, 0.16, 0.14, '#efe6d2', [0.05, 0.8, 0.02], [0.4, 0.3, 0.2], 0.03);
  quietly(k, () => k.box(0.1, 0.02, 0.07, '#e6b64a', [-0.1, 0.84, -0.06], [0.1, 0.8, 0]));
}

/** A newspaper box: rounded body on short legs, a window with the paper behind it, the coin slot and a domed top. */
function newspaperBox(k: PropKit, v: number) {
  const c = pick(['#2f6fa8', '#c8443a', '#d99a2b'], v);
  k.rbox(0.48, 0.68, 0.42, c, [0, 0.32, 0], undefined, 0.05);
  k.rbox(0.5, 0.06, 0.44, shade(c, 0.08), [0, 0.98, 0], undefined, 0.025);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.04, 0.32, 0.04, '#35323c', [sx * 0.19, 0, sz * 0.15]);
  quietly(k, () => {
    k.add(new THREE.PlaneGeometry(0.36, 0.3), '#f2e9d6', [0, 0.76, 0.215]);
    k.add(new THREE.PlaneGeometry(0.3, 0.06), '#26242e', [0, 0.84, 0.217]);
    for (const y of [0.7, 0.66, 0.62]) k.add(new THREE.PlaneGeometry(0.26, 0.015), '#8a8a90', [0, y, 0.217]);
    k.add(new THREE.PlaneGeometry(0.08, 0.03), '#d8dadf', [0.14, 0.5, 0.216]);
  });
}

/** A park bench: rounded slats on cast-iron ends with curled arms. */
function bench(k: PropKit) {
  for (let i = 0; i < 3; i++) k.rbox(1.72, 0.06, 0.13, '#a8703f', [0, 0.42, -0.16 + i * 0.16], undefined, 0.02);
  for (let i = 0; i < 2; i++) k.rbox(1.72, 0.13, 0.05, '#a8703f', [0, 0.58 + i * 0.19, -0.29 + i * 0.02], [-0.12, 0, 0], 0.02);
  for (const sx of [-1, 1]) {
    tube(k, [[sx * 0.66, 0, 0.2], [sx * 0.66, 0.42, 0.18], [sx * 0.66, 0.6, 0.18], [sx * 0.66, 0.58, 0.02]], 0.035, '#35323c', 5, 4);
    tube(k, [[sx * 0.66, 0, -0.26], [sx * 0.66, 0.42, -0.24], [sx * 0.66, 0.95, -0.34]], 0.035, '#35323c', 5, 4);
    k.box(0.05, 0.05, 0.46, '#35323c', [sx * 0.66, 0.38, -0.04]);
  }
}

/** A street planter: a wooden box with a rim and feet, full of rounded shrubs with flowers. */
function planter(k: PropKit, v: number) {
  k.rbox(1.3, 0.44, 0.56, '#a5745a', [0, 0.05, 0], undefined, 0.04);
  k.rbox(1.4, 0.08, 0.66, '#c09070', [0, 0.45, 0], undefined, 0.03);
  for (const sx of [-1, 1]) k.box(0.1, 0.05, 0.5, '#7d5642', [sx * 0.55, 0, 0]);
  quietly(k, () => {
    for (let i = 0; i < 4; i++) k.add(new THREE.PlaneGeometry(0.012, 0.36), '#8f6450', [-0.48 + i * 0.32, 0.25, 0.282]);
  });
  const crease = k.crease;
  k.crease = Math.PI;
  for (let i = 0; i < 5; i++) {
    const r = 0.21 + ((i * 7) % 3) * 0.04;
    k.ball([r, r * 0.85, r], i % 2 ? '#7d9a4c' : '#64854a', [-0.5 + i * 0.25, 0.6, ((i * 5) % 3) * 0.1 - 0.1], [i, i * 2, 0], 0, 0.25, i + v);
    k.bud(0.08, pick(['#e07a90', '#f0b04a', '#d9667a'], (v + i * 0.31) % 1), [-0.48 + i * 0.24, 0.82, ((i * 3) % 3) * 0.12 - 0.04], [i, 0, i]);
    k.bud(0.06, '#f6efe0', [-0.4 + i * 0.22, 0.74, 0.18], [0, i, 0]);
  }
  k.crease = crease;
}

export function buildFineProp(k: PropKit, p: PlacedProp): boolean {
  switch (p.kind) {
    case 'car': car(k, p.v); return true;
    case 'lamp': lamp(k); return true;
    case 'signal': signal(k, p.v); return true;
    case 'hydrant': hydrant(k); return true;
    case 'trash-can': trashCan(k); return true;
    case 'newspaper-box': newspaperBox(k, p.v); return true;
    case 'bench': bench(k); return true;
    case 'planter': planter(k, p.v); return true;
    default: return false;
  }
}

/** The street tree close up (`treeGeometry` is the far one): a clumped canopy of soft lumps, a trunk that flares at the root and forks. */
export function fineTree(k: PropKit) {
  const lumps: [V3, V3][] = [
    [[1.25, 1.05, 1.2], [0, 3.15, 0]],
    [[0.95, 0.8, 0.9], [0.8, 2.65, 0.35]],
    [[0.9, 0.78, 0.95], [-0.7, 2.6, -0.3]],
    [[0.8, 0.7, 0.8], [-0.2, 2.75, 0.8]],
    [[0.75, 0.65, 0.7], [0.35, 2.7, -0.75]],
    [[0.72, 0.62, 0.7], [0.1, 3.95, 0.2]],
  ];
  // Colour comes from the instance: the lumps underneath darker, so the canopy has a lit top and a shaded belly. Leaves have no edges.
  const crease = k.crease;
  k.crease = Math.PI;
  lumps.forEach(([size, at], i) => k.ball(size, ['#ffffff', '#dcdcdc', '#d0d0d0', '#d8d8d8', '#e2e2e2', '#f4f4f4'][i]!, at, [i * 0.7, i * 1.3, 0], 1, 0.22, i * 3.1));
  k.crease = crease;
}
export function fineTrunk(k: PropKit, color: string) {
  k.rcyl(0.12, 0.22, 2.4, color, [0, 0, 0], undefined, 8, 0.04);
  k.ball([0.3, 0.12, 0.3], shade(color, -0.04), [0, 0.04, 0], undefined, 0, 0.3, 2);
  tube(k, [[0.02, 1.5, 0], [0.18, 1.95, 0.05], [0.45, 2.35, 0.12]], 0.06, color, 5, 4);
  tube(k, [[-0.02, 1.8, 0], [-0.2, 2.2, -0.08], [-0.42, 2.5, -0.2]], 0.05, color, 5, 4);
  // The tree pit: soil, and the iron grate's frame around it.
  k.box(1.5, 0.02, 1.5, '#5f4638', [0, 0, 0]);
  for (const s of [-1, 1]) {
    k.box(1.56, 0.03, 0.06, '#3a3642', [0, 0, s * 0.75]);
    k.box(0.06, 0.03, 1.56, '#3a3642', [s * 0.75, 0, 0]);
  }
}

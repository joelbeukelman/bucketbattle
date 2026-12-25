import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlacedProp } from '@bb/world';
import { carPaint } from '../palette';
import { buildGardenProp } from './garden-props';
import { buildGreenProp } from './green-props';
import { buildGround } from './grounds';
import { buildShopProp } from './shop-props';

type V3 = [number, number, number];

/** Collects coloured primitives and bakes them into one lit and one glowing mesh: two draws for all props. */
export class PropKit {
  protected lit: THREE.BufferGeometry[] = [];
  private glow: THREE.BufferGeometry[] = [];
  private base = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private c = new THREE.Color();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private s = new THREE.Vector3();

  /** Height of the ground the piece stands on. Faces lying on it are never seen, so `add` leaves them out. */
  private ground = NaN;
  /** The piece stands in a shop window: only seen from the front, so `add` leaves out the backs. */
  backed = false;

  at(x: number, y: number, z: number, facing = 0, scale = 1, grounded = false) {
    this.ground = grounded ? y : NaN;
    this.base.makeRotationY(facing).scale(this.s.setScalar(scale)).setPosition(x, y, z);
    return this;
  }
  add(geo: THREE.BufferGeometry, color: string, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], glow = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    this.m.compose(new THREE.Vector3(...pos), this.q.setFromEuler(this.e.set(...rot)), new THREE.Vector3(1, 1, 1)).premultiply(this.base);
    g.applyMatrix4(this.m);
    g.deleteAttribute('uv');
    g = dropUnseen(g, this.ground, this.backed ? new THREE.Vector3().setFromMatrixColumn(this.base, 2).normalize() : null);
    this.c.set(color);
    if (glow) this.c.multiplyScalar(glow);
    const n = g.attributes.position!.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([this.c.r, this.c.g, this.c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (glow ? this.glow : this.lit).push(g);
    return this;
  }
  box(w: number, h: number, d: number, color: string, pos: V3, rot?: V3, glow?: number) {
    return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, pos, rot, glow);
  }
  cyl(r1: number, r2: number, h: number, color: string, pos: V3, rot?: V3, seg = 8, glow?: number) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, seg).translate(0, h / 2, 0), color, pos, rot, glow);
  }
  blob(r: number, color: string, pos: V3, rot?: V3) {
    return this.add(new THREE.IcosahedronGeometry(r, 0), color, pos, rot);
  }
  /** A blossom: a blob too small for anyone to count its sides. */
  bud(r: number, color: string, pos: V3, rot?: V3) {
    return this.add(new THREE.OctahedronGeometry(r, 0), color, pos, rot);
  }
  /** Vertices added so far that will be in `lit`. */
  get litCount() {
    return this.lit.reduce((n, g) => n + g.attributes.position!.count, 0);
  }
  build() {
    const merge = (list: THREE.BufferGeometry[]) => {
      if (!list.length) return new THREE.BufferGeometry();
      const g = mergeGeometries(list)!;
      list.forEach((x) => x.dispose());
      return g;
    };
    return { lit: merge(this.lit), glow: merge(this.glow) };
  }
}

/** Leave out triangles that face down and lie on (or under) the ground, and those that face away from `front`. */
function dropUnseen(g: THREE.BufferGeometry, ground: number, front: THREE.Vector3 | null): THREE.BufferGeometry {
  const pos = g.attributes.position!;
  const nor = g.attributes.normal!;
  const keep: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const lying = [i, i + 1, i + 2].every((j) => pos.getY(j) < ground + 0.02 && nor.getY(j) < -0.9);
    const behind = front && [i, i + 1, i + 2].every((j) => nor.getX(j) * front.x + nor.getY(j) * front.y + nor.getZ(j) * front.z < -0.95);
    if (!lying && !behind) keep.push(i, i + 1, i + 2);
  }
  if (keep.length === pos.count) return g;
  const out = new THREE.BufferGeometry();
  for (const [name, from] of [['position', pos], ['normal', nor]] as const) {
    const to = new Float32Array(keep.length * 3);
    keep.forEach((j, n) => to.set([from.getX(j), from.getY(j), from.getZ(j)], n * 3));
    out.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  g.dispose();
  return out;
}

const pick = (list: readonly string[], v: number) => list[Math.min(list.length - 1, Math.floor(v * list.length))]!;
const NEON_PINK = '#ff4fa0';
const NEON_CYAN = '#4fe3ff';

/** Things people own or handle are drawn larger, like the people (PEOPLE_SCALE), or they'd look like toys beside them. */
const HANDLED: Partial<Record<PlacedProp['kind'], number>> = { boombox: 1.7, 'tip-bucket': 1.6, 'record-crate': 1.35, 'sandwich-board': 1.35, scarecrow: 1.25, coop: 1.25, wheelbarrow: 1.3, 'picnic-table': 1.2, 'hay-bales': 1.2, 'picnic-blanket': 1.3 };

export function buildProp(k: PropKit, p: PlacedProp) {
  // Things hung on a wall can be seen from below; everything else stands on the road or the pavement.
  k.at(p.x, p.y, p.z, p.facing, HANDLED[p.kind], p.y < 0.35);
  k.backed = p.kind.endsWith('-window');
  if (buildGround(k, p) || buildGreenProp(k, p) || buildShopProp(k, p) || buildGardenProp(k, p)) return;
  const v = p.v;
  switch (p.kind) {
    case 'lamp':
      k.cyl(0.16, 0.2, 0.35, '#3b3a48', [0, 0, 0]);
      k.add(new THREE.CylinderGeometry(0.06, 0.09, 4.3, 6, 1, true), '#3b3a48', [0, 2.45, 0]);
      k.box(0.09, 0.09, 1.3, '#3b3a48', [0, 4.5, 0.55]);
      k.box(0.34, 0.14, 0.62, '#2f2e3a', [0, 4.42, 1.1]);
      k.box(0.24, 0.06, 0.5, '#ffd08a', [0, 4.36, 1.1], undefined, 1.7);
      break;
    case 'signal':
      k.cyl(0.14, 0.18, 0.3, '#3a3f3a', [0, 0, 0]);
      k.cyl(0.06, 0.08, 3.6, '#3a3f3a', [0, 0.2, 0], undefined, 6);
      k.box(0.38, 1.12, 0.3, '#d9a62e', [0, 2.75, 0.1]);
      k.box(0.5, 0.4, 0.14, '#2c2e35', [0, 1.7, 0.1]);
      k.box(0.3, 0.24, 0.05, '#fff3d6', [0, 1.78, 0.18], undefined, 1.1);
      break;
    case 'car': {
      const c = pick(carPaint, v);
      const taxi = c === '#d9a13a';
      k.box(1.78, 0.5, 4.1, c, [0, 0.32, 0]);
      k.box(1.7, 0.16, 4.2, '#4a4650', [0, 0.26, 0]);
      const cabin = new THREE.BoxGeometry(1.6, 0.56, 2.2);
      const pos = cabin.attributes.position!;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setXYZ(i, pos.getX(i) * 0.86, pos.getY(i), pos.getZ(i) * 0.72);
      cabin.computeVertexNormals();
      k.add(cabin, '#33415f', [0, 1.1, -0.2]);
      k.box(1.42, 0.07, 1.62, c, [0, 1.36, -0.2]);
      for (const sx of [-1, 1]) {
        k.box(0.06, 0.52, 0.1, c, [sx * 0.76, 0.84, -0.2]);
        for (const z of [1.28, -1.28]) {
          // Only outward faces ever show, and cars are the costliest thing on the map.
          k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 9, 1, true), '#26242e', [sx * 0.8, 0.36, z], [0, 0, Math.PI / 2]);
          k.add(new THREE.CircleGeometry(0.36, 9), '#26242e', [sx * 0.92, 0.36, z], [0, (sx * Math.PI) / 2, 0]);
          k.add(new THREE.CircleGeometry(0.18, 7), '#b8b4b0', [sx * 0.93, 0.36, z], [0, (sx * Math.PI) / 2, 0]);
        }
        k.add(new THREE.PlaneGeometry(0.36, 0.16), '#fff0c4', [sx * 0.62, 0.62, 2.085], undefined, 1);
        k.add(new THREE.PlaneGeometry(0.36, 0.14), '#c23a35', [sx * 0.62, 0.63, -2.095], [0, Math.PI, 0]);
      }
      if (taxi) {
        k.box(0.7, 0.2, 0.26, '#fff0c4', [0, 1.42, -0.2], undefined, 1.1);
        for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) k.add(new THREE.PlaneGeometry(0.2, 0.12), i % 2 ? '#26242e' : '#f4ead2', [sx * 0.91, 0.68, -0.8 + i * 0.2], [0, (sx * Math.PI) / 2, 0]);
      }
      break;
    }
    case 'hydrant':
      k.cyl(0.15, 0.17, 0.5, '#c0452f', [0, 0, 0]);
      k.cyl(0.08, 0.17, 0.16, '#d95a3c', [0, 0.5, 0]);
      k.cyl(0.07, 0.07, 0.46, '#d9b45a', [0.23, 0.34, 0], [0, 0, Math.PI / 2], 6);
      k.cyl(0.21, 0.21, 0.06, '#8e3325', [0, 0, 0]);
      break;
    case 'trash-can':
      k.cyl(0.3, 0.25, 0.78, '#4e6a58', [0, 0, 0]);
      k.cyl(0.33, 0.33, 0.07, '#3a5244', [0, 0.76, 0]);
      k.cyl(0.22, 0.22, 0.03, '#23222a', [0, 0.82, 0]);
      k.box(0.2, 0.18, 0.14, '#efe6d2', [0.05, 0.8, 0.02], [0.4, 0.3, 0.2]);
      break;
    case 'newspaper-box': {
      const c = pick(['#2f6fa8', '#c8443a', '#d99a2b'], v);
      k.box(0.46, 0.7, 0.4, c, [0, 0.32, 0]);
      k.box(0.36, 0.32, 0.04, '#f2e9d6', [0, 0.56, 0.2]);
      for (const sx of [-1, 1]) k.box(0.05, 0.34, 0.3, '#35323c', [sx * 0.18, 0, 0]);
      break;
    }
    case 'planter':
      k.box(1.3, 0.44, 0.56, '#a5745a', [0, 0, 0]);
      k.box(1.38, 0.08, 0.64, '#c09070', [0, 0.4, 0]);
      for (let i = 0; i < 5; i++) {
        k.blob(0.2 + ((i * 7) % 3) * 0.04, i % 2 ? '#7d9a4c' : '#64854a', [-0.5 + i * 0.25, 0.6, ((i * 5) % 3) * 0.1 - 0.1], [i, i * 2, 0]);
        k.bud(0.1, pick(['#e07a90', '#f0b04a', '#d9667a'], (v + i * 0.31) % 1), [-0.48 + i * 0.24, 0.8, ((i * 3) % 3) * 0.12 - 0.08], [i, 0, i]);
      }
      break;
    case 'bench':
      for (let i = 0; i < 3; i++) k.box(1.7, 0.06, 0.13, '#a8703f', [0, 0.42, -0.16 + i * 0.16]);
      for (let i = 0; i < 2; i++) k.box(1.7, 0.13, 0.05, '#a8703f', [0, 0.6 + i * 0.19, -0.27]);
      for (const sx of [-1, 1]) k.box(0.07, 0.84, 0.44, '#35323c', [sx * 0.66, 0, -0.06]);
      break;
    case 'rug': {
      // Hand-made (W9): warm, saturated, slightly irregular stripes with a fringe.
      const stripes = ['#8f2f3f', '#d9862f', '#f0c75a', '#2f7a72', '#f0c75a', '#d9862f', '#8f2f3f'];
      stripes.forEach((c, i) => k.box(2.5 - (i % 2) * 0.05, 0.03, 0.29, c, [0, 0, -0.87 + i * 0.29]));
      for (let i = 0; i < 12; i++) for (const sx of [-1, 1]) if (i % 2) k.box(0.14, 0.02, 0.05, '#f2e4c4', [sx * 1.3, 0, -0.9 + i * 0.165]);
      break;
    }
    case 'tip-bucket':
      k.cyl(0.17, 0.13, 0.28, '#e3492f', [0, 0, 0], undefined, 10);
      k.cyl(0.18, 0.18, 0.04, '#b93a24', [0, 0.26, 0], undefined, 10);
      k.cyl(0.14, 0.14, 0.02, '#8aa86a', [0, 0.3, 0]);
      for (let i = 0; i < 6; i++) k.box(0.13, 0.015, 0.07, i % 3 ? '#9dbb7a' : '#e8c55a', [Math.sin(i * 2.4) * 0.07, 0.32 + i * 0.012, Math.cos(i * 2.4) * 0.07], [0.3, i, 0.2]);
      for (let i = 0; i < 4; i++) k.cyl(0.035, 0.035, 0.012, '#e8c55a', [0.25 + (i % 2) * 0.09, 0, -0.1 + i * 0.09], undefined, 7);
      break;
    case 'record-crate': {
      k.box(0.62, 0.05, 0.46, '#a8703f', [0, 0, 0]);
      for (const z of [-0.22, 0.22]) for (const y of [0.06, 0.24]) k.box(0.62, 0.13, 0.03, '#b98048', [0, y, z]);
      for (const x of [-0.3, 0.3]) k.box(0.03, 0.38, 0.46, '#9a6438', [x, 0, 0]);
      const sleeves = ['#d9667a', '#f0c75a', '#3f8f8a', '#efe6d2', '#7a5aa0', '#e07a3a', '#3d5f9a', '#c8443a'];
      for (let i = 0; i < 9; i++) k.box(0.035, 0.42, 0.4, sleeves[(i + Math.floor(v * 8)) % 8]!, [-0.24 + i * 0.06, 0.06, 0], [0, 0, -0.1 + ((i * 5) % 4) * 0.03]);
      break;
    }
    case 'sandwich-board':
      for (const s of [-1, 1]) {
        k.box(0.62, 0.95, 0.04, '#c98a4a', [0, 0, s * 0.2], [-s * 0.2, 0, 0]);
        k.box(0.52, 0.8, 0.045, '#2e3a3a', [0, 0.08, s * 0.193], [-s * 0.2, 0, 0]);
      }
      [0.62, 0.48, 0.34, 0.24].forEach((y, i) => k.box([0.36, 0.42, 0.26, 0.36][i]!, 0.05, 0.02, ['#f0c75a', '#f2e9d6', '#d9667a', '#f2e9d6'][i]!, [0, y, 0.24 - y * 0.2], [-0.2, 0, 0]));
      break;
    case 'boombox':
      k.box(0.62, 0.34, 0.2, '#35394a', [0, 0, 0]);
      for (const sx of [-1, 1]) {
        k.cyl(0.12, 0.12, 0.03, '#c8ccd4', [sx * 0.19, 0.17, 0.1], [Math.PI / 2, 0, 0], 10);
        k.cyl(0.08, 0.08, 0.04, '#26242e', [sx * 0.19, 0.17, 0.105], [Math.PI / 2, 0, 0], 10);
        k.box(0.03, 0.12, 0.03, '#c8ccd4', [sx * 0.22, 0.34, 0]);
      }
      k.box(0.5, 0.03, 0.03, '#c8ccd4', [0, 0.45, 0]);
      k.box(0.12, 0.05, 0.02, NEON_CYAN, [0, 0.25, 0.1], undefined, 1.8);
      break;
    case 'neon-record': {
      const ring = (r: number, t: number, c: string, g: number) => k.add(new THREE.TorusGeometry(r, t, 4, 20), c, [0, 0, 0.36], undefined, g);
      k.cyl(1.15, 1.15, 0.12, '#2a2436', [0, 0, 0.2], [Math.PI / 2, 0, 0], 20);
      ring(1.08, 0.05, NEON_PINK, 2.4);
      ring(0.72, 0.022, '#7a5a9a', 1);
      ring(0.55, 0.022, '#7a5a9a', 1);
      k.cyl(0.34, 0.34, 0.05, '#f0b04a', [0, 0, 0.32], [Math.PI / 2, 0, 0], 12, 1.1);
      k.cyl(0.07, 0.07, 0.08, '#2a2436', [0, 0, 0.33], [Math.PI / 2, 0, 0], 8);
      k.box(0.07, 1.15, 0.06, NEON_CYAN, [0.98, 0.1, 0.42], [0, 0, 0.62], 2.2);
      break;
    }
    case 'string-lights': {
      const [sx, sy, sz] = p.span ?? [4, 0, 0];
      const n = Math.max(6, Math.round(Math.hypot(sx, sz) / 0.5));
      const bulbs = ['#ffcf7a', '#ff9a5a', '#ffe0a0'];
      const at = (t: number): V3 => [sx * t, sy * t - Math.sin(Math.PI * t) * 0.6, sz * t];
      for (let i = 0; i < n; i++) {
        const a = new THREE.Vector3(...at(i / n));
        const b = new THREE.Vector3(...at((i + 1) / n));
        const len = a.distanceTo(b);
        const wire = new THREE.CylinderGeometry(0.015, 0.015, len, 3).translate(0, len / 2, 0);
        wire.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
        k.add(wire, '#35323c', [a.x, a.y, a.z]);
        if (i) k.add(new THREE.IcosahedronGeometry(0.085, 0), bulbs[i % 3]!, [a.x, a.y - 0.1, a.z], undefined, 2);
      }
      break;
    }
    case 'steam-grate':
      k.cyl(0.55, 0.55, 0.02, '#3a3842', [0, -0.13, 0], undefined, 14);
      for (let i = -3; i <= 3; i++) k.box(0.05, 0.012, 0.9 - Math.abs(i) * 0.09, '#77717a', [i * 0.13, -0.11, 0]);
      break;
    case 'manhole':
      // Flat pieces: the rest of it is under the road.
      k.add(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2), '#4c4a50', [0, -0.13, 0]);
      k.add(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), '#67656a', [0, -0.124, 0]);
      for (let i = -2; i <= 2; i++) k.add(new THREE.PlaneGeometry(0.6 - Math.abs(i) * 0.12, 0.045).rotateX(-Math.PI / 2), '#4c4a50', [0, -0.118, i * 0.13]);
      break;
    case 'chalk-notes': {
      // Hand-drawn chalk notes on the pavement: the street already belongs to the drummer (W9).
      const note = (x: number, z: number, c: string, r: number, s: number) => {
        const cos = Math.cos(r) * s;
        const sin = Math.sin(r) * s;
        k.add(new THREE.CylinderGeometry(0.16 * s, 0.16 * s, 0.01, 9), c, [x, 0.008, z]);
        k.box(0.055 * s, 0.01, 0.62 * s, c, [x + 0.13 * cos - 0.3 * sin, 0.004, z - 0.13 * sin - 0.3 * cos], [0, r, 0]);
        k.box(0.3 * s, 0.01, 0.07 * s, c, [x + 0.26 * cos - 0.58 * sin, 0.004, z - 0.26 * sin - 0.58 * cos], [0, r, 0]);
      };
      note(0, 0, '#f6f0dc', 0.2, 1);
      note(0.9, 0.35, '#ffb3c7', -0.3, 0.85);
      note(1.7, -0.1, '#ffe08a', 0.5, 1.05);
      note(2.6, 0.4, '#a5e0dc', 0, 0.8);
      break;
    }
  }
}

/** Three-lump street tree with its trunk, ~1 m canopy radius at scale 1. Colour comes from the instance. */
export function treeGeometry() {
  const k = new PropKit();
  k.blob(1.25, '#ffffff', [0, 3.1, 0], [0.4, 0.2, 0]);
  k.blob(0.95, '#e4e4e4', [0.75, 2.6, 0.35], [1, 0.5, 0.2]);
  k.blob(0.9, '#d4d4d4', [-0.65, 2.55, -0.3], [0.2, 1.4, 0.5]);
  k.blob(0.7, '#f4f4f4', [0.1, 3.95, 0.2], [0.8, 0.3, 1]);
  return k.build().lit;
}
export function trunkGeometry(color: string) {
  const k = new PropKit();
  k.cyl(0.12, 0.2, 2.4, color, [0, 0, 0], undefined, 5);
  k.cyl(0.06, 0.08, 1, color, [0.05, 1.7, 0.02], [0.2, 0, -0.6], 4);
  k.box(1.5, 0.02, 1.5, '#5f4638', [0, 0, 0]);
  return k.build().lit;
}
/** Water tank on legs, 1 × 1 × 1 so the roof prop's size scales it. */
export function tankGeometry() {
  const k = new PropKit();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.box(0.07, 0.34, 0.07, '#4a4048', [x * 0.32, 0, z * 0.32]);
  // Open tubes: the roof closes the top, and nobody sees a tank from below.
  const tube = (r: number, h: number, color: string, y: number) => k.add(new THREE.CylinderGeometry(r, r, h, 10, 1, true), color, [0, y + h / 2, 0]);
  tube(0.48, 0.46, '#a5724c', 0.32);
  for (const y of [0.4, 0.6]) tube(0.495, 0.02, '#4a4048', y);
  k.add(new THREE.ConeGeometry(0.54, 0.2, 10), '#6d5a5c', [0, 0.88, 0]);
  return k.build().lit;
}
export function acGeometry() {
  const k = new PropKit();
  k.box(1, 0.86, 1, '#c4bfb8', [0, 0.06, 0]);
  k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 10, 1, true), '#4a4854', [0, 0.95, 0]);
  k.add(new THREE.CircleGeometry(0.36, 10).rotateX(-Math.PI / 2), '#4a4854', [0, 0.98, 0]);
  k.box(1.01, 0.1, 0.7, '#8f8a88', [0, 0.35, 0]);
  return k.build().lit;
}

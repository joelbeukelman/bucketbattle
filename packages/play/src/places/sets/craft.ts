import * as THREE from 'three';
import { PropKit } from '../../scene/props';

type V3 = [number, number, number];
/** Cut, not perfect: how much edges are taken off, how far each facet strays in value, and how worn the edges are. */
export interface Hand {
  edge: number;
  facet: number;
  wear: number;
}
/** People's rooms look made by hand; the Constant's do not (W9). */
export const HANDMADE: Hand = { edge: 1, facet: 1, wear: 1 };
export const MACHINE_MADE: Hand = { edge: 0.6, facet: 0, wear: 0.25 };

/** Colours that are metal: their facets catch the room, some light, some dark. */
const METAL = new Set(['#c3c9ce', '#c9ced6', '#dfe4ea', '#aeb6bf', '#8e9aa6', '#e6b64a', '#c9953a']);
/** What colour goes missing in a shadow: they are violet, never grey (F1). */
const SHADE = new THREE.Color(0.62, 0.56, 0.74);

const hash = (...n: number[]) => {
  const s = Math.sin(n.reduce((a, v, i) => a + Math.round(v * 200) * (12.9898 + i * 65.233), 1.7)) * 43758.5453;
  return s - Math.floor(s);
};

/** A box with its edges cut off, standing on y = 0: 44 triangles. The cut facets come last. */
function cutBox(w: number, h: number, d: number, b: number) {
  const [x, y, z] = [w / 2, h / 2, d / 2];
  const out: number[] = [];
  const v = (sx: number, sy: number, sz: number, flat: 0 | 1 | 2): V3 => [sx * (x - (flat === 0 ? 0 : b)), sy * (y - (flat === 1 ? 0 : b)) + y, sz * (z - (flat === 2 ? 0 : b))];
  const middle = new THREE.Vector3(0, y, 0);
  const [A, B, C, N, M] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const tri = (a: V3, b2: V3, c: V3) => {
    A.set(...a), B.set(...b2), C.set(...c);
    N.crossVectors(B.clone().sub(A), C.clone().sub(A));
    M.copy(A).add(B).add(C).divideScalar(3).sub(middle);
    out.push(...a, ...(N.dot(M) > 0 ? [...b2, ...c] : [...c, ...b2]));
  };
  const quad = (a: V3, b2: V3, c: V3, e: V3) => (tri(a, b2, c), tri(a, c, e));
  const S = [-1, 1] as const;
  for (const s of S) {
    quad(v(s, -1, -1, 0), v(s, 1, -1, 0), v(s, 1, 1, 0), v(s, -1, 1, 0));
    quad(v(-1, s, -1, 1), v(1, s, -1, 1), v(1, s, 1, 1), v(-1, s, 1, 1));
    quad(v(-1, -1, s, 2), v(1, -1, s, 2), v(1, 1, s, 2), v(-1, 1, s, 2));
  }
  for (const s of S)
    for (const t of S) {
      quad(v(s, t, -1, 0), v(s, t, 1, 0), v(s, t, 1, 1), v(s, t, -1, 1));
      quad(v(s, -1, t, 0), v(s, 1, t, 0), v(s, 1, t, 2), v(s, -1, t, 2));
      quad(v(-1, s, t, 1), v(1, s, t, 1), v(1, s, t, 2), v(-1, s, t, 2));
      for (const u of S) tri(v(s, t, u, 0), v(s, t, u, 1), v(s, t, u, 2));
    }
  return bare(out);
}
/** A cylinder with its two rims cut off, standing on y = 0. The rims come last. */
function cutCylinder(r1: number, r2: number, h: number, seg: number, b: number) {
  const rings: [r: number, y: number][] = [[r2 - b, 0], [r2, b], [r1, h - b], [r1 - b, h]];
  const at = ([r, y]: [number, number], i: number): V3 => [Math.sin((i / seg) * Math.PI * 2) * r, y, Math.cos((i / seg) * Math.PI * 2) * r];
  const [sides, rims]: number[][] = [[], []];
  for (let i = 0; i < seg; i++) {
    for (const [n, list] of [[1, sides], [0, rims], [2, rims]] as const) {
      const [a, c, e, f] = [at(rings[n]!, i), at(rings[n]!, i + 1), at(rings[n + 1]!, i + 1), at(rings[n + 1]!, i)];
      list!.push(...a, ...c, ...e, ...a, ...e, ...f);
    }
    sides!.push(...at([0, 0], 0), ...at(rings[0]!, i + 1), ...at(rings[0]!, i), ...at([0, h], 0), ...at(rings[3]!, i), ...at(rings[3]!, i + 1));
  }
  return bare([...sides!, ...rims!]);
}
function bare(points: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * The room's own prop kit, at the cast's level of finish (C7, F1, F3): edges cut and a little worn, a slight change of value on every facet,
 * and a violet shadow baked in where things meet the floor.
 */
export class RoomKit extends PropKit {
  constructor(private hand: Hand = HANDMADE, /** Standing in a room: shadows gather on the floor. Off for something on a shelf. */ private floor = true) {
    super();
  }
  override box(w: number, h: number, d: number, color: string, pos: V3, rot?: V3, glow?: number) {
    const thin = Math.min(w, h, d);
    const b = Math.min(0.022, thin * 0.24) * this.hand.edge;
    if (glow || b < 0.005) return super.box(w, h, d, color, pos, rot, glow);
    return this.finish(cutBox(w, h, d, b), color, pos, rot, 36);
  }
  override cyl(r1: number, r2: number, h: number, color: string, pos: V3, rot?: V3, seg = 8, glow?: number) {
    const b = Math.min(0.018, Math.min(r1, r2, h) * 0.24) * this.hand.edge;
    if (glow || b < 0.004) return super.cyl(r1, r2, h, color, pos, rot, seg, glow);
    return this.finish(cutCylinder(r1, r2, h, seg, b), color, pos, rot, seg * 12);
  }
  /** Something soft: a towel, washing, a bun. No two alike. */
  override blob(r: number, color: string, pos: V3, rot?: V3) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const k = 0.86 + 0.26 * hash(p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r, pos[0] + pos[1]);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return this.add(g, color, pos, rot);
  }
  override add(geo: THREE.BufferGeometry, color: string, pos?: V3, rot?: V3, glow = 0) {
    return glow ? super.add(geo, color, pos, rot, glow) : this.finish(geo, color, pos, rot);
  }
  /** One big plane cut into a few facets, lighter in the middle and darker into the corners. Drawn as given: x right, y up, facing +z. */
  sheet(w: number, h: number, color: string, pos: V3, rot?: V3, cells = 0.9) {
    return this.finish(new THREE.PlaneGeometry(w, h, Math.max(4, Math.round(w / cells)), Math.max(4, Math.round(h / cells))), color, pos, rot, Infinity, { w, h });
  }

  /** `cut`: from which vertex on the facets are cut edges. */
  private finish(geo: THREE.BufferGeometry, color: string, pos?: V3, rot?: V3, cut = Infinity, sheet?: { w: number; h: number }) {
    const local = geo.index ? geo.toNonIndexed() : geo;
    if (local !== geo) geo.dispose();
    const from = local.attributes.position!.clone();
    super.add(local, color, pos, rot);
    const g = this.lit[this.lit.length - 1]!;
    const [p, n, c] = [g.attributes.position!, g.attributes.normal!, g.attributes.color!];
    const { facet, wear } = this.hand;
    const metal = METAL.has(color);
    const piece = (hash(...(pos ?? [0]), 3) - 0.5) * 0.05 * facet;
    for (let i = 0; i < p.count; i += 3) {
      const mid = [0, 1, 2].map((a) => (p.getComponent(i, a) + p.getComponent(i + 1, a) + p.getComponent(i + 2, a)) / 3) as V3;
      const [nx, ny, nz] = [n.getX(i), n.getY(i), n.getZ(i)];
      // Two triangles of one flat side share a value, or every side would show its diagonal.
      let k = 1 + piece + (hash(nx, ny, nz, sheet ? mid[0] : 0, sheet ? mid[1] : 0) - 0.5) * (sheet ? 0.025 : 0.07) * facet;
      if (metal) k *= 0.84 + 0.36 * Math.abs(Math.sin(nx * 4.2 + ny * 5.1 + nz * 1.3 + mid[1] * 2));
      if (i >= cut) k *= 1 + 0.16 * wear;
      for (let j = i; j < i + 3; j++) {
        let dark = 0;
        if (sheet) {
          const [u, v] = [Math.min(1, (sheet.w / 2 - Math.abs(from.getX(j))) / 1.1), Math.min(1, (sheet.h / 2 - Math.abs(from.getY(j))) / 1.3)];
          dark = 0.34 * (1 - u) ** 2 + 0.3 * (1 - v) ** 2;
        } else if (this.floor) dark = 0.4 * Math.exp(-Math.max(0, p.getY(j)) / 0.16) * (Math.abs(ny) > 0.9 && mid[1] < 0.02 ? 0 : 1);
        const mix = (channel: number, shade: number) => channel * k * (1 - dark * (1 - shade));
        c.setXYZ(j, mix(c.getX(j), SHADE.r), mix(c.getY(j), SHADE.g), mix(c.getZ(j), SHADE.b));
      }
    }
    return this;
  }
}

import * as THREE from 'three';

/**
 * Building blocks for every character. Shapes are drawn as profiles and lofts; `smoothNormals` then shades
 * them soft (C7, 2026-12-26: soft, rounded 3D, not hard facets), keeping only the sharp edges a real object has.
 */

export type Anchor = 'bottom' | 'center' | 'top';

function anchorY(geo: THREE.BufferGeometry, h: number, anchor: Anchor) {
  if (anchor === 'bottom') geo.translate(0, h / 2, 0);
  if (anchor === 'top') geo.translate(0, -h / 2, 0);
  return geo;
}

/** Box with optional taper: top face scaled by (taperX, taperZ). */
export function box(w: number, h: number, d: number, opts: { anchor?: Anchor; taperX?: number; taperZ?: number } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const { taperX = 1, taperZ = 1 } = opts;
  if (taperX !== 1 || taperZ !== 1) {
    const p = geo.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * taperX, p.getY(i), p.getZ(i) * taperZ);
    }
  }
  return anchorY(geo, h, opts.anchor ?? 'center');
}

/** Low-segment cylinder; along Y. */
export function cyl(rTop: number, rBottom: number, h: number, opts: { anchor?: Anchor; segments?: number; open?: boolean } = {}) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, h, opts.segments ?? 7, 1, opts.open ?? false);
  return anchorY(geo, h, opts.anchor ?? 'center');
}

/** One cross-section of a loft: a superellipse at height `y`. */
export interface Ring {
  y: number;
  rx: number;
  rz?: number;
  x?: number;
  z?: number;
  /** 2 = round, 3-4 = boxy with cut corners. */
  n?: number;
}
export interface Facet {
  row: number;
  col: number;
  /** Angle around Y: 0 = front (+Z), +PI/2 = +X (character's left). */
  a: number;
  y: number;
  /** 0-1 up the loft, by row. */
  v: number;
  /** Centre of the facet, for painting panels by position. */
  x: number;
  z: number;
}
export interface LoftOpts {
  segments?: number;
  /** Resample to this many evenly spaced rows (for patterns). */
  rows?: number;
  capTop?: boolean;
  capBottom?: boolean;
  /** Half-angle left open at the front (jackets). Edges fold inwards so cloth has thickness. */
  gap?: number;
  jitter?: number;
  seed?: number;
  shape?: (p: THREE.Vector3, a: number, row: number, col: number) => void;
  /** Colour per facet; becomes vertex colours. */
  paint?: (f: Facet) => string;
}

/** Whether the model being built is the close-up (battle) one; `buildCharacter` sets it for the length of a build. */
export const detail = { close: true };

/** How much of a loft's `jitter` is kept (C7, 2026-12-26). */
const JITTER = 0.3;

const superR = (a: number, n: number) => (Math.abs(Math.sin(a)) ** n + Math.abs(Math.cos(a)) ** n) ** (-1 / n);

export function ringAt(rings: Ring[], y: number): Required<Ring> {
  let i = rings.findIndex((r) => r.y >= y);
  if (i < 0) i = rings.length - 1;
  const b = rings[i]!;
  const a = rings[Math.max(0, i - 1)]!;
  const t = b.y === a.y ? 1 : THREE.MathUtils.clamp((y - a.y) / (b.y - a.y), 0, 1);
  const l = (p: number, q: number) => p + (q - p) * t;
  return { y, rx: l(a.rx, b.rx), rz: l(a.rz ?? a.rx, b.rz ?? b.rx), x: l(a.x ?? 0, b.x ?? 0), z: l(a.z ?? 0, b.z ?? 0), n: l(a.n ?? 2, b.n ?? 2) };
}

/**
 * The main modelling tool: skin a stack of cross-sections (bottom to top) with flat facets.
 * Heads, garments, limbs, shoes and hats are all lofts, so silhouettes are drawn as profiles.
 */
export function loft(input: Ring[], o: LoftOpts = {}): THREE.BufferGeometry {
  const seg = o.segments ?? 10;
  let rings = input;
  if (o.rows) {
    const y0 = input[0]!.y;
    const y1 = input[input.length - 1]!.y;
    rings = Array.from({ length: o.rows + 1 }, (_, i) => ringAt(input, y0 + ((y1 - y0) * i) / o.rows!));
  }
  const cols: { a: number; k: number }[] = [];
  if (o.gap) {
    const span = Math.PI * 2 - o.gap * 2;
    cols.push({ a: o.gap, k: 0.86 });
    for (let c = 0; c <= seg; c++) cols.push({ a: o.gap + (span * c) / seg, k: 1 });
    cols.push({ a: Math.PI * 2 - o.gap, k: 0.86 });
  } else for (let c = 0; c <= seg; c++) cols.push({ a: ((c % seg) - 0.5) * ((Math.PI * 2) / seg), k: 1 });

  const pts = rings.map((r, row) =>
    cols.map(({ a, k }, col) => {
      const rad = superR(a, r.n ?? 2) * k;
      const p = new THREE.Vector3((r.x ?? 0) + Math.sin(a) * rad * r.rx, r.y, (r.z ?? 0) + Math.cos(a) * rad * (r.rz ?? r.rx));
      if (o.jitter) {
        // Kept to a trace: with soft shading, the old hand-cut wobble reads as lumps.
        const c = o.gap ? col : col % seg;
        p.x += (hash3(row, c, 1, o.seed ?? 1) - 0.5) * o.jitter * JITTER * r.rx;
        p.z += (hash3(row, c, 2, o.seed ?? 1) - 0.5) * o.jitter * JITTER * r.rx;
      }
      o.shape?.(p, a, row, col);
      return p;
    }),
  );
  const pos: number[] = [];
  const col: number[] = [];
  const colour = new THREE.Color();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, f: Facet) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    if (o.paint) {
      colour.set(o.paint(f));
      for (let i = 0; i < 3; i++) col.push(colour.r, colour.g, colour.b);
    }
  };
  const last = rings.length - 1;
  for (let r = 0; r < last; r++) {
    for (let c = 0; c < cols.length - 1; c++) {
      const [bl, br, tl, tr] = [pts[r]![c]!, pts[r]![c + 1]!, pts[r + 1]![c]!, pts[r + 1]![c + 1]!];
      const mid = o.gap ? (cols[c]!.a + cols[c + 1]!.a) / 2 : (c / seg) * Math.PI * 2;
      const f = { row: r, col: c, a: mid > Math.PI ? mid - Math.PI * 2 : mid, y: (rings[r]!.y + rings[r + 1]!.y) / 2, v: (r + 0.5) / last, x: (bl.x + br.x + tl.x + tr.x) / 4, z: (bl.z + br.z + tl.z + tr.z) / 4 };
      if ((r + c) % 2) {
        tri(bl, br, tr, f);
        tri(bl, tr, tl, f);
      } else {
        tri(bl, br, tl, f);
        tri(br, tr, tl, f);
      }
    }
  }
  const cap = (row: number, up: boolean) => {
    const ring = pts[row]!;
    const mid = ring.slice(0, -1).reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(ring.length - 1);
    for (let c = 0; c < ring.length - 1; c++) {
      const f = { row: up ? last - 1 : 0, col: c, a: (c / seg) * Math.PI * 2, y: mid.y, v: up ? 1 : 0, x: mid.x, z: mid.z };
      if (up) tri(ring[c]!, ring[c + 1]!, mid, f);
      else tri(ring[c + 1]!, ring[c]!, mid, f);
    }
  };
  if (o.capTop ?? true) cap(last, true);
  if (o.capBottom ?? true) cap(0, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (o.paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Convex polygon (counter-clockwise, XY) raised towards +Z with a bevelled edge: eyes, badges, lettering. `sink` runs the sides back into a curved surface. */
export function plate(points: [number, number][], depth: number, bevel = 0.9, sink = 0): THREE.BufferGeometry {
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length;
  const pos: number[] = [];
  const top = points.map(([x, y]) => [cx + (x - cx) * bevel, cy + (y - cy) * bevel] as const);
  // Close up, a shoulder between the side and the top, so the edge rolls over instead of breaking (2026-12-26).
  const k = detail.close ? 1 - (1 - bevel) * 0.3 : 1;
  const zs = depth - Math.min(depth + sink, Math.max(depth, 0) * 1.6) * 0.18;
  const mid = points.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as const);
  const quad = (p: readonly number[], q: readonly number[], pz: number, b: readonly number[], a: readonly number[], tz: number) =>
    pos.push(p[0]!, p[1]!, pz, q[0]!, q[1]!, pz, b[0]!, b[1]!, tz, p[0]!, p[1]!, pz, b[0]!, b[1]!, tz, a[0]!, a[1]!, tz);
  points.forEach((p, i) => {
    const j = (i + 1) % points.length;
    if (detail.close) {
      quad(p, points[j]!, -sink, mid[j]!, mid[i]!, zs);
      quad(mid[i]!, mid[j]!, zs, top[j]!, top[i]!, depth);
    } else quad(p, points[j]!, -sink, top[j]!, top[i]!, depth);
    const [a, b] = [top[i]!, top[j]!];
    pos.push(a[0], a[1], depth, b[0], b[1], depth, cx, cy, depth);
  });
  const g = flat(pos);
  g.userData.crease = (80 * Math.PI) / 180;
  return g;
}

function flat(pos: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The same outline as one flat face: painted-on features of the street rendition. */
export function decal(points: [number, number][], z = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 1; i < points.length - 1; i++) for (const [x, y] of [points[0]!, points[i]!, points[i + 1]!]) pos.push(x, y, z);
  return flat(pos);
}

/** Drop the points of a profile that barely change its outline (street rendition). */
export function simplify<T>(items: T[], at: (item: T) => [number, number], slack: number): T[] {
  const out = [...items];
  for (let i = out.length - 2; i > 0; i--) {
    const [a, b, c] = [at(out[i - 1]!), at(out[i]!), at(out[i + 1]!)];
    const flat = a[1] + ((c[1] - a[1]) * (b[0] - a[0])) / Math.max(1e-6, c[0] - a[0]);
    if (Math.abs(flat - b[1]) < slack * Math.abs(b[1])) out.splice(i, 1);
  }
  return out;
}

/** Ellipse outline for `plate`, optionally cut flat at `top` / `bottom` (in units of ry): lidded eyes. */
export function disc(rx: number, ry: number, segments = 12, top = 1, bottom = -1): [number, number][] {
  const out: [number, number][] = [];
  const a0 = Math.asin(THREE.MathUtils.clamp(top, -1, 1));
  const a1 = Math.asin(THREE.MathUtils.clamp(bottom, -1, 1));
  const half = Math.max(2, Math.round(segments / 2));
  for (let i = 0; i <= half; i++) {
    const a = Math.PI - a0 + ((a0 - a1) * i) / half;
    out.push([Math.cos(a) * rx, Math.sin(a) * ry]);
  }
  for (let i = 0; i <= half; i++) {
    const a = a1 + ((a0 - a1) * i) / half;
    out.push([Math.cos(a) * rx, Math.sin(a) * ry]);
  }
  return out.filter((p, i) => {
    const q = out[(i + 1) % out.length]!;
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5;
  });
}

/** Rounded rectangle outline for `plate`. */
export function rect(w: number, h: number, cut = 0.12): [number, number][] {
  const [x, y, c] = [w / 2, h / 2, Math.min(w, h) * cut];
  return [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]];
}

/** Irregular colour patches lying on a round sleeve or sock: `at(angle, y)` gives the cloth surface. */
export function patches(at: (a: number, y: number) => THREE.Vector3, cells: { a: number; y: number; ra: number; ry: number; roll: number }[], seed = 1): THREE.BufferGeometry {
  const pos: number[] = [];
  cells.forEach((c, i) => {
    const n = 4 + Math.floor(hash3(i, 1, 3, seed) * 2);
    const ring = Array.from({ length: n }, (_, k) => {
      const t = ((k + (hash3(i, k, 5, seed) - 0.5) * 0.5) / n) * Math.PI * 2;
      const r = 0.8 + hash3(i, k, 9, seed) * 0.35;
      const [u, v] = [Math.cos(t) * r, Math.sin(t) * r * 0.62];
      return at(c.a + (u * Math.cos(c.roll) - v * Math.sin(c.roll)) * c.ra, c.y + (u * Math.sin(c.roll) + v * Math.cos(c.roll)) * c.ry);
    });
    const mid = at(c.a, c.y);
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % n]!;
      pos.push(p.x, p.y, p.z, q.x, q.y, q.z, mid.x, mid.y, mid.z);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** One flat-ish polygon through points in space, fanned from the first: crests cut to fit a surface. */
export function facets(points: THREE.Vector3[]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 1; i < points.length - 1; i++) for (const p of [points[0]!, points[i]!, points[i + 1]!]) pos.push(p.x, p.y, p.z);
  return flat(pos);
}

/** Flat strap through points: suspenders, sashes, zips. `out` gives the outward direction at each point. */
export function ribbon(points: THREE.Vector3[], out: THREE.Vector3[], width: number, thick: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const frames = points.map((p, i) => {
    const along = points[Math.min(i + 1, points.length - 1)]!.clone().sub(points[Math.max(0, i - 1)]!).normalize();
    const n = out[i]!.clone().normalize();
    const s = along.clone().cross(n).normalize().multiplyScalar(width / 2);
    const up = p.clone().addScaledVector(n, thick);
    return [p.clone().sub(s), up.clone().sub(s), up.clone().add(s), p.clone().add(s)];
  });
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z);
  };
  for (let i = 0; i < frames.length - 1; i++) {
    const [f, g] = [frames[i]!, frames[i + 1]!];
    for (let k = 0; k < 3; k++) quad(f[k]!, f[k + 1]!, g[k + 1]!, g[k]!);
  }
  return flat(pos);
}

/** Faceted blob (icosahedron) scaled to radii, optionally jittered and shaped. */
export function lump(rx: number, ry: number, rz: number, opts: { detail?: number; jitter?: number; seed?: number; shape?: (v: THREE.Vector3) => void } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, opts.detail ?? 1);
  const p = geo.attributes.position!;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (opts.jitter) {
      // Jitter keyed by position so the shared corners of neighbouring faces move together.
      const n = hash3(v.x, v.y, v.z, opts.seed ?? 1);
      v.multiplyScalar(1 + (n - 0.5) * opts.jitter);
    }
    v.set(v.x * rx, v.y * ry, v.z * rz);
    opts.shape?.(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Upper part of a sphere (caps, domes, hair shells). */
export function dome(rx: number, ry: number, rz: number, fraction = 0.5, segments = 8) {
  const geo = new THREE.SphereGeometry(1, segments, Math.max(3, Math.round(segments * 0.6)), 0, Math.PI * 2, 0, Math.PI * fraction);
  geo.scale(rx, ry, rz);
  return geo;
}

export function torus(r: number, tube: number, opts: { radial?: number; tubular?: number; arc?: number } = {}) {
  return new THREE.TorusGeometry(r, tube, opts.radial ?? 4, opts.tubular ?? 10, opts.arc ?? Math.PI * 2);
}

function hash3(x: number, y: number, z: number, seed: number) {
  const q = (n: number) => Math.round(n * 1000);
  let h = (q(x) * 73856093) ^ (q(y) * 19349663) ^ (q(z) * 83492791) ^ (seed * 2654435761);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Deterministic PRNG for part details (patch placement, camo blotches). */
export function rng(seed: string | number) {
  let a = typeof seed === 'number' ? seed : [...seed].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Soft shading for a list of triangles: every corner takes the area-weighted average of the faces that meet there, unless the
 * faces fold by more than `crease` (radians), so a sole, a brim or a cuff keeps its edge while a cheek or a sleeve turns round.
 * Points are matched by position, to a tenth of a millimetre, so separate parts that only touch don't share normals by accident
 * unless they are in the same geometry.
 */
export function smoothNormals(g: THREE.BufferGeometry, crease = (58 * Math.PI) / 180): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const n = p.count;
  const faces = new Float32Array((n / 3) * 3);
  const units = new Float32Array((n / 3) * 3);
  const [a, b, c, e1, e2] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const key = (i: number) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  const at = new Map<string, number[]>();
  for (let f = 0; f < n / 3; f++) {
    a.fromBufferAttribute(p, f * 3);
    b.fromBufferAttribute(p, f * 3 + 1);
    c.fromBufferAttribute(p, f * 3 + 2);
    e1.subVectors(c, b).cross(e2.subVectors(a, b));
    faces.set([e1.x, e1.y, e1.z], f * 3);
    const l = e1.length() || 1;
    units.set([e1.x / l, e1.y / l, e1.z / l], f * 3);
    for (let k = 0; k < 3; k++) {
      const id = key(f * 3 + k);
      const list = at.get(id);
      if (list) list.push(f);
      else at.set(id, [f]);
    }
  }
  const out = new Float32Array(n * 3);
  const cos = Math.cos(crease);
  const sum = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / 3);
    const [ux, uy, uz] = [units[f * 3]!, units[f * 3 + 1]!, units[f * 3 + 2]!];
    sum.set(0, 0, 0);
    for (const o of at.get(key(i))!) {
      if (o !== f && units[o * 3]! * ux + units[o * 3 + 1]! * uy + units[o * 3 + 2]! * uz < cos) continue;
      sum.x += faces[o * 3]!;
      sum.y += faces[o * 3 + 1]!;
      sum.z += faces[o * 3 + 2]!;
    }
    if (sum.lengthSq() < 1e-20) sum.set(ux, uy, uz);
    sum.normalize();
    out.set([sum.x, sum.y, sum.z], i * 3);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return geo;
}

export type Finish = 'matte' | 'metal' | 'cloth' | 'gloss';

const roughness = (f: Finish) => (f === 'metal' ? 0.35 : f === 'gloss' ? 0.4 : f === 'cloth' ? 0.95 : 0.8);

/**
 * A colour + finish for one part. These are build inputs only: `consolidate()` reads the
 * colour into vertex colours and disposes them, so nothing here is cached or rendered.
 */
export function mat(color: THREE.ColorRepresentation, finish: Finish = 'matte'): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: roughness(finish), metalness: finish === 'metal' ? 0.65 : 0 });
  m.userData.finish = finish;
  return m;
}

const finishes = new Map<Finish, THREE.Material>();
/** The few shared, rendered materials: vertex colours carry each part's colour. */
export function finishMaterial(finish: Finish): THREE.Material {
  const f = finish === 'cloth' ? 'matte' : finish;
  let m = finishes.get(f);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: f === 'matte' ? 0.9 : roughness(f), metalness: f === 'metal' ? 0.3 : 0 });
    finishes.set(f, m);
  }
  return m;
}

/** Blend two colours (0 = a, 1 = b). */
export function mix(a: string, b: string, t: number) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

/** Stable 0-1 noise from integers, for per-facet patterns. */
export const noise = (x: number, y: number, seed = 1) => hash3(x, y, 7, seed);

export function shade(hex: string, lightness: number) {
  return `#${new THREE.Color(hex).offsetHSL(0, 0, lightness).getHexString()}`;
}

/** Add a mesh to a parent at a local position/rotation. Returns the mesh. */
export function add(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  name?: string,
) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

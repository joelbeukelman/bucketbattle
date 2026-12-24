import * as THREE from 'three';

/** How a facet takes the light: [roughness, metalness, glow]. */
const SURFACES = { wood: [0.75, 0, 0], felt: [1, 0, 0], gloss: [0.32, 0, 0], metal: [0.3, 0.2, 0], glow: [0.6, 0, 0.85] } as const;
export type Surface = keyof typeof SURFACES;
export type Point = [number, number, number];
/** One colour, or one for each facet: its side, its row, and how many sides there are. */
export type Paint = string | ((side: number, row: number, sides: number) => string);
export interface TurnOpts {
  sides?: number;
  /** Radians the facets turn per unit of height. */
  twist?: number;
  /** Where the middle of the stick is at a height, for crooked ones. */
  at?: (y: number) => [number, number];
  /** Depth as a share of width. */
  flat?: number;
}

export const TAU = Math.PI * 2;

/**
 * Shapes are drawn about twice as wide as they come out, so small parts are easier to place. This brings them to size: a
 * shaft of 0.36 becomes 0.19, which makes a stick 26 times as long as it is wide. A real 5A is 28 times.
 */
export const WIDTH = 0.53;

/**
 * Cuts a stick out of flat facets (C7). It runs along +Y: tip at 0, butt at 10. Everything lands in one geometry, with
 * the surface stored per corner, so a pair of wood, steel and neon is still one draw call.
 */
export class Carver {
  private position: number[] = [];
  private color: number[] = [];
  private surface: number[] = [];
  private c = new THREE.Color();

  tri(s: Surface, color: string, ...corners: [Point, Point, Point]) {
    this.c.set(color);
    for (const p of corners) {
      this.position.push(...p);
      this.color.push(this.c.r, this.c.g, this.c.b);
      this.surface.push(...SURFACES[s]);
    }
  }

  /** A turned shape through rows of [height, radius]. */
  turn(s: Surface, rows: [number, number][], paint: Paint, { sides = 10, twist = 0, at = () => [0, 0], flat = 1 }: TurnOpts = {}) {
    const point = ([y, r]: [number, number], i: number): Point => {
      const a = (i / sides) * TAU + y * twist;
      const [x, z] = at(y);
      return [(x + Math.cos(a) * r) * WIDTH, y, (z + Math.sin(a) * r * flat) * WIDTH];
    };
    for (let k = 0; k + 1 < rows.length; k++)
      for (let i = 0; i < sides; i++) {
        const color = typeof paint === 'string' ? paint : paint(i, k, sides);
        const [low, high] = [rows[k]!, rows[k + 1]!];
        const [a, b, c, d] = [point(low, i), point(high, i), point(high, i + 1), point(low, i + 1)];
        if (high[1] > 0) this.tri(s, color, a, b, c);
        if (low[1] > 0) this.tri(s, color, a, high[1] > 0 ? c : b, d);
      }
  }

  /** A straight stretch cut into rings, for patterns. */
  run(s: Surface, [y0, y1]: [number, number], [r0, r1]: [number, number], rings: number, paint: Paint, o?: TurnOpts) {
    this.turn(s, Array.from({ length: rings + 1 }, (_, k) => [y0 + ((y1 - y0) * k) / rings, r0 + ((r1 - r0) * k) / rings]), paint, o);
  }

  /** Any three.js shape, put in place. It keeps its proportions, so it gets shorter as well as narrower. */
  add(s: Surface, color: string, geo: THREE.BufferGeometry, at: Point, turn: Point = [0, 0, 0], width = WIDTH) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).scale(new THREE.Vector3(width, width, width)).setPosition(at[0] * width, at[1], at[2] * width));
    const p = g.attributes.position!;
    const corner = (i: number): Point => [p.getX(i), p.getY(i), p.getZ(i)];
    for (let i = 0; i < p.count; i += 3) this.tri(s, color, corner(i), corner(i + 1), corner(i + 2));
    g.dispose();
    geo.dispose();
  }
  box(s: Surface, color: string, [w, h, d]: Point, at: Point, turn?: Point, width?: number) {
    this.add(s, color, new THREE.BoxGeometry(w, h, d), at, turn, width);
  }

  /** A tube along points, with its own thickness at each. */
  sweep(s: Surface, path: Point[], radius: (step: number) => number, paint: Paint, sides: number) {
    const points = path.map(([x, y, z]) => new THREE.Vector3(x * WIDTH, y, z * WIDTH));
    const ring = (k: number) => {
      const p = points[k]!;
      const along = points[Math.min(k + 1, points.length - 1)]!.clone().sub(points[Math.max(k - 1, 0)]!).normalize();
      const out = new THREE.Vector3(p.x, 0, p.z);
      out.addScaledVector(along, -out.dot(along)).normalize();
      const side = along.clone().cross(out);
      return Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * TAU;
        return p.clone().addScaledVector(out, Math.cos(a) * radius(k) * WIDTH).addScaledVector(side, Math.sin(a) * radius(k) * WIDTH).toArray();
      });
    };
    let low = ring(0);
    for (let k = 0; k + 1 < points.length; k++) {
      const high = ring(k + 1);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const color = typeof paint === 'string' ? paint : paint(i, k, sides);
        this.tri(s, color, low[i]!, low[j]!, high[j]!);
        this.tri(s, color, low[i]!, high[j]!, high[i]!);
      }
      low = high;
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('surface', new THREE.Float32BufferAttribute(this.surface, 3));
    g.computeVertexNormals();
    return g;
  }
}

import * as THREE from 'three';
import type { PlacedProp } from '@bb/world';
import type { PropKit } from './props';

type P2 = [number, number];
const RED = '#c9483a';
const STEEL = '#8c929c';
const DARK = '#3a3a46';
const CREAM = '#efe4cc';
const CONCRETE = '#b3aaa2';
/** Hand-painted colours (W9): only on murals and ground paint, a step below the musicians (W2). */
const PAINT = ['#d9694f', '#e0a63f', '#3f8f8a', '#c8587a', '#4a6aa0', '#7a5a96'];

/** Triangle-cheap flat paint. `up` lies on the ground (y in the points runs away from the viewer, -z). */
export function painter(k: PropKit) {
  const lay = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, up: boolean) => k.add(g, color, [x, y, z], up ? [-Math.PI / 2, 0, 0] : [0, 0, 0]);
  return {
    poly: (pts: P2[], color: string, at: [number, number, number], up = false) => lay(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), color, ...at, up),
    rect: (w: number, h: number, color: string, at: [number, number, number], up = false) => lay(new THREE.PlaneGeometry(w, h), color, ...at, up),
    disc: (r: number, color: string, at: [number, number, number], up = false, seg = 14, start = 0, len = Math.PI * 2) => lay(new THREE.CircleGeometry(r, seg, start, len), color, ...at, up),
    ring: (r: number, t: number, color: string, at: [number, number, number], up = false, seg = 28, start = 0, len = Math.PI * 2) => lay(new THREE.RingGeometry(r - t, r, seg, 1, start, len), color, ...at, up),
  };
}

/** Prism along x with a side profile in (z, y), base on y = 0. */
function extrudeX(profile: P2[], len: number) {
  const s = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(-z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2);
}

/** School yard, skate park and court pieces. Returns false when the kind isn't one of them. */
export function buildYardProp(k: PropKit, p: PlacedProp): boolean {
  const { poly, rect, disc, ring } = painter(k);
  const len = p.span?.[0] ?? 6;
  switch (p.kind) {
    case 'clock-tower': {
      // REF-006: a tapered orange tower on a pale stone plinth, four clock faces.
      k.cyl(2.5, 2.6, 0.22, '#c9b99c', [0, 0, 0], undefined, 8);
      k.cyl(1.75, 1.95, 0.75, '#d8c8aa', [0, 0.2, 0], [0, Math.PI / 4, 0], 4);
      k.cyl(1.9, 1.9, 0.14, '#e6d8bc', [0, 0.92, 0], [0, Math.PI / 4, 0], 4);
      k.cyl(1.02, 1.5, 5.1, '#cf6a42', [0, 1.05, 0], [0, Math.PI / 4, 0], 4);
      for (const [y, r] of [[2.1, 1.44], [3.7, 1.29]] as const) k.cyl(r, r + 0.03, 0.14, '#e6d8bc', [0, y, 0], [0, Math.PI / 4, 0], 4);
      k.cyl(1.32, 1.32, 1.55, '#b9573a', [0, 6.1, 0], [0, Math.PI / 4, 0], 4);
      k.cyl(1.5, 1.4, 0.18, '#e6d8bc', [0, 7.62, 0], [0, Math.PI / 4, 0], 4);
      k.cyl(0.04, 1.4, 1.5, '#a5482f', [0, 7.8, 0], [0, Math.PI / 4, 0], 4);
      k.blob(0.13, '#e6b64a', [0, 9.36, 0]);
      for (const r of [0, Math.PI / 2]) {
        const face = (y: number, out: number): [number, number, number] => [Math.sin(r) * out, y, Math.cos(r) * out];
        k.cyl(0.62, 0.62, 0.05, DARK, face(6.88, 0.92), [Math.PI / 2, 0, -r], 14);
        k.add(new THREE.CircleGeometry(0.52, 14), '#fff0cc', face(6.88, 0.985), [0, r, 0], 1.05);
        // Ten past three: school is out.
        k.add(new THREE.PlaneGeometry(0.07, 0.42).translate(0, 0.19, 0).rotateZ(-1.05), DARK, face(6.88, 1), [0, r, 0]);
        k.add(new THREE.PlaneGeometry(0.09, 0.3).translate(0, 0.13, 0).rotateZ(-1.66), DARK, face(6.88, 1), [0, r, 0]);
        k.add(new THREE.BoxGeometry(0.5, 0.8, 0.08), '#5a3a3a', face(2.75, 1.0), [-0.05, r, 0]);
        k.add(new THREE.BoxGeometry(0.34, 0.6, 0.08), '#4a3440', face(4.7, 0.82), [-0.05, r, 0]);
      }
      return true;
    }
    case 'flagpole':
      // The flag itself moves: see Ambient.
      k.cyl(0.55, 0.62, 0.25, '#d8c8aa', [0, 0, 0], undefined, 8);
      k.cyl(0.045, 0.08, 8, '#d3d3d6', [0, 0.2, 0], undefined, 6);
      k.blob(0.14, '#e6b64a', [0, 8.25, 0]);
      return true;
    case 'fence': {
      const h = 2.7;
      const n = Math.max(1, Math.round(len / 2.8));
      for (let i = 0; i <= n; i++) k.cyl(0.05, 0.05, h, STEEL, [-len / 2 + (len * i) / n, 0, 0], undefined, 4);
      for (const y of [0.12, h - 0.06]) k.box(len, 0.06, 0.06, STEEL, [0, y, 0]);
      // Chain link as sparse diagonal wires: reads as mesh from the street camera without a texture (W6).
      const step = 0.55;
      const [lo, hi] = [0.15, h - 0.05];
      const tall = hi - lo;
      for (const s of [1, -1])
        for (let a = -tall; a < len; a += step) {
          const [t0, t1] = [Math.max(0, -a), Math.min(tall, len - a)];
          if (t1 - t0 < 0.05) continue;
          const mid = a + (t0 + t1) / 2;
          k.add(new THREE.PlaneGeometry(0.028, (t1 - t0) * Math.SQRT2).rotateZ(-s * Math.PI / 4), '#a3a8b0', [s * (mid - len / 2), lo + (t0 + t1) / 2, 0.01 * s]);
        }
      return true;
    }
    case 'mural-wall': {
      const h = 3.1;
      k.box(len, h, 0.3, '#a8614c', [0, 0, 0]);
      k.box(len + 0.12, 0.16, 0.42, '#d8c3a5', [0, h, 0]);
      const cells = Math.max(1, Math.round(len / 3.9));
      const cw = len / cells;
      for (let i = 0; i < cells; i++) mural(k, -len / 2 + cw * (i + 0.5), cw, h, Math.floor(p.v * 10) + i);
      return true;
    }
    case 'quarter-pipe': {
      const [r, deck] = [2.1, 1.15];
      const back = -(deck + r) / 2;
      const steps = 7;
      const curve: P2[] = Array.from({ length: steps + 1 }, (_, i) => {
        const a = (i / steps) * 1.2;
        return [-back - Math.sin(a) * r * 1.05, (1 - Math.cos(a)) * r * 1.05];
      });
      const top = curve[steps]![1];
      const lip = curve[steps]![0];
      k.add(extrudeX([[back, 0], [-back, 0], ...curve.slice(1), [back, top]], len), CONCRETE);
      k.box(len + 0.04, 0.12, 0.14, RED, [0, top - 0.03, lip - 0.04]);
      // Painted stripe down each end, rail along the deck.
      k.box(len, 0.06, 0.06, STEEL, [0, top + 0.95, back + 0.12]);
      const posts = Math.max(2, Math.round(len / 2.4));
      for (let i = 0; i <= posts; i++) k.cyl(0.04, 0.04, 0.95, STEEL, [-len / 2 + 0.1 + ((len - 0.2) * i) / posts, top, back + 0.12], undefined, 4);
      // Tags on the side the camera sees.
      const side = p.facing > 0.5 ? -1 : 1;
      const c = PAINT[Math.floor(p.v * 6) % 6]!;
      k.add(new THREE.ShapeGeometry(new THREE.Shape([[-1.5, 0.12], [-0.2, 0.12], [-0.7, 0.62], [-0.45, 1.1], [-1.5, 1.1]].map(([a, b]) => new THREE.Vector2(a! * -side, b!)))), c, [side * (len / 2 + 0.012), 0, 0], [0, side * Math.PI / 2, 0]);
      return true;
    }
    case 'funbox': {
      // Kicker, flat, kicker, with a ledge and a rail.
      const hgt = 0.75;
      k.add(extrudeX([[-3.4, 0], [3.4, 0], [1.2, hgt], [-1.2, hgt]], 2.7), CONCRETE);
      for (const s of [-1, 1]) k.box(2.72, 0.05, 0.1, RED, [0, hgt - 0.01, s * 1.2]);
      k.box(0.5, 0.36, 2.4, '#8f4a3c', [-1.1, hgt, 0]);
      k.box(0.54, 0.05, 2.44, '#d8c3a5', [-1.1, hgt + 0.34, 0]);
      for (const s of [-1, 1]) {
        poly([[-0.9, -0.55], [0, 0.2], [0.9, -0.55], [0.9, -0.2], [0, 0.6], [-0.9, -0.2]], s > 0 ? '#e0a63f' : '#3f8f8a', [0.25, hgt * 0.5 + 0.014, s * 2.3], true);
      }
      return true;
    }
    case 'grind-rail':
      k.cyl(0.055, 0.055, 4.6, '#e0b44a', [-2.3, 0.55, 0], [0, 0, -Math.PI / 2], 6);
      for (const x of [-1.9, 0, 1.9]) {
        k.cyl(0.045, 0.045, 0.55, '#e0b44a', [x, 0, 0], undefined, 5);
        k.box(0.34, 0.03, 0.34, DARK, [x, 0, 0]);
      }
      return true;
    case 'ledge':
      k.box(4.2, 0.5, 0.95, '#9c938e', [0, 0, 0]);
      k.box(4.24, 0.06, 0.99, '#b9afa6', [0, 0.46, 0]);
      k.box(4.28, 0.09, 0.1, RED, [0, 0.45, 0.47]);
      for (let i = 0; i < 6; i++) poly([[-0.3, -0.18], [0.12, -0.18], [0.3, 0.18], [-0.12, 0.18]], PAINT[(i + 1) % 6]!, [-1.75 + i * 0.7, 0.23, 0.485]);
      return true;
    case 'hoop':
      // Stands behind the baseline and leans in over the court.
      k.cyl(0.3, 0.36, 0.16, DARK, [0, 0, -0.5], undefined, 6);
      k.cyl(0.09, 0.11, 3.5, DARK, [0, 0, -0.5], undefined, 6);
      k.box(0.1, 0.1, 1.15, DARK, [0, 3.3, 0]);
      k.box(1.85, 1.15, 0.07, '#f3efe4', [0, 2.95, 0.6]);
      for (const z of [0.64, 0.56]) {
        const back = z < 0.6 ? Math.PI : 0;
        k.add(new THREE.RingGeometry(0.37, 0.45, 4, 1, Math.PI / 4), RED, [0, 3.36, z + (back ? -0.004 : 0.004)], [0, back, 0]);
      }
      k.box(1.85, 0.08, 0.09, RED, [0, 2.95, 0.6]);
      k.add(new THREE.TorusGeometry(0.27, 0.03, 4, 12), '#e0662f', [0, 3.08, 0.95], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        k.box(0.018, 0.42, 0.018, '#f3efe4', [Math.sin(a) * 0.21, 2.66, 0.95 + Math.cos(a) * 0.21], [Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18]);
      }
      return true;
    case 'court-lines': {
      const [w, , d] = p.span ?? [22, 0, 13.5];
      const line = '#ece6d6';
      const t = 0.13;
      const y = 0.012;
      rect(w + 1.4, d + 1.6, '#a3604f', [0, y, 0], true);
      rect(w, d, '#42788a', [0, y * 2, 0], true);
      const l = y * 4;
      for (const s of [-1, 1]) {
        rect(w, t, line, [0, l, (s * (d - t)) / 2], true);
        rect(t, d, line, [(s * (w - t)) / 2, l, 0], true);
        // Key, free-throw circle and three-point arc.
        const base = (s * w) / 2;
        rect(4.6, 3.8, '#b9854f', [base - s * 2.3, y * 3, 0], true);
        for (const e of [-1, 1]) rect(4.6, t, line, [base - s * 2.3, l, e * 1.9], true);
        rect(t, 3.8, line, [base - s * 4.6, l, 0], true);
        ring(1.5, t, line, [base - s * 4.6, l, 0], true, 14, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
        const r3 = Math.min(6.1, d / 2 - 0.5);
        ring(r3, t, line, [base - s * 1.3, l, 0], true, 20, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
        for (const e of [-1, 1]) rect(1.3, t, line, [base - s * 0.65, l, e * (r3 - t / 2)], true);
      }
      rect(t, d, line, [0, l, 0], true);
      // Centre circle: a painted record (W9), so the drummer stands on the label.
      disc(2.35, '#2f4f66', [0, y * 3, 0], true, 28);
      for (const r of [2.35, 1.75]) ring(r, r > 2 ? t : 0.06, line, [0, l * 1.1, 0], true, 28);
      disc(1.15, '#c79a52', [0, l * 1.1, 0], true, 20);
      return true;
    }
    case 'bleachers':
      for (let i = 0; i < 3; i++) {
        const y = 0.45 * (3 - i);
        const z = -0.8 + i * 0.72;
        k.box(len, 0.09, 0.44, '#b98048', [0, y, z]);
        k.box(len, 0.06, 0.3, '#8d929c', [0, y - 0.4, z + 0.36]);
        for (let j = 0; j <= 3; j++) k.box(0.08, y, 0.3, DARK, [-len / 2 + 0.2 + ((len - 0.4) * j) / 3, 0, z]);
      }
      return true;
    case 'four-square': {
      const s = 2;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => rect(s, s, ['#cf8a45', '#42788a', '#b0604c', '#6d8f5a'][i]!, [(a! * s) / 2, 0.012, (b! * s) / 2], true));
      for (const o of [-s, 0, s]) {
        rect(s * 2 + 0.12, 0.12, CREAM, [0, 0.03, o], true);
        rect(0.12, s * 2 + 0.12, CREAM, [o, 0.03, 0], true);
      }
      return true;
    }
    case 'hopscotch': {
      const cells: P2[] = [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]];
      cells.forEach(([a, b], i) => {
        rect(0.82, 0.82, CREAM, [a * 0.86, 0.012, 2.2 - b * 0.86], true);
        rect(0.68, 0.68, PAINT[i % 6]!, [a * 0.86, 0.03, 2.2 - b * 0.86], true);
      });
      return true;
    }
    case 'ground-sunburst': {
      // Faded rays rolled onto the concrete around where the drummer sets up.
      const colors = ['#8fa39c', '#c08a68', '#b8a06a'];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 7.2 + ((i * 5) % 4) * 0.5;
        poly([[Math.cos(a - 0.1) * 3.4, Math.sin(a - 0.1) * 3.4], [Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r], [Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r], [Math.cos(a + 0.1) * 3.4, Math.sin(a + 0.1) * 3.4]], colors[i % 3]!, [0, 0.012, 0], true);
      }
      ring(3.2, 0.16, '#d8cbb2', [0, 0.012, 0], true, 32);
      return true;
    }
    case 'staff-mural': {
      // A music staff painted from the gate to the school door: it leads you to the drummer (W9, F3).
      const at = (t: number): P2 => [1.6 - 6.2 * t * t, 11.4 - 9.6 * t];
      const n = 12;
      const strip = (off: number, w: number, color: string, y: number) => {
        for (let i = 0; i < n; i++) {
          const [a, b] = [at(i / n), at((i + 1) / n)];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
          k.add(new THREE.PlaneGeometry(w, l + 0.06).rotateX(-Math.PI / 2).rotateY(Math.atan2(b[0] - a[0], b[1] - a[1])), color, [(a[0] + b[0]) / 2 + nx * off, y, (a[1] + b[1]) / 2 + nz * off]);
        }
      };
      strip(0, 3, '#3f7f86', 0.012);
      for (let i = -2; i <= 2; i++) strip(i * 0.5, 0.09, CREAM, 0.026);
      [[0.12, -1], [0.28, 0.5], [0.42, 1], [0.58, -0.5], [0.74, 0.5]].forEach(([t, o], i) => {
        const [a, b] = at(t!);
        const c = ['#f0b84a', '#e8836a', '#f6ead0'][i % 3]!;
        k.add(new THREE.CircleGeometry(0.33, 10).scale(1.25, 1, 1).rotateX(-Math.PI / 2), c, [a + o! * 0.95, 0.042, b]);
        rect(1.35, 0.11, c, [a + o! * 0.95 + 0.78, 0.042, b - 0.2], true);
      });
      return true;
    }
    case 'bike-rack':
      for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(0.42, 0.035, 4, 8, Math.PI), STEEL, [-1.2 + i * 0.8, 0.45, 0], [0, Math.PI / 2, 0]).box(0.05, 0.45, 0.05, STEEL, [-1.2 + i * 0.8, 0, 0.42]).box(0.05, 0.45, 0.05, STEEL, [-1.2 + i * 0.8, 0, -0.42]);
      ['#3f8f8a', '#d9694f'].forEach((c, i) => {
        const x = -0.82 + i * 1.55;
        for (const z of [-0.52, 0.52]) k.add(new THREE.TorusGeometry(0.33, 0.035, 4, 10), '#2b2a33', [x, 0.36, z], [0, Math.PI / 2, 0.0]);
        k.box(0.05, 0.62, 0.05, c, [x, 0.36, -0.52], [0.62, 0, 0]);
        k.box(0.05, 0.6, 0.05, c, [x, 0.38, 0.0], [-0.35, 0, 0]);
        k.box(0.05, 0.05, 0.62, c, [x, 0.84, 0.08]);
        k.box(0.05, 0.66, 0.05, c, [x, 0.36, 0.52], [-0.28, 0, 0]);
        k.box(0.5, 0.05, 0.05, '#2b2a33', [x, 1.0, 0.36]);
        k.box(0.16, 0.06, 0.26, '#2b2a33', [x, 0.93, -0.2]);
      });
      return true;
    case 'backpacks':
      ['#d9694f', '#4a6aa0', '#e0a63f'].forEach((c, i) => {
        const [x, z, r] = [[0, 0, 0.2], [0.5, 0.12, -0.35], [0.22, 0.5, 1.1]][i]! as [number, number, number];
        const lean = i === 2 ? -1.35 : -0.18;
        const y = i === 2 ? 0.14 : 0;
        k.box(0.36, 0.46, 0.22, c, [x, y, z], [lean, r, 0]);
        k.add(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 7).rotateX(Math.PI / 2).translate(0, 0.44, 0), c, [x, y, z], [lean, r, 0]);
        k.add(new THREE.BoxGeometry(0.26, 0.2, 0.08).translate(0, 0.16, 0.13), CREAM, [x, y, z], [lean, r, 0]);
      });
      return true;
    case 'basketball':
      k.add(new THREE.IcosahedronGeometry(0.17, 1), '#d9763a', [0, 0.17, 0]);
      k.add(new THREE.TorusGeometry(0.168, 0.01, 3, 12), '#3a2a2a', [0, 0.17, 0], [0.4, 0.3, 0]);
      return true;
    case 'skateboard':
      k.box(0.24, 0.035, 0.66, PAINT[Math.floor(p.v * 6) % 6]!, [0, 0.1, 0]);
      for (const s of [-1, 1]) {
        k.box(0.24, 0.035, 0.18, '#2b2a33', [0, 0.1, s * 0.4], [-s * 0.4, 0, 0]);
        k.cyl(0.045, 0.045, 0.24, CREAM, [0.12, 0.05, s * 0.24], [0, 0, Math.PI / 2], 6);
      }
      return true;
    case 'school-bus': {
      const Y = '#e2a22c';
      k.box(2.3, 1.75, 7.2, Y, [0, 0.62, -0.5]);
      k.box(2.12, 0.22, 7.0, '#efe0b4', [0, 2.35, -0.5]);
      k.box(2.05, 0.85, 1.3, Y, [0, 0.62, 3.7]);
      k.box(2.34, 0.2, 8.6, DARK, [0, 0.46, 0]);
      for (const y of [0.95, 1.28]) k.box(2.33, 0.07, 7.1, DARK, [0, y, -0.5]);
      k.box(1.95, 0.72, 0.05, '#46608a', [0, 1.52, 3.1]);
      k.box(1.2, 0.3, 0.05, DARK, [0, 0.8, 4.34]);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 7; i++) k.box(0.05, 0.56, 0.74, i % 3 === 1 ? '#6f8bb0' : '#46608a', [s * 1.14, 1.5, -3.55 + i * 0.95]);
        for (const z of [3.2, -2.5]) {
          k.cyl(0.5, 0.5, 0.3, '#26242e', [s * 0.98 + 0.15, 0.5, z], [0, 0, Math.PI / 2], 10);
          k.cyl(0.24, 0.24, 0.33, '#d8cdb4', [s * 0.98 + 0.165, 0.5, z], [0, 0, Math.PI / 2], 7);
        }
        k.box(0.3, 0.22, 0.05, '#fff0c4', [s * 0.8, 0.88, 4.35], undefined, 1);
        k.box(0.2, 0.16, 0.05, '#e8582f', [s * 0.8, 2.14, 3.11], undefined, 1.2);
        k.box(0.34, 0.05, 0.05, DARK, [s * 1.2, 1.95, 3.12]).box(0.18, 0.34, 0.06, DARK, [s * 1.34, 1.62, 3.14]);
      }
      return true;
    }
  }
  return false;
}

/** One painted panel, `w` wide, on the +z face of a wall. */
function mural(k: PropKit, x: number, w: number, h: number, n: number) {
  const { poly, rect, disc, ring } = painter(k);
  const z = (layer: number) => 0.155 + layer * 0.012;
  // Step through motifs and backgrounds at different rates, so long walls don't visibly repeat (W3).
  const motif = [0, 1, 2, 3, 4, 1, 3, 0, 2, 4][n % 10]!;
  const bg = ['#3d6f7d', '#8a5a78', '#b0604c', '#3c5a86', '#5d7a56', '#4a4660', '#a8743f'][(n * 3 + 1) % 7]!;
  rect(w - 0.02, h - 0.25, bg, [x, h / 2, z(0)]);
  const cy = h * 0.5;
  switch (motif) {
    case 0: // Sun over a skyline.
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI;
        poly([[Math.cos(a - 0.09) * 0.8, Math.sin(a - 0.09) * 0.8], [Math.cos(a) * 1.75, Math.sin(a) * 1.75], [Math.cos(a + 0.09) * 0.8, Math.sin(a + 0.09) * 0.8]], '#e0a63f', [x, 0.75, z(1)]);
      }
      disc(0.85, '#e8836a', [x, 0.75, z(2)], false, 14, 0, Math.PI);
      [0.7, 1.15, 0.55, 0.9, 0.62, 1.3, 0.75].forEach((t, i) => rect(w / 7 - 0.06, t, '#2b3550', [x - w / 2 + (w / 7) * (i + 0.5), 0.125 + t / 2, z(3)]));
      break;
    case 1: // Snare and crossed sticks.
      for (const s of [-1, 1]) poly([[-0.06, -1.1], [0.06, -1.1], [0.09, 1.1], [-0.09, 1.1]].map(([a, b]): P2 => [a! * Math.cos(s * 0.7) + b! * Math.sin(s * 0.7), -a! * Math.sin(s * 0.7) + b! * Math.cos(s * 0.7)]), CREAM, [x, cy + 0.45, z(1)]);
      rect(2, 0.95, RED, [x, cy - 0.35, z(2)]);
      for (const y of [0.12, -0.82]) rect(2.14, 0.13, CREAM, [x, cy + y, z(3)]);
      for (let i = 0; i < 4; i++) rect(0.09, 0.8, '#e0a63f', [x - 0.75 + i * 0.5, cy - 0.35, z(3)]);
      break;
    case 2: // Record.
      disc(1.24, CREAM, [x, cy, z(0.5)], false, 20);
      disc(1.12, '#26242e', [x, cy, z(1)], false, 20);
      for (const r of [0.95, 0.75]) ring(r, 0.035, '#5a4a6a', [x, cy, z(2)], false, 20);
      disc(0.45, '#e0a63f', [x, cy, z(2)], false, 12);
      disc(0.09, '#26242e', [x, cy, z(3)], false, 6);
      break;
    case 3: // Notes on a wave.
      for (let i = 0; i < 3; i++) poly([[-w / 2, 0], [-w / 4, 0.4], [0, 0], [w / 4, 0.4], [w / 2 - 0.01, 0], [w / 2 - 0.01, 0.28], [w / 4, 0.68], [0, 0.28], [-w / 4, 0.68], [-w / 2, 0.28]], ['#3f8f8a', '#e0a63f', '#d9694f'][i]!, [x, 0.2 + i * 0.34, z(1)]);
      [[-1, 1.9], [0.1, 1.65], [1.1, 2]].forEach(([a, b], i) => {
        disc(0.2, CREAM, [x + a!, b!, z(2)], false, 8);
        rect(0.08, 0.75, CREAM, [x + a! + 0.16, b! + 0.35, z(2)]);
        if (i < 2) rect(0.32, 0.12, CREAM, [x + a! + 0.3, b! + 0.68, z(2)]);
      });
      break;
    default: // Sharp letter-like shapes, a tag you can't quite read.
      ['#efe4cc', '#e0a63f', '#3f8f8a', '#efe4cc'].forEach((c, i) => {
        const X = x - w / 2 + (w / 4) * (i + 0.5);
        const pts: P2[][] = [
          [[-0.4, -0.8], [-0.1, -0.8], [0, 0.1], [0.15, -0.8], [0.45, -0.8], [0.2, 0.9], [-0.25, 0.9]],
          [[-0.4, -0.9], [0.4, -0.7], [0.4, -0.35], [-0.05, -0.4], [-0.05, 0.1], [0.4, 0.2], [0.4, 0.9], [-0.4, 0.75]],
          [[-0.35, -0.75], [0, -0.95], [0, 0.3], [0.45, 0.4], [0.35, 0.8], [-0.45, 0.65], [-0.45, 0.25], [-0.3, 0.27]],
          [[-0.4, -0.8], [-0.1, -0.85], [-0.05, -0.1], [0.3, -0.9], [0.5, -0.6], [0.2, 0.1], [0.45, 0.8], [0.1, 0.85], [-0.1, 0.3], [-0.15, 0.8], [-0.45, 0.75]],
        ];
        poly(pts[i]!.map(([a, b]): P2 => [a + 0.09, b - 0.09]), '#2b2a3a', [X, cy, z(1)]);
        poly(pts[i]!, c, [X, cy, z(2)]);
      });
  }
}

import * as THREE from 'three';
import type { PlacedProp } from '@bb/world';
import type { PropKit } from './props';
import { painter } from './painter';

const WOOD = '#a8703f';
const PALE = '#c08a52';
const DARK_WOOD = '#7a5034';
const CREAM = '#f0e2c4';
const RUST = '#8a4a34';
const IRON = '#4a4650';
const LEAF = ['#6d8f4a', '#84a052', '#5f8048'] as const;
const BLOOM = ['#e07a90', '#f0c04a', '#f2e6d0', '#d8533a'] as const;
const wobble = (i: number, k = 0) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;

/** Casey's garden: a hand-made stage with a railroad streak (Casey Jones). Returns false when the kind isn't one of these. */
export function buildGardenProp(k: PropKit, p: PlacedProp): boolean {
  const { rect, disc, poly } = painter(k);
  const wheel = (r: number, x: number, y: number, z: number, rim: string, hub: string, spokes = 4) => {
    k.add(new THREE.TorusGeometry(r, r * 0.11, 5, 16), rim, [x, y, z]);
    for (let i = 0; i < spokes; i++) k.box(r * 0.11, r * 1.9, 0.05, rim, [x - Math.sin((i * Math.PI) / spokes) * -r * 0.95, y - Math.cos((i * Math.PI) / spokes) * r * 0.95, z], [0, 0, (i * Math.PI) / spokes]);
    k.add(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.1, 8).rotateX(Math.PI / 2), hub, [x, y, z]);
  };

  switch (p.kind) {
    case 'plank-deck': {
      // Boards laid on the ground: walk straight on.
      const [w, , d] = p.span ?? [6.4, 0, 4.8];
      const tones = [WOOD, PALE, '#b27a46', '#9a6538', PALE, '#b98350'];
      const n = Math.round(d / 0.42);
      rect(w + 0.24, d + 0.24, DARK_WOOD, [0, 0.045, 0], true);
      for (let i = 0; i < n; i++) {
        const z = -d / 2 + (d / n) * (i + 0.5);
        const cut = (wobble(i, 3) - 0.5) * w * 0.6;
        const [l, r] = [w / 2 + cut - 0.02, w / 2 - cut - 0.02];
        rect(l, d / n - 0.05, tones[i % 6]!, [-w / 2 + l / 2, 0.06, z], true);
        rect(r, d / n - 0.05, tones[(i * 5 + 2) % 6]!, [w / 2 - r / 2, 0.06, z], true);
      }
      return true;
    }
    case 'quilt-stage': {
      // Posts and beam, a star quilt hung between them, bulbs, and barn boards with things to play on either side.
      for (const x of [-3.1, -2.12, 2.12, 3.1]) k.box(0.16, Math.abs(x) > 3 ? 3.05 : 3.7, 0.16, DARK_WOOD, [x, 0, 0]);
      k.box(4.7, 0.18, 0.2, WOOD, [0, 3.6, 0]);
      for (const s of [-1, 1]) k.box(0.1, 0.8, 0.1, WOOD, [s * 1.85, 2.98, 0], [0, 0, s * 0.75]);
      // Quilt: a sawtooth star on a patchwork ground.
      const u = 0.4;
      const [cols, rows] = [10, 6];
      const [x0, y0] = [(-cols / 2) * u, 0.92];
      // A shade softer than the players' clothes, so they stay the brightest thing here (W2).
      const cloth = ['#a8453c', '#3a5878', '#c4954a', '#3a7270', '#d2c3a2', '#a05a68'];
      k.box(cols * u + 0.16, rows * u + 0.16, 0.05, '#7a2c34', [0, y0 - 0.08, 0.1]);
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const [x, y] = [x0 + c * u, y0 + r * u];
          const [sc, sr] = [c - 3, r - 1];
          const star = sc >= 0 && sc < 4 && sr >= 0 && sr < 4;
          const inner = sc > 0 && sc < 3 && sr > 0 && sr < 3;
          const base = star ? (inner ? '#c4954a' : '#d2c3a2') : cloth[(c * 2 + r * 3 + Math.floor(c / 3)) % 6]!;
          rect(u, u, base, [x + u / 2, y + u / 2, 0.135]);
          const tri = (a: [number, number], b: [number, number], d: [number, number], color: string) => poly([a, b, d], color, [x, y, 0.14]);
          if (star && !inner && !((sc === 0 || sc === 3) && (sr === 0 || sr === 3))) {
            // Edge patches: one point of the star each, wide side on the centre.
            const red = '#a8453c';
            if (sr === 3) sc === 1 ? tri([0, 0], [u, 0], [0, u], red) : tri([0, 0], [u, 0], [u, u], red);
            else if (sr === 0) sc === 1 ? tri([0, 0], [u, u], [0, u], red) : tri([u, 0], [u, u], [0, u], red);
            else if (sc === 3) sr === 1 ? tri([0, 0], [u, 0], [0, u], red) : tri([0, 0], [u, u], [0, u], red);
            else sr === 1 ? tri([0, 0], [u, 0], [u, u], red) : tri([u, 0], [u, u], [0, u], red);
          } else if (!star && (c + r) % 3 === 0) tri([0, 0], [u, 0], [0, u], cloth[(c + r * 2 + 3) % 6]!);
        }
      disc(0.24, '#3a5878', [0, y0 + 3 * u, 0.15], false, 12);
      disc(0.11, '#d2c3a2', [0, y0 + 3 * u, 0.156], false, 10);
      for (let c = 0; c <= 5; c++) k.box(0.07, 0.24, 0.13, CREAM, [x0 + 0.1 + (c * (cols * u - 0.2)) / 5, y0 + rows * u + 0.02, 0.07]);
      // Bulbs strung in two swags.
      for (const s of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const t = (i + 0.5) / 6;
          k.add(new THREE.IcosahedronGeometry(0.075, 0), i % 2 ? '#ffb45e' : '#ffdb90', [s * (0.1 + t * 2), 3.56 - Math.sin(t * Math.PI) * 0.22, 0.24], undefined, 1.7);
        }
      // Barn-board wings.
      for (const s of [-1, 1]) {
        const boards = s < 0 ? ['#4f8f8a', '#e0b45a', '#4f8f8a'] : ['#c8674a', '#4f8f8a', '#c8674a'];
        boards.forEach((c, i) => k.box(0.3, 2.5 + (i % 2) * 0.12, 0.07, c, [s * 2.61 + (i - 1) * 0.31, 0.25, 0]));
      }
      // Banjo on the left board.
      k.add(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 14).rotateX(Math.PI / 2), '#8a5236', [-2.6, 1.05, 0.12]);
      k.add(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 14).rotateX(Math.PI / 2), CREAM, [-2.6, 1.05, 0.18]);
      k.box(0.09, 1.15, 0.06, '#6b4530', [-2.6, 1.3, 0.15]);
      k.box(0.17, 0.24, 0.06, '#8a5236', [-2.6, 2.42, 0.15]);
      k.box(0.2, 0.04, 0.03, DARK_WOOD, [-2.6, 0.93, 0.2]);
      // Railroad crossbuck on the right one, lamps lit.
      for (const s of [-1, 1]) k.box(0.2, 1.3, 0.05, s > 0 ? '#f6efe0' : CREAM, [2.61 + Math.sin(s * 0.8) * 0.65, 2.1 - Math.cos(0.8) * 0.65, 0.1 + s * 0.02], [0, 0, s * 0.8]);
      k.box(0.72, 0.09, 0.06, IRON, [2.61, 1.05, 0.1]);
      for (const s of [-1, 1]) {
        k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12).rotateX(Math.PI / 2), IRON, [2.61 + s * 0.24, 1.09, 0.13]);
        k.add(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 10).rotateX(Math.PI / 2), '#e8452e', [2.61 + s * 0.24, 1.09, 0.17], undefined, s > 0 ? 1.6 : 0.6);
      }
      // Bales to sit on, a washtub bass, a lantern.
      const bale = (x: number, y: number, z: number, r: number) => {
        k.box(1.05, 0.5, 0.6, '#d3ab4c', [x, y, z], [0, r, 0]);
        for (const s of [-1, 1]) k.box(0.06, 0.52, 0.62, '#b0563a', [x + Math.cos(r) * s * 0.28, y, z - Math.sin(r) * s * 0.28], [0, r, 0]);
        for (let i = 0; i < 5; i++) k.box(0.02, 0.02, 0.24, '#e8ca78', [x + (wobble(i, x) - 0.5) * 0.9, y + 0.5, z + (wobble(i, 5) - 0.5) * 0.4], [0, i * 1.7, 0.2]);
      };
      bale(-2.45, 0, 0.75, 0.12);
      bale(2.3, 0, 0.72, -0.15);
      bale(2.55, 0.5, 0.66, 0.2);
      k.cyl(0.36, 0.3, 0.34, '#9fa8b2', [-1.35, 0, 0.62], undefined, 12);
      k.cyl(0.38, 0.38, 0.04, '#c9ced6', [-1.35, 0.32, 0.62], undefined, 12);
      k.box(0.06, 1.5, 0.06, PALE, [-1.62, 0.32, 0.62], [0, 0, 0.1]);
      k.box(0.014, 1.42, 0.014, CREAM, [-1.35, 0.36, 0.62], [0, 0, 0.29]);
      k.box(0.2, 0.05, 0.2, IRON, [-2.75, 0.5, 0.78]);
      k.cyl(0.08, 0.08, 0.2, '#ffcf7a', [-2.75, 0.55, 0.78], undefined, 8, 1.5);
      k.cyl(0.03, 0.12, 0.1, IRON, [-2.75, 0.75, 0.78], undefined, 8);
      return true;
    }
    case 'rail-planter': {
      // A stretch of old track with a mine cart full of flowers.
      const len = p.span?.[0] ?? 5;
      rect(len + 0.4, 1.9, '#a3958a', [0, 0.02, 0], true);
      const n = Math.round(len / 0.55);
      for (let i = 0; i < n; i++) k.box(0.24, 0.1, 1.6, i % 3 ? DARK_WOOD : '#8a5f3e', [-len / 2 + (len / n) * (i + 0.5), 0, 0], [0, (wobble(i) - 0.5) * 0.08, 0]);
      for (const s of [-1, 1]) k.box(len, 0.1, 0.09, '#8f8c92', [0, 0.1, s * 0.52]);
      for (const x of [-0.6, 0.6]) for (const s of [-1, 1]) wheel(0.25, x, 0.45, s * 0.56, IRON, RUST, 2);
      k.box(2, 0.12, 1, IRON, [0, 0.55, 0]);
      // Tub: planks with iron bands.
      k.box(1.9, 0.62, 0.95, '#c8674a', [0, 0.65, 0]);
      for (const x of [-0.7, 0, 0.7]) k.box(0.09, 0.66, 1, IRON, [x, 0.64, 0]);
      k.box(1.98, 0.09, 1.03, '#8f4a38', [0, 1.22, 0]);
      for (let i = 0; i < 18; i++) {
        const [x, z] = [-0.82 + (i % 6) * 0.33, -0.3 + Math.floor(i / 6) * 0.3];
        k.blob(0.21, LEAF[i % 3]!, [x, 1.36 + wobble(i) * 0.1, z], [i, i, 0]);
        if (i % 3 !== 1) k.blob(0.12, BLOOM[i % 4]!, [x + 0.05, 1.57 + wobble(i) * 0.12, z + 0.04], [0, i, i]);
      }
      return true;
    }
    case 'garden-arch': {
      // Way in: two trellis legs, a bowed top, vines in flower.
      const half = (p.span?.[0] ?? 3.6) / 2;
      for (const s of [-1, 1]) {
        for (const z of [-0.35, 0.35]) k.box(0.1, 2.7, 0.1, CREAM, [s * half, 0, z]);
        for (let i = 0; i < 5; i++) k.box(0.05, 0.05, 0.7, CREAM, [s * half, 0.4 + i * 0.5, 0]);
      }
      const N = 7;
      const on = (t: number): [number, number] => [-Math.cos(t * Math.PI) * half, 2.7 + Math.sin(t * Math.PI) * 0.95];
      for (let i = 0; i < N; i++) {
        const [a, b] = [on(i / N), on((i + 1) / N)];
        const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
        for (const z of [-0.35, 0.35]) k.add(new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.06, 0.1, 0.1), CREAM, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [0, 0, turn]);
        k.box(0.05, 0.05, 0.7, CREAM, [b[0], b[1], 0]);
      }
      for (let i = 0; i < 34; i++) {
        const t = i / 33;
        const [x, y] = t < 0.25 ? [-half, 0.3 + t * 9.6] : t > 0.75 ? [half, 0.3 + (1 - t) * 9.6] : on((t - 0.25) * 2);
        const z = i % 2 ? 0.36 : -0.3;
        k.blob(0.25 + wobble(i) * 0.1, LEAF[i % 3]!, [x, y + 0.04, z], [i, 0, i]);
        if (i % 2) k.blob(0.1, BLOOM[(i >> 1) % 4]!, [x + 0.08, y + 0.12, z + 0.2], [0, i, 0]);
      }
      return true;
    }
    case 'coop': {
      // Hen house on legs with a ramp. The hens are in Ambient.tsx.
      for (const x of [-0.8, 0.8]) for (const z of [-0.5, 0.5]) k.box(0.1, 0.6, 0.1, DARK_WOOD, [x, 0, z]);
      k.box(1.9, 1.05, 1.3, '#c8534a', [0, 0.55, 0]);
      for (let i = 0; i < 5; i++) k.box(0.05, 1.05, 0.03, '#a83f3a', [-0.76 + i * 0.38, 0.55, 0.655]);
      for (const x of [-0.95, 0.95]) for (const z of [-0.65, 0.65]) k.box(0.1, 1.1, 0.1, CREAM, [x, 0.52, z]);
      for (const s of [-1, 1]) k.box(2.3, 0.08, 1, s > 0 ? '#4f8f8a' : '#3f7470', [0, 1.83 - 0.04, s * 0.42], [s * 0.6, 0, 0]);
      for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.001, 0.74, 0.44, 4, 1, true).rotateY(Math.PI / 4).scale(0.02, 1, 1.22), '#c8534a', [s * 0.93, 1.8, 0]);
      k.box(0.56, 0.7, 0.03, CREAM, [0.4, 0.62, 0.67]);
      k.box(0.42, 0.58, 0.04, '#3a2a2c', [0.4, 0.66, 0.67]);
      k.box(0.5, 0.36, 0.04, CREAM, [-0.4, 0.95, 0.67]);
      k.box(0.4, 0.26, 0.05, '#ffc877', [-0.4, 1, 0.67], undefined, 0.95);
      k.box(0.42, 0.05, 1.15, PALE, [0.4, 0.33, 1.14], [0.52, 0, 0]);
      for (let i = 0; i < 4; i++) k.box(0.42, 0.04, 0.05, DARK_WOOD, [0.4, 0.56 - i * 0.14, 0.86 + i * 0.24]);
      return true;
    }
    case 'wheelbarrow': {
      wheel(0.26, 0, 0.27, 0.92, IRON, RUST, 2);
      k.box(0.95, 0.1, 1.2, '#2f7f7a', [0, 0.5, 0]);
      for (const s of [-1, 1]) {
        k.box(0.08, 0.36, 1.2, '#3a9590', [s * 0.5, 0.5, 0], [0, 0, -s * 0.25]);
        k.box(0.07, 0.07, 2.3, PALE, [s * 0.36, 0.42, -0.25], [0.06, 0, 0]);
        k.box(0.08, 0.5, 0.08, IRON, [s * 0.36, 0, -0.45]);
        k.box(1, 0.36, 0.08, '#3a9590', [0, 0.5, s * 0.6], [s * 0.25, 0, 0]);
      }
      const load: [number, number, number, number][] = [[-0.24, 0.76, -0.25, 0.27], [0.22, 0.78, -0.12, 0.3], [-0.12, 0.78, 0.3, 0.28], [0.27, 0.75, 0.36, 0.22], [0.02, 1.04, 0.05, 0.25]];
      load.forEach(([x, y, z, r], i) => {
        k.add(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.78, 1), i % 2 ? '#d9823a' : '#c96a28', [x, y, z], [0, i, 0]);
        k.box(0.05, 0.13, 0.05, LEAF[2], [x, y + r * 0.66, z]);
      });
      // Watering can beside it.
      k.cyl(0.18, 0.2, 0.34, '#e0a63a', [0.95, 0, 0.3], undefined, 9);
      k.box(0.05, 0.42, 0.05, '#e0a63a', [1.14, 0.12, 0.3], [0, 0, -0.8]);
      k.add(new THREE.TorusGeometry(0.15, 0.025, 4, 8, Math.PI), '#b98430', [0.92, 0.33, 0.3]);
      return true;
    }
    case 'meadow': {
      // Tufts and small flowers over a patch of lawn, so grass is never one flat colour (F3).
      const [w, , d] = p.span ?? [8, 0, 6];
      const n = Math.round(w * d * 0.55);
      const seed = p.v * 100;
      for (let i = 0; i < n; i++) {
        const [x, z] = [(wobble(i, seed) - 0.5) * w, (wobble(i, seed + 7) - 0.5) * d];
        const h = 0.2 + wobble(i, 2) * 0.2;
        for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.07, h, 3, 1, true).translate(0, h / 2, 0), i % 3 ? '#9fb95e' : '#748f45', [x + s * 0.07, 0, z], [0, i, -s * 0.35]);
        if (i % 4 === 0) {
          k.box(0.025, h, 0.025, LEAF[0], [x, 0, z]);
          k.add(new THREE.OctahedronGeometry(0.09), BLOOM[(i >> 2) % 4]!, [x, h + 0.05, z]);
        }
      }
      return true;
    }
  }
  return false;
}

/** One hen, facing +z, feet at the origin. */
export function buildHen(k: PropKit) {
  k.add(new THREE.IcosahedronGeometry(0.24, 0).scale(0.8, 0.85, 1.15), '#f2e4cc', [0, 0.36, 0]);
  k.add(new THREE.ConeGeometry(0.13, 0.32, 4), '#d9b48a', [0, 0.52, -0.25], [-0.7, 0, 0]);
  k.add(new THREE.CylinderGeometry(0.07, 0.12, 0.24, 6), '#f2e4cc', [0, 0.58, 0.19], [0.25, 0, 0]);
  k.add(new THREE.IcosahedronGeometry(0.1, 0), '#f6ecd8', [0, 0.72, 0.23]);
  k.box(0.035, 0.1, 0.13, '#d2382c', [0, 0.78, 0.22]);
  k.box(0.05, 0.05, 0.1, '#e8a23a', [0, 0.68, 0.34]);
  for (const s of [-1, 1]) {
    k.box(0.05, 0.17, 0.24, '#d9b48a', [s * 0.19, 0.3, -0.02]);
    k.box(0.03, 0.2, 0.03, '#e8a23a', [s * 0.08, 0, 0.02]);
    k.box(0.025, 0.03, 0.02, '#26232f', [s * 0.088, 0.72, 0.26]);
  }
}

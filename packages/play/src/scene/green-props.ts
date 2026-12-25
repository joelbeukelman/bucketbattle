import * as THREE from 'three';
import type { PlacedProp } from '@bb/world';
import type { PropKit } from './props';
import { painter } from './painter';

const WOOD = '#a8703f';
const DARK_WOOD = '#7a5034';
const SOIL = '#5a4034';
const STONE = '#cbbd9f';
const PATH = '#c9b48c';
const CREAM = '#efe4cc';
const pick = (list: readonly string[], v: number) => list[Math.min(list.length - 1, Math.floor(v * list.length))]!;
const wobble = (i: number, k = 0) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;

/** Garden, park and music-store pieces. Returns false when the kind isn't one of them. */
export function buildGreenProp(k: PropKit, p: PlacedProp): boolean {
  const { rect, disc, ring } = painter(k);
  const len = p.span?.[0] ?? 6;
  switch (p.kind) {
    case 'path': {
      // Trodden sand with a paler middle, so it isn't one flat stripe (F3).
      const d = p.span?.[2] ?? 2;
      rect(len, d, PATH, [0, 0.012, 0], true);
      rect(len, d * 0.5, '#d3c09a', [0, 0.024, 0], true);
      return true;
    }
    case 'path-circle':
      disc(len / 2, PATH, [0, 0.03, 0], true, 28);
      disc(len / 2 - 0.5, '#d3c09a', [0, 0.042, 0], true, 28);
      return true;
    case 'raised-bed': {
      const d = 1.9;
      for (const s of [-1, 1]) {
        k.box(len, 0.5, 0.12, WOOD, [0, 0, (s * d) / 2]);
        k.box(0.12, 0.5, d, DARK_WOOD, [(s * len) / 2, 0, 0]);
      }
      k.box(len - 0.1, 0.4, d - 0.1, SOIL, [0, 0, 0]);
      const crop = Math.floor(p.v * 5) % 5;
      const n = Math.floor(len / 0.8);
      for (let i = 0; i < n; i++)
        for (const z of [-0.45, 0.45]) {
          const x = -len / 2 + (len / n) * (i + 0.5);
          const t = wobble(i, z);
          if (crop === 0) k.blob(0.27 + t * 0.06, i % 2 ? '#8fae58' : '#7a9c50', [x, 0.52, z], [t, i, 0]); // lettuce
          else if (crop === 1) {
            // Tomatoes on canes.
            k.box(0.04, 1.25, 0.04, CREAM, [x, 0.4, z]);
            k.blob(0.28, '#5f8048', [x, 0.85, z], [i, t, 0]);
            k.bud(0.11, '#d2492f', [x + 0.17, 0.78 + t * 0.25, z + 0.2]);
          } else if (crop === 2) k.add(new THREE.ConeGeometry(0.13, 0.95 + t * 0.3, 4).translate(0, 0.45, 0), i % 2 ? '#8aa84c' : '#a3b457', [x, 0.4, z], [0.1 * (t - 0.5), i, 0.15 * (t - 0.5)]); // corn
          else if (crop === 3) {
            // Pumpkins in their leaves.
            k.blob(0.2, '#64854a', [x, 0.48, z], [i, 0, t]);
            if (i % 2) k.add(new THREE.IcosahedronGeometry(0.24, 0).scale(1, 0.75, 1), '#d9823a', [x + 0.2, 0.55, z + 0.1], [0, i, 0]);
          } else {
            k.blob(0.2, '#6d8f4a', [x, 0.5, z], [t, i, 0]);
            k.blob(0.13, pick(['#e07a90', '#f0c04a', '#f2e6d0', '#b06ab0'], t), [x, 0.72, z], [i, 0, t]);
          }
        }
      return true;
    }
    case 'garden-shed': {
      // Hand-built casita (W9): mismatched painted boards, tin roof, a guitar on the wall.
      const boards = ['#4f8f8a', '#d9a04a', '#4f8f8a', '#c8674a', '#5a9a94', '#d9a04a', '#4f8f8a', '#c8674a'];
      k.box(3.9, 2.5, 2.9, '#4a827e', [0, 0.1, 0]);
      boards.forEach((c, i) => k.box(0.46, 2.45, 0.06, c, [-1.75 + i * 0.5, 0.12, 1.46]).box(0.06, 2.45, 0.34, c, [1.96, 0.12, -1.28 + i * 0.366]));
      for (const s of [-1, 1]) k.box(4.7, 0.09, 2.15, s > 0 ? '#a5543c' : '#8f4a38', [0, 2.98 - 0.02, s * 0.95], [s * 0.42, 0, 0]);
      k.box(4.7, 0.1, 0.18, '#7d4030', [0, 3.4, 0]);
      k.box(1.05, 2, 0.08, DARK_WOOD, [-0.8, 0.12, 1.5]);
      k.box(0.08, 0.08, 0.06, '#e6b64a', [-0.42, 1.05, 1.56]);
      k.box(1.1, 0.9, 0.08, CREAM, [0.9, 1.15, 1.49]);
      k.box(0.92, 0.72, 0.09, '#ffc877', [0.9, 1.24, 1.5], undefined, 1);
      k.box(0.06, 0.72, 0.1, CREAM, [0.9, 1.24, 1.51]);
      k.box(1.2, 0.2, 0.3, '#8a5a42', [0.9, 0.92, 1.62]);
      for (let i = 0; i < 4; i++) k.blob(0.15, i % 2 ? '#d9667a' : '#7d9a4c', [0.5 + i * 0.27, 1.17, 1.64], [i, 0, 0]);
      k.box(4.4, 0.12, 1.1, WOOD, [0, 0, 2]);
      // Porch posts and a guitar hung on the side wall.
      for (const s of [-1, 1]) k.box(0.1, 2.35, 0.1, CREAM, [s * 2.05, 0.1, 2.4]);
      k.box(4.5, 0.08, 1.3, '#b9674c', [0, 2.42, 2.05], [0.14, 0, 0]);
      return true;
    }
    case 'greenhouse': {
      const [w, d] = [5.6, 3.4];
      k.box(w, 0.4, d, '#a5745a', [0, 0, 0]);
      k.box(w - 0.12, 1.5, d - 0.12, '#a8c8bf', [0, 0.4, 0]);
      for (const s of [-1, 1]) k.box(w - 0.06, 0.05, 2.02, s > 0 ? '#c2dcd2' : '#9dbdb6', [0, 2.28, s * 0.88], [s * 0.48, 0, 0]);
      const F = '#f0ead8';
      for (let i = 0; i <= 5; i++) {
        const x = -w / 2 + (w / 5) * i;
        for (const s of [-1, 1]) {
          k.box(0.08, 1.5, 0.08, F, [x, 0.4, (s * d) / 2]);
          k.box(0.08, 0.06, 2.1, F, [x, 2.32, s * 0.88], [s * 0.48, 0, 0]);
        }
      }
      for (let i = 0; i <= 3; i++) k.box(0.08, 1.5 + (i % 3 ? 0.55 : 0), 0.08, F, [w / 2, 0.4, -d / 2 + (d / 3) * i]);
      for (const y of [1.15, 1.86]) k.box(w + 0.06, 0.07, d + 0.06, F, [0, y, 0]);
      k.box(w + 0.1, 0.1, 0.12, F, [0, 2.76, 0]);
      // The way in, standing open a crack.
      k.box(1.02, 1.62, 0.05, '#5f8a7a', [w / 2 - 1.62, 0.1, d / 2 + 0.03]);
      for (const s of [-1, 1]) k.box(0.1, 1.72, 0.1, F, [w / 2 - 1.62 + s * 0.52, 0, d / 2 + 0.06]);
      k.box(1.2, 0.1, 0.12, F, [w / 2 - 1.62, 1.68, d / 2 + 0.06]);
      k.box(1.1, 0.08, 0.5, '#c09070', [w / 2 - 1.62, 0, d / 2 + 0.3]);
      for (let i = 0; i < 6; i++) k.blob(0.34, i % 2 ? '#7a9c5c' : '#5f8a58', [-2.2 + i * 0.88, 0.85, d / 2 - 0.22], [i, i, 0]);
      return true;
    }
    case 'scarecrow':
      // Dressed as a one-man band with a pot for a drum (W9).
      k.box(0.1, 2.3, 0.1, DARK_WOOD, [0, 0, 0]);
      k.box(1.9, 0.09, 0.09, DARK_WOOD, [0, 1.6, 0]);
      k.box(0.62, 0.8, 0.32, '#b5524a', [0, 1, 0]);
      for (const s of [-1, 1]) k.box(0.6, 0.24, 0.26, '#c46a58', [s * 0.55, 1.5, 0]).box(0.2, 0.18, 0.1, '#e6c878', [s * 0.92, 1.52, 0]);
      k.blob(0.27, '#e6cf98', [0, 2.12, 0], [0.3, 0, 0]);
      k.cyl(0.48, 0.48, 0.05, '#c99a4e', [0, 2.28, 0], [0.08, 0, 0.06], 9);
      k.cyl(0.18, 0.26, 0.28, '#d8ab5c', [0, 2.3, 0], undefined, 7);
      k.cyl(0.26, 0.22, 0.26, '#9aa3ad', [0, 0.92, 0.32], undefined, 9);
      return true;
    case 'sunflowers': {
      const n = Math.max(2, Math.round(len / 0.75));
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + (len / n) * (i + 0.5);
        const h = 1.6 + wobble(i, 1) * 0.8;
        k.box(0.06, h, 0.06, '#6d8f4a', [x, 0, 0], [0, 0, 0]);
        for (const s of [-1, 1]) k.box(0.36, 0.03, 0.16, '#7d9a4c', [x + s * 0.18, h * 0.5 + s * 0.12, 0.02], [0, 0, s * 0.5]);
        k.add(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8).rotateX(Math.PI / 2), '#e8b23c', [x, h + 0.08, 0.06], [-0.25, 0.35, 0]);
        k.add(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 7).rotateX(Math.PI / 2), '#5a3a2a', [x + 0.01, h + 0.09, 0.075], [-0.25, 0.35, 0]);
      }
      return true;
    }
    case 'picket-fence': {
      const n = Math.max(2, Math.round(len / 0.42));
      for (let i = 0; i < n; i++) k.box(0.2, 0.92 + (i % 2) * 0.1, 0.05, i % 7 === 3 ? '#dba95a' : i % 11 === 5 ? '#7fb0a8' : CREAM, [-len / 2 + (len / n) * (i + 0.5), 0, 0]);
      for (const y of [0.24, 0.66]) k.box(len, 0.08, 0.05, '#d9cbaa', [0, y, -0.05]);
      return true;
    }
    case 'hay-bales': {
      const bale = (x: number, y: number, z: number, r: number) => {
        k.box(1.3, 0.62, 0.74, '#d9b65c', [x, y, z], [0, r, 0]);
        for (const s of [-1, 1]) k.box(0.07, 0.64, 0.76, '#b0823c', [x + Math.cos(r) * s * 0.34, y, z - Math.sin(r) * s * 0.34], [0, r, 0]);
      };
      bale(0, 0, 0, 0.1);
      bale(1.4, 0, 0.15, -0.12);
      bale(0.65, 0.62, 0.05, 0.25);
      bale(-0.5, 0, 1.05, 1.3);
      return true;
    }
    case 'picnic-table':
      for (let i = 0; i < 4; i++) k.box(2.4, 0.07, 0.24, i % 2 ? WOOD : '#b98048', [0, 0.86, -0.42 + i * 0.28]);
      for (const s of [-1, 1]) {
        k.box(2.4, 0.07, 0.34, '#b98048', [0, 0.5, s * 1]);
        for (const z of [-1, 1]) k.box(0.1, 1.02, 0.1, DARK_WOOD, [s * 0.8, 0, z * 0.66], [-z * 0.5, 0, 0]);
        k.box(0.1, 0.09, 2.2, DARK_WOOD, [s * 0.8, 0.42, 0]);
      }
      k.cyl(0.13, 0.1, 0.26, '#d9694f', [0.4, 0.93, 0.05], undefined, 7);
      k.cyl(0.2, 0.15, 0.12, '#4f8f8a', [-0.35, 0.93, -0.1], undefined, 8);
      return true;
    case 'bandstand': {
      // Octagonal park bandstand: stone base, painted posts, striped roof, warm bulbs under the eaves.
      const r = 3.4;
      k.cyl(r + 0.5, r + 0.6, 0.3, STONE, [0, 0, 0], [0, Math.PI / 8, 0], 8);
      k.cyl(r + 0.1, r + 0.15, 0.32, '#b98048', [0, 0.28, 0], [0, Math.PI / 8, 0], 8);
      // Steps at the corner facing the street camera.
      for (let i = 0; i < 2; i++) k.box(2, 0.32 - i * 0.14, 0.5, '#d8c8aa', [2.62 + i * 0.32, 0, 2.62 + i * 0.32], [0, Math.PI / 4, 0]);
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) * (Math.PI / 4);
        const [x, z] = [Math.sin(a) * r * 0.98, Math.cos(a) * r * 0.98];
        k.box(0.17, 2.9, 0.17, CREAM, [x, 0.6, z], [0, a, 0]);
        k.box(0.3, 0.16, 0.3, '#c8674a', [x, 3.3, z], [0, a, 0]);
        const m = (i + 1) * (Math.PI / 4);
        const [mx, mz] = [Math.sin(m) * r * 0.9, Math.cos(m) * r * 0.9];
        // Railing on every side but the steps.
        if (i !== 0) {
          for (const y of [0.72, 1.38]) k.box(2.45, 0.08, 0.08, CREAM, [mx, y, mz], [0, m, 0]);
          for (let j = -2; j <= 2; j++) k.box(0.07, 0.66, 0.07, '#4f8f8a', [mx + Math.cos(m) * j * 0.42, 0.74, mz - Math.sin(m) * j * 0.42], [0, m, 0]);
        }
        k.box(2.6, 0.26, 0.1, '#4f8f8a', [mx, 3.32, mz], [0, m, 0]);
        for (let j = -1; j <= 1; j++) k.add(new THREE.IcosahedronGeometry(0.085, 0), '#ffcf7a', [mx * 1.06 + Math.cos(m) * j * 0.7, 3.26, mz * 1.06 - Math.sin(m) * j * 0.7], undefined, 1.8);
        // Roof: one striped wedge per side.
        const [a0, a1] = [m - Math.PI / 8, m + Math.PI / 8];
        const wedge = (r0: number, y0: number, r1: number, y1: number, c: string) => {
          const at = (ang: number, rr: number, y: number) => [Math.sin(ang) * rr, y, Math.cos(ang) * rr];
          const pos = [...at(a0, r0, y0), ...at(a1, r0, y0), ...at(a1, r1, y1), ...at(a0, r0, y0), ...at(a1, r1, y1), ...at(a0, r1, y1)];
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
          g.computeVertexNormals();
          k.add(g, c);
        };
        wedge(r + 0.75, 3.5, 0.6, 5.1, i % 2 ? '#c8674a' : '#ead9b4');
        wedge(0.95, 5.35, 0.02, 6.1, i % 2 ? '#ead9b4' : '#c8674a');
      }
      k.cyl(0.62, 0.62, 0.32, CREAM, [0, 5.06, 0], undefined, 8);
      k.cyl(4.1, 4.1, 0.03, '#8a5a42', [0, 3.5, 0], [0, Math.PI / 8, 0], 8);
      k.blob(0.16, '#e6b64a', [0, 6.2, 0]);
      return true;
    }
    case 'pond': {
      const r = len / 2;
      disc(r + 0.1, '#7d8f5a', [0, 0.01, 0], true, 20);
      disc(r - 0.35, '#3f7f8c', [0, 0.05, 0], true, 20);
      disc(r * 0.68, '#4f95a0', [0.2, 0.065, -0.1], true, 18);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        k.add(new THREE.IcosahedronGeometry(0.42 + wobble(i) * 0.14, 0).scale(1, 0.6, 1), i % 3 ? '#b5a894' : '#9c9088', [Math.cos(a) * (r - 0.15), 0.1, Math.sin(a) * (r - 0.15)], [0, i, 0]);
      }
      k.cyl(0.95, 0.75, 0.42, STONE, [0, 0, 0], undefined, 10);
      k.cyl(0.8, 0.8, 0.03, '#6fb0b8', [0, 0.42, 0], undefined, 10);
      k.cyl(0.14, 0.2, 1.2, STONE, [0, 0.3, 0], undefined, 7);
      k.cyl(0.48, 0.16, 0.2, STONE, [0, 1.35, 0], undefined, 9);
      for (let i = 0; i < 5; i++) disc(0.24, '#7da05a', [Math.cos(i * 1.3 + 2) * r * 0.62, 0.08, Math.sin(i * 1.3 + 2) * r * 0.62], true, 7);
      // Two ducks.
      [[0.55, 0.45, 0.6], [0.66, 0.2, 1.1]].forEach(([a, b, t]) => {
        const [x, z] = [r * a!, r * b!];
        k.add(new THREE.IcosahedronGeometry(0.2, 0).scale(0.8, 0.7, 1.3), CREAM, [x, 0.16, z], [0, t!, 0]);
        k.blob(0.11, '#3f7a5a', [x + Math.sin(t!) * 0.22, 0.38, z + Math.cos(t!) * 0.22]);
        k.box(0.07, 0.04, 0.1, '#e0a04a', [x + Math.sin(t!) * 0.34, 0.35, z + Math.cos(t!) * 0.34], [0, t!, 0]);
      });
      return true;
    }
    case 'flower-bed': {
      const r = len / 2;
      disc(r, SOIL, [0, 0.03, 0], true, 14);
      const hues = [['#e07a90', '#f2e6d0'], ['#f0b04a', '#d9604a'], ['#b06ab0', '#f0c04a']][Math.floor(p.v * 3) % 3]!;
      const n = Math.round(r * r * 7);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4;
        const d = Math.sqrt((i + 0.5) / n) * (r - 0.2);
        k.blob(0.17, i % 2 ? '#6d8f4a' : '#7d9a4c', [Math.cos(a) * d, 0.13, Math.sin(a) * d], [i, 0, 0]);
        if (i % 3) k.bud(0.125, hues[i % 2]!, [Math.cos(a) * d, 0.32, Math.sin(a) * d], [0, i, i]);
      }
      return true;
    }
    case 'bushes': {
      const n = Math.max(1, Math.round(len / 1.1));
      for (let i = 0; i < n; i++) k.blob(0.55 + wobble(i, 2) * 0.22, pick(['#6d8f4a', '#5f8048', '#84a052', '#b8683f'], wobble(i, p.v)), [-len / 2 + (len / n) * (i + 0.5), 0.36, (wobble(i, 4) - 0.5) * 0.4], [i, i * 2, 0]);
      return true;
    }
    case 'picnic-blanket':
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) rect(0.5, 0.5, (i + j) % 2 ? '#efe4cc' : '#c8534a', [(i - 2) * 0.5, 0.015, (j - 2) * 0.5], true);
      k.box(0.62, 0.32, 0.42, '#b98048', [0.55, 0.02, -0.4], [0, 0.4, 0]);
      k.box(0.66, 0.05, 0.46, '#96622f', [0.55, 0.34, -0.4], [0, 0.4, 0]);
      k.box(0.42, 0.03, 0.42, '#26242e', [-0.4, 0.02, 0.3], [0, 0.2, 0]);
      k.cyl(0.17, 0.17, 0.02, '#e0a63f', [-0.4, 0.05, 0.3], undefined, 10);
      return true;
    case 'dance-floor': {
      // Light-up practice floor outside the music store.
      const d = p.span?.[2] ?? 5;
      const [nx, nz] = [Math.round(len / 0.85), Math.round(d / 0.85)];
      k.box(len + 0.16, 0.06, d + 0.16, '#2b2a3a', [0, 0, 0]);
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const at: [number, number, number] = [-len / 2 + (len / nx) * (i + 0.5), 0.07, -d / 2 + (d / nz) * (j + 0.5)];
          const lit = wobble(i * 7 + j, 3) > 0.55;
          const g = new THREE.PlaneGeometry(len / nx - 0.07, d / nz - 0.07);
          k.add(g, lit ? pick(['#e0609a', '#4fb8c8', '#8a6ad0'], wobble(i + j * 5, 6)) : '#4a4866', at, [-Math.PI / 2, 0, 0], lit ? 0.9 : 0);
        }
      return true;
    }
    case 'speaker-stack':
      for (const [y, h, r] of [[0, 1.1, 0.36], [1.12, 0.72, 0.2]] as const) {
        k.box(0.95, h, 0.7, '#32323f', [0, y, 0]);
        k.add(new THREE.CylinderGeometry(r, r, 0.03, 12).rotateX(Math.PI / 2), '#8c929c', [0, y + h / 2, 0.355]);
        k.add(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.04, 12).rotateX(Math.PI / 2), '#1d1d26', [0, y + h / 2, 0.36]);
        k.box(0.8, 0.04, 0.03, '#e0609a', [0, y + 0.06, 0.35], undefined, 1.4);
      }
      return true;
    case 'neon-note': {
      const [P, C] = ['#ff4fa0', '#4fe3ff'];
      k.box(2.3, 2.1, 0.1, '#2a2436', [0, 0, 0.05]);
      for (const s of [-1, 1]) {
        k.add(new THREE.TorusGeometry(0.27, 0.06, 4, 12).scale(1.2, 0.9, 1), P, [s * 0.5 - 0.1, 0.5, 0.18], [0, 0, 0.3], 2.2);
        k.box(0.08, 1.15, 0.08, C, [s * 0.5 + 0.2, 0.55, 0.18], undefined, 2);
      }
      k.box(1.1, 0.16, 0.08, C, [0.2, 1.62, 0.18], undefined, 2);
      ring(1.02, 0.045, '#8a6ad0', [0, 1.05, 0.13], false, 24);
      return true;
    }
  }
  return false;
}

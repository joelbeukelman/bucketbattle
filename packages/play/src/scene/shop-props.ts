import * as THREE from 'three';
import type { PlacedProp } from '@bb/world';
import type { PropKit } from './props';

type V3 = [number, number, number];
const FRAME = '#f0e2c4';
const DARK = '#2b2836';
const CHROME = '#c9ced6';
const BRASS = '#e6b64a';
const WOOD = '#a8703f';
/** Each shop its own colours. `back` is the wall lit from inside, `pool` where a lamp hits it. */
const MUSIC = { back: '#d98a45', pool: '#ffd596', side: '#a8603a', floor: '#8a3f4a', base: '#2f6f70', panel: '#3f8a88' };
const VINYL = { back: '#35827e', pool: '#ffdc96', side: '#28605f', floor: '#6a3a34', base: '#7a2c4c', panel: '#98405f' };
const DELI = { back: '#e2a94e', pool: '#ffe3a6', side: '#b07a34', floor: '#8a5a34', base: '#1f6a48', panel: '#2f8a5e' };
type Look = typeof MUSIC;
/** Which strokes make each sign letter. */
const GLYPHS: Record<string, string> = { M: 'lrvV', U: 'lrb', S: 'tmbud', I: 'c', C: 'ltb', R: 'ltmUk', E: 'ltmb', O: 'lrtb', D: 'loOq' };
/** Paper and two inks per cover. */
const COVERS = [
  ['#f0b04a', '#d8433a', '#2f4a7a'],
  ['#efe6d2', '#d9667a', '#2f6f70'],
  ['#d8533a', '#f6efe0', '#e6b64a'],
  ['#e58aa8', '#8a5236', '#2b2836'],
  ['#4a3f7a', '#f0c75a', '#4fb8a8'],
  ['#f6efe0', '#e07a3a', '#3d5f9a'],
] as const;

/** The music store's, the record shop's and the corner store's fronts. Local +z points out of the wall. Returns false when the kind isn't one of these. */
export function buildShopProp(k: PropKit, p: PlacedProp): boolean {
  const facing = (r: number, h: number, color: string, at: V3, seg = 14, glow = 0) => k.add(new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2), color, at, undefined, glow);
  /** A drum lying on its side, head towards the street. */
  const drum = (r: number, d: number, shell: string, at: V3, head = '#f6efe0') => {
    facing(r, d, shell, at);
    facing(r * 1.06, 0.03, CHROME, [at[0], at[1], at[2] + d / 2]);
    facing(r * 0.94, 0.03, head, [at[0], at[1], at[2] + d / 2 + 0.012]);
  };
  /** An upright drum or tom. */
  const tom = (r: number, h: number, shell: string, at: V3) => {
    k.cyl(r, r, h, shell, at, undefined, 12);
    k.cyl(r * 1.05, r * 1.05, 0.03, CHROME, [at[0], at[1] + h - 0.02, at[2]], undefined, 12);
    k.cyl(r * 0.95, r * 0.95, 0.02, '#f6efe0', [at[0], at[1] + h + 0.01, at[2]], undefined, 12);
  };
  const cymbal = (x: number, y: number, z: number, r: number, tilt: number) => {
    k.box(0.03, y, 0.03, CHROME, [x, 0.08, z]);
    k.cyl(r * 0.25, r, 0.045, BRASS, [x, y + 0.06, z], [0.3, 0, tilt], 12);
  };
  /** Electric guitar hung on the back wall, body down. */
  const guitar = (x: number, y: number, body: string, plate: string, lean: number, bass = false) => {
    const turn = new THREE.Matrix4().makeRotationZ(lean).setPosition(x, y, 0.09);
    const part = (g: THREE.BufferGeometry, color: string) => k.add(g.applyMatrix4(turn), color);
    const block = (w: number, h: number, d: number, cx: number, cy: number, cz: number) => new THREE.BoxGeometry(w, h, d).translate(cx, cy, cz);
    const neck = bass ? 0.78 : 0.64;
    part(new THREE.CylinderGeometry(0.23, 0.23, 0.08, 9).rotateX(Math.PI / 2), body);
    part(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 8).rotateX(Math.PI / 2).translate(0, 0.21, 0), body);
    for (const s of [-1, 1]) part(new THREE.ConeGeometry(0.075, 0.2, 5).translate(s * 0.13, 0.37, 0), body);
    part(new THREE.CylinderGeometry(0.12, 0.15, 0.02, 7).rotateX(Math.PI / 2).translate(0.03, 0.07, 0.05), plate);
    part(block(0.065, neck, 0.05, 0, 0.3 + neck / 2, 0.04), '#6b4530');
    part(block(0.12, 0.2, 0.05, 0.02, 0.38 + neck, 0.03), body);
    for (const h of [0.05, 0.17]) part(block(0.15, 0.03, 0.03, 0, h, 0.065), DARK);
    part(block(0.15, 0.035, 0.03, 0, -0.08, 0.065), CHROME);
  };
  const pool = (x: number, y: number, r: number, look: Look = MUSIC) => facing(r, 0.012, look.pool, [x, y, 0.028], 18, 1);
  const bay = (w: number, h: number, look: Look) => {
    const deep = 0.5;
    // The bay: glowing back wall, floor on a panelled base, cream frame round the opening.
    k.box(w, h, 0.02, look.back, [0, 0, 0.01], undefined, 0.95);
    k.box(w + 0.16, 0.44, deep + 0.02, look.base, [0, -0.45, deep / 2]);
    const panels = Math.round(w / 0.8);
    for (let i = 0; i < panels; i++) k.box(w / panels - 0.16, 0.26, 0.03, look.panel, [-w / 2 + (w / panels) * (i + 0.5), -0.36, deep + 0.02]);
    k.box(w + 0.26, 0.09, deep + 0.12, FRAME, [0, -0.03, deep / 2]);
    k.box(w - 0.04, 0.03, deep - 0.08, look.floor, [0, 0.06, deep / 2]);
    for (const s of [-1, 1]) {
      k.box(0.09, h, 0.09, FRAME, [(s * w) / 2, 0.04, deep]);
      k.box(0.04, h, deep, look.side, [(s * w) / 2, 0.04, deep / 2]);
    }
    k.box(w + 0.16, 0.1, deep + 0.06, FRAME, [0, h - 0.04, deep / 2]);
  };
  const doorway = (look: Look) => {
    // Panelled frame, two panes, a push bar and an "open" lamp; origin at the foot of the glass.
    k.box(1.5, 0.12, 0.5, '#cbbd9f', [0, -0.35, 0.22]);
    for (const s of [-1, 1]) k.box(0.13, 2, 0.12, FRAME, [s * 0.62, -0.23, 0.04]);
    k.box(1.37, 0.13, 0.12, FRAME, [0, 1.75, 0.04]);
    k.box(1.1, 0.3, 0.05, look.base, [0, -0.2, 0.03]);
    k.box(1, 0.07, 0.05, look.base, [0, 0.62, 0.03]);
    k.box(0.8, 0.05, 0.05, BRASS, [0, 0.67, 0.09]);
    k.box(0.46, 0.24, 0.03, DARK, [0, 1.12, 0.04]);
    for (const y of [1.15, 1.31]) k.box(0.36, 0.025, 0.02, '#4fe3ff', [0, y, 0.06], undefined, 1.8);
    for (let i = 0; i < 4; i++) k.box(0.04, 0.09, 0.02, '#ff4fa0', [-0.12 + i * 0.08, 1.2, 0.06], undefined, 2);
  };
  const poster = (x: number, y: number, paper: string, r: number) => {
    k.box(0.86, 1.16, 0.03, FRAME, [x, y, -0.1], [0, 0, r]);
    k.box(0.76, 1.06, 0.03, paper, [x, y + 0.05, -0.09], [0, 0, r]);
  };
  /** A bin of sleeves, spines and edges showing. */
  const bin = (x: number, from: number) => {
    k.box(0.74, 0.26, 0.34, WOOD, [x, 0.08, 0.3]);
    for (let i = 0; i < 8; i++) k.box(0.05, 0.36, 0.3, COVERS[(from + i) % COVERS.length]![i % 3]!, [x - 0.3 + i * 0.086, 0.16, 0.29], [0, 0, ((i * 5) % 4) * 0.04 - 0.06]);
  };
  /** A record, face out. */
  const record = (x: number, y: number, z: number, r: number, label: string, vinyl = '#26232f') => {
    facing(r, 0.025, vinyl, [x, y, z], 18);
    facing(r * 0.7, 0.01, vinyl === BRASS ? '#c99a34' : '#3d394a', [x, y, z + 0.013], 18);
    facing(r * 0.64, 0.01, vinyl, [x, y, z + 0.016], 18);
    facing(r * 0.36, 0.01, label, [x, y, z + 0.02], 12);
    facing(r * 0.06, 0.01, FRAME, [x, y, z + 0.026], 6);
  };
  /** An album cover: one bold shape each, so a wall of them never repeats (W3). */
  const sleeve = (x: number, y: number, z: number, size: number, art: number, lean = 0) => {
    const [paper, a, c] = COVERS[art % COVERS.length]!;
    k.box(size, size, 0.03, paper, [x, y, z], [lean, 0, 0]);
    const at = (dx: number, dy: number, dz = 0.02): V3 => [x + dx * size, y + dy * size, z + dz + dy * size * lean];
    switch (art % COVERS.length) {
      case 0: // sun over water
        facing(size * 0.27, 0.01, a, at(0, 0.56), 14);
        k.box(size * 0.84, size * 0.28, 0.012, c, at(0, 0.08, 0.028), [lean, 0, 0]);
        break;
      case 1: // stripes
        for (let i = 0; i < 3; i++) k.box(size * 0.13, size * 0.84, 0.01, i % 2 ? c : a, at(-0.26 + i * 0.26, 0.08), [lean, 0, 0]);
        break;
      case 2: // target
        facing(size * 0.38, 0.01, a, at(0, 0.5), 14);
        facing(size * 0.24, 0.01, paper, at(0, 0.5, 0.026), 12);
        facing(size * 0.11, 0.01, c, at(0, 0.5, 0.032), 10);
        break;
      case 3: // a face in shades
        facing(size * 0.27, 0.01, a, at(0, 0.42), 9);
        k.box(size * 0.5, size * 0.13, 0.012, c, at(0, 0.42, 0.028), [lean, 0, 0]);
        k.box(size * 0.62, size * 0.2, 0.012, c, at(0, 0.62, 0.028), [lean, 0, 0]);
        break;
      case 4: // zigzag
        for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(size * 0.34, size * 0.1, 0.012), i % 2 ? c : a, at(-0.3 + i * 0.2, 0.5, 0.026), [lean, 0, i % 2 ? 0.95 : -0.95]);
        break;
      default: // big quarter circles
        for (const s of [-1, 1]) facing(size * 0.21, 0.01, s > 0 ? a : c, at(s * 0.22, 0.5 + s * 0.2), 12);
    }
  };

  switch (p.kind) {
    case 'vinyl-window': {
      const w = p.span?.[0] ?? 3.2;
      bay(w, 1.75, VINYL);
      if (p.v < 0.5) {
        // A gramophone under the lamp, sleeves on the wall, a full bin either side.
        pool(0, 0.86, 0.72, VINYL);
        for (const s of [-1, 1])
          for (const y of [0.62, 1.1]) for (const i of [0, 1]) sleeve(s * (w * 0.3 + i * 0.44 - 0.06), y, 0.04, 0.38, (s > 0 ? 3 : 0) + i * 2 + (y > 1 ? 1 : 0));
        k.box(0.86, 0.3, 0.38, '#7a4a30', [0, 0.08, 0.26]);
        k.box(0.94, 0.05, 0.42, WOOD, [0, 0.38, 0.26]);
        k.box(0.52, 0.2, 0.34, '#9a5a34', [0, 0.43, 0.26]);
        k.cyl(0.24, 0.24, 0.03, '#26232f', [0, 0.63, 0.28], undefined, 16);
        k.cyl(0.08, 0.08, 0.035, '#d8433a', [0, 0.63, 0.28], undefined, 10);
        k.add(new THREE.TorusGeometry(0.2, 0.035, 6, 8, Math.PI), BRASS, [0.02, 0.72, 0.16], [0, 0, 0.4]);
        // Horn: a petalled flare facing the street.
        const horn = new THREE.CylinderGeometry(0.4, 0.06, 0.34, 9, 1, true).rotateX(Math.PI / 2);
        k.add(horn, BRASS, [-0.1, 1.08, 0.3], [0.12, 0.2, 0]);
        facing(0.4, 0.03, '#f0c65a', [-0.09, 1.08, 0.45], 9);
        facing(0.33, 0.012, '#d39a34', [-0.09, 1.08, 0.468], 9);
        facing(0.2, 0.012, '#a86a28', [-0.09, 1.08, 0.476], 9);
        facing(0.09, 0.012, '#5a3a20', [-0.09, 1.08, 0.484], 9);
        for (const s of [-1, 1]) bin(s * w * 0.35, s > 0 ? 2 : 5);
      } else {
        // Gold record in the lamp light, a listening post, leaning new releases.
        pool(0, 0.98, 0.62, VINYL);
        record(0, 0.98, 0.06, 0.46, '#d8433a', BRASS);
        for (const [x, y, c] of [[-0.78, 1.14, '#e0609a'], [0.78, 1.14, '#e6b64a'], [-0.7, 0.6, '#4fb8c8']] as const) record(x, y, 0.05, 0.25, c);
        [0, 1, 2].forEach((i) => sleeve(-w * 0.4 + i * 0.5, 0.08, 0.36, 0.42, i * 2 + 1, -0.18));
        const tx = w * 0.24;
        k.box(0.96, 0.34, 0.38, '#7a4a30', [tx, 0.08, 0.26]);
        k.box(0.74, 0.12, 0.36, FRAME, [tx, 0.42, 0.26]);
        k.cyl(0.17, 0.17, 0.03, '#26232f', [tx - 0.12, 0.54, 0.26], undefined, 16);
        k.cyl(0.06, 0.06, 0.035, '#e0609a', [tx - 0.12, 0.54, 0.26], undefined, 10);
        k.box(0.03, 0.03, 0.26, CHROME, [tx + 0.14, 0.58, 0.28], [0, -0.5, 0]);
        k.box(0.36, 0.7, 0.3, DARK, [w * 0.44, 0.08, 0.24]);
        facing(0.13, 0.02, CHROME, [w * 0.44, 0.3, 0.395]);
        facing(0.09, 0.02, '#1d1d26', [w * 0.44, 0.3, 0.405]);
        facing(0.07, 0.02, CHROME, [w * 0.44, 0.6, 0.395]);
      }
      return true;
    }
    case 'vinyl-door':
      doorway(VINYL);
      poster(-1.27, 0.38, '#e6a83c', -0.03);
      record(-1.27, 1, -0.06, 0.27, '#d8433a');
      k.box(0.5, 0.06, 0.02, DARK, [-1.27, 0.54, -0.07]);
      poster(1.27, 0.36, '#2f6f70', 0.04);
      for (let i = 0; i < 5; i++) k.box(0.08, [0.2, 0.42, 0.6, 0.34, 0.24][i]!, 0.02, i % 2 ? '#e0609a' : '#ffdc96', [1.01 + i * 0.13, 0.58, -0.06]);
      return true;
    case 'music-window': {
      const w = p.span?.[0] ?? 3.2;
      const h = 1.75;
      bay(w, h, MUSIC);
      if (p.v < 0.5) {
        // Drums in the middle, guitars either side.
        pool(0, 0.72, 0.66);
        for (const s of [-1, 1]) pool(s * w * 0.35, 0.8, 0.44);
        guitar(-w * 0.41, 0.52, '#c8323a', FRAME, 0.1);
        guitar(-w * 0.26, 0.6, '#3a9aa0', '#f6efe0', -0.08);
        guitar(w * 0.27, 0.6, '#e0a030', DARK, 0.08);
        guitar(w * 0.41, 0.5, '#5a4a9a', FRAME, -0.1, true);
        drum(0.34, 0.3, '#d8433a', [0, 0.43, 0.26]);
        // A star on the kick head, like the kid's shirt.
        for (let i = 0; i < 2; i++) k.add(new THREE.BoxGeometry(0.2, 0.2, 0.012), BRASS, [0, 0.43, 0.435 + i * 0.003], [0, 0, (i * Math.PI) / 4]);
        for (const s of [-1, 1]) tom(0.15, 0.17, '#d8433a', [s * 0.19, 0.82, 0.24]);
        tom(0.2, 0.34, '#d8433a', [0.52, 0.09, 0.27]);
        tom(0.18, 0.13, CHROME, [-0.5, 0.42, 0.27]);
        k.box(0.03, 0.36, 0.03, CHROME, [-0.5, 0.08, 0.27]);
        cymbal(-0.62, 1.04, 0.2, 0.23, 0.2);
        cymbal(0.6, 1.16, 0.2, 0.26, -0.2);
      } else {
        // Keys, pads and records: Click's side of the shop.
        pool(-w * 0.27, 0.75, 0.62);
        pool(w * 0.13, 1, 0.42);
        pool(w * 0.37, 0.8, 0.46);
        const kx = -w * 0.27;
        for (const s of [-1, 1]) k.box(0.05, 0.86, 0.05, DARK, [kx, 0.1, 0.24], [0, 0, s * 0.72]);
        k.box(1.25, 0.1, 0.32, '#c8323a', [kx, 0.74, 0.25], [0.35, 0, 0]);
        k.box(1.12, 0.03, 0.17, '#f6efe0', [kx, 0.81, 0.32], [0.35, 0, 0]);
        for (let i = 0; i < 13; i++) if (![2, 6, 9].includes(i)) k.box(0.045, 0.03, 0.1, DARK, [kx - 0.51 + i * 0.085, 0.845, 0.295], [0.35, 0, 0]);
        // Records on the wall above the keyboard.
        ['#e0609a', '#4fb8c8', '#e6b64a'].forEach((c, i) => {
          facing(0.17, 0.02, DARK, [kx - 0.42 + i * 0.42, 1.2, 0.05], 14);
          facing(0.07, 0.025, c, [kx - 0.42 + i * 0.42, 1.2, 0.055], 10);
        });
        // Drum machine tilted to the street, a few pads lit.
        const mx = w * 0.13;
        k.box(0.5, 0.34, 0.34, WOOD, [mx, 0.08, 0.24]);
        k.box(0.6, 0.62, 0.09, DARK, [mx, 0.42, 0.26], [-0.22, 0, 0]);
        const lit = ['#ff4fa0', '', '#4fe3ff', '', '', '#8a6ad0', '', '#ff4fa0', '#4fe3ff', '', '#ffcf5a', '', '', '#ff4fa0', '', '#4fe3ff'];
        lit.forEach((c, i) => {
          const y = 0.12 + Math.floor(i / 4) * 0.13;
          k.box(0.11, 0.105, 0.02, c || '#6a6678', [mx - 0.2 + (i % 4) * 0.133, 0.42 + y * 0.976 - 0.05, 0.315 - y * 0.218], [-0.22, 0, 0], c ? 1.3 : 0);
        });
        guitar(w * 0.33, 0.58, '#e0609a', FRAME, 0.1);
        // Headphones on a stand.
        const hx = w * 0.43;
        k.cyl(0.05, 0.13, 0.44, WOOD, [hx, 0.08, 0.28], undefined, 8);
        k.add(new THREE.TorusGeometry(0.15, 0.03, 5, 10, Math.PI), '#4fc8b8', [hx, 0.5, 0.28]);
        for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 9).rotateZ(Math.PI / 2), '#f6efe0', [hx + s * 0.15, 0.47, 0.28]);
      }
      return true;
    }
    case 'music-door': {
      doorway(MUSIC);
      // Gig posters on the wall either side: a sunburst drum and a pair of sticks, one a little crooked.
      poster(-1.27, 0.4, '#2f4a7a', 0.03);
      for (let i = 0; i < 4; i++) k.box(0.62, 0.05, 0.015, BRASS, [-1.29, 1.06, -0.07], [0, 0, (i * Math.PI) / 4]);
      facing(0.2, 0.03, '#d8433a', [-1.29, 1.08, -0.06]);
      facing(0.15, 0.03, FRAME, [-1.29, 1.08, -0.05]);
      for (const y of [0.55, 0.65]) k.box(0.5, 0.05, 0.02, FRAME, [-1.28, y, -0.07]);
      poster(1.27, 0.34, '#d0587e', -0.04);
      for (const s of [-1, 1]) k.box(0.06, 0.66, 0.02, FRAME, [1.27 - s * 0.2, 0.72, -0.07], [0, 0, s * 0.6]);
      facing(0.12, 0.03, '#3a9aa0', [1.27, 0.82, -0.06]);
      k.box(0.5, 0.06, 0.02, BRASS, [1.27, 0.5, -0.07]);
      return true;
    }
    case 'deli-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, DELI);
      pool(0, 0.9, 0.68, DELI);
      /** Tins piled up, one fewer each row. */
      const tins = (x: number, n: number, colors: string[]) => {
        for (let row = 0; row < n; row++)
          for (let i = 0; i < n - row; i++) {
            const at: V3 = [x + (i - (n - row - 1) / 2) * 0.3, 0.08 + row * 0.31, 0.26];
            k.cyl(0.14, 0.14, 0.3, colors[(row + i) % colors.length]!, at, undefined, 7);
            k.box(0.15, 0.1, 0.02, FRAME, [at[0], at[1] + 0.1, at[2] + 0.13]);
          }
      };
      /** A crate of fruit tipped to the street. */
      const fruit = (x: number, colors: string[]) => {
        k.box(0.62, 0.2, 0.34, WOOD, [x, 0.08, 0.28]);
        for (let i = 0; i < 6; i++) k.blob(0.115, colors[i % colors.length]!, [x - 0.2 + (i % 3) * 0.2, 0.32 + Math.floor(i / 3) * 0.06, 0.38 - Math.floor(i / 3) * 0.16], [i, i * 2, 0]);
      };
      if (p.v < 0.5) {
        tins(0, 3, ['#d8433a', '#2f6f9a']);
        fruit(-w * 0.35, ['#e8862e', '#f0a03a']);
        fruit(w * 0.35, ['#c8323a', '#7aa84a']);
        // Sausages on hooks.
        k.box(w * 0.8, 0.035, 0.035, CHROME, [0, 1.52, 0.2]);
        for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) k.cyl(0.06, 0.07, 0.42 + (i % 2) * 0.12, i % 2 ? '#a8432f' : '#7a2f2a', [-w * 0.34 + i * w * 0.136, 1.06 - (i % 2) * 0.12, 0.2], undefined, 5);
      } else {
        fruit(-w * 0.34, ['#7aa84a', '#c8d05a']);
        tins(w * 0.33, 2, ['#e6b64a', '#1f6a48']);
        // Boxes on a shelf, and the cat, who works here.
        k.box(w * 0.86, 0.05, 0.26, WOOD, [0, 1.06, 0.16]);
        for (let i = 0; i < 8; i++) k.box(0.2, 0.34 - (i % 3) * 0.05, 0.14, ['#d8433a', '#2f6f9a', '#e6b64a', '#7a4a8a'][i % 4]!, [-w * 0.36 + i * w * 0.103, 1.11, 0.16]);
        const c = -w * 0.02;
        k.box(0.5, 0.2, 0.36, '#7a4a30', [c, 0.08, 0.26]);
        k.cyl(0.1, 0.18, 0.34, DARK, [c, 0.28, 0.27], undefined, 9);
        k.blob(0.13, DARK, [c, 0.7, 0.3]);
        for (const s of [-1, 1]) {
          k.add(new THREE.ConeGeometry(0.05, 0.12, 4), DARK, [c + s * 0.075, 0.83, 0.3]);
          k.box(0.028, 0.028, 0.02, BRASS, [c + s * 0.05, 0.7, 0.42], undefined, 1.4);
        }
      }
      return true;
    }
    case 'deli-door':
      doorway(DELI);
      // Prices on paper, one corner lifting.
      for (const s of [-1, 1]) {
        poster(s * 1.24, 0.38, s > 0 ? '#f6e6b8' : '#d8433a', s * -0.03);
        for (let i = 0; i < 3; i++) k.box(0.44 - i * 0.08, 0.06, 0.02, s > 0 ? '#c8323a' : FRAME, [s * 1.24 - 0.06, 1.18 - i * 0.18, -0.06]);
        facing(0.13, 0.03, s > 0 ? '#1f6a48' : BRASS, [s * 1.24 + 0.12, 0.62, -0.06]);
      }
      return true;
    case 'music-letters':
    case 'vinyl-letters': {
      // Raised letters along the sign band, each built from the strokes listed in GLYPHS.
      const [word, gap] = p.kind === 'music-letters' ? ['MUSIC', 0.62] : ['RECORDS', 0.5];
      const [H, T, W, D] = [0.42, 0.09, 0.34, 0.07];
      const e = (W - T) / 2;
      const strokes: Record<string, [x: number, y: number, w: number, h: number, turn?: number]> = {
        l: [-e, H / 2, T, H], r: [e, H / 2, T, H], c: [0, H / 2, T, H],
        t: [0, H - T / 2, W, T], m: [0, H / 2, W, T], b: [0, T / 2, W, T],
        u: [-e, H * 0.75, T, H / 2], d: [e, H * 0.25, T, H / 2], U: [e, H * 0.75, T, H / 2],
        v: [-0.062, H * 0.62, 0.075, 0.27, 0.48], V: [0.062, H * 0.62, 0.075, 0.27, -0.48],
        k: [0.07, H * 0.22, T, 0.24, 0.6],
        // D: short bars and a shorter right side, so it isn't an O.
        o: [-0.04, H - T / 2, W - 0.08, T], O: [-0.04, T / 2, W - 0.08, T], q: [e, H / 2, T, H - 0.14],
      };
      [...word].forEach((ch, i) => {
        for (const key of GLYPHS[ch]!) {
          const [x, y, w, h, turn = 0] = strokes[key]!;
          k.add(new THREE.BoxGeometry(w, h, D), '#ffe0a0', [(i - (word.length - 1) / 2) * gap + x, y, 0.03], [0, 0, turn], 1.05);
        }
      });
      return true;
    }
  }
  return false;
}

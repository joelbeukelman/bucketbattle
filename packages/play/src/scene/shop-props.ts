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
const WASH = { back: '#7fd0cf', pool: '#eafff6', side: '#3f9a9c', floor: '#e08a70', base: '#e0735c', panel: '#ee8c74' };
const CUTS = { back: '#d9a05a', pool: '#ffe0a8', side: '#8a4a34', floor: '#5a3a30', base: '#7a2430', panel: '#96313e' };
const SHOE = { back: '#c98f4f', pool: '#ffd996', side: '#7a5230', floor: '#5a4030', base: '#27402f', panel: '#33543f' };
const SOUP = { back: '#f0a04a', pool: '#ffe2a0', side: '#b5602c', floor: '#7a4a2c', base: '#a8431c', panel: '#c25a2a' };
const WHITE = { back: '#e6f0f6', pool: '#ffffff', side: '#cfdde6', floor: '#eef4f7', base: '#dfe9ef', panel: '#eef4f8' };
const GAME = { back: '#3a2a78', pool: '#7a5ad8', side: '#2a2058', floor: '#26203f', base: '#2a2058', panel: '#4a3a9a' };
const RAG = { back: '#e8b46a', pool: '#fff0c4', side: '#b57a3a', floor: '#a8643a', base: '#a85a24', panel: '#c9752f' };
const INK = { back: '#e9dfc6', pool: '#fff8e2', side: '#b9ac90', floor: '#6a6460', base: '#26303f', panel: '#3a4a60' };
const TUBE = { back: '#2f2048', pool: '#57306a', side: '#241a38', floor: '#241c30', base: '#3a2450', panel: '#553270' };
const SHOW = { back: '#7a1f2a', pool: '#e8a05a', side: '#5a1620', floor: '#5a2a24', base: '#6a1a24', panel: '#8f2a34' };
const LOOKS: Record<string, typeof MUSIC> = { wash: WASH, cuts: CUTS, shoe: SHOE, soup: SOUP, white: WHITE, game: GAME, rag: RAG, ink: INK, tube: TUBE, show: SHOW };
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
    case 'wash-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, WASH);
      /** A front loader: ring, dark glass, something bright going round. */
      const machine = (x: number, y: number, wash: string) => {
        k.box(0.62, 0.7, 0.3, FRAME, [x, y, 0.22]);
        facing(0.23, 0.04, CHROME, [x, y + 0.31, 0.38], 14);
        facing(0.18, 0.02, '#2f5a6a', [x, y + 0.31, 0.405], 12);
        k.blob(0.1, wash, [x + 0.03, y + 0.27, 0.38]);
        k.box(0.4, 0.05, 0.02, '#e0735c', [x - 0.06, y + 0.6, 0.38]);
      };
      if (p.v < 0.5) for (const [i, c] of ['#f0b83a', '#e58aa8', '#3d5f9a'].entries()) machine((i - 1) * w * 0.31, 0.08, c);
      else {
        // Folded towels, and a basket.
        machine(w * 0.3, 0.08, '#d8433a');
        machine(w * 0.3, 0.82, '#f6efe0');
        for (let i = 0; i < 4; i++) for (const s of [0, 1]) k.box(0.42 - s * 0.03, 0.1, 0.3, ['#e58aa8', '#f0c75a', '#4fb8a8', '#f6efe0'][(i + s * 2) % 4]!, [-w * 0.36 + s * 0.52, 0.09 + i * 0.105, 0.26]);
      }
      return true;
    }
    case 'cuts-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, CUTS);
      if (p.v < 0.5) {
        // The chair, and the pole by the door.
        k.cyl(0.24, 0.28, 0.07, CHROME, [-0.2, 0.08, 0.28], undefined, 12);
        k.cyl(0.06, 0.06, 0.24, CHROME, [-0.2, 0.14, 0.28]);
        k.box(0.56, 0.14, 0.4, '#a8323c', [-0.2, 0.38, 0.28]);
        k.box(0.52, 0.62, 0.12, '#a8323c', [-0.2, 0.52, 0.12]);
        for (const s of [-1, 1]) k.box(0.07, 0.06, 0.36, CHROME, [-0.2 + s * 0.31, 0.62, 0.28]);
        const x = w * 0.36;
        k.cyl(0.13, 0.13, 0.96, FRAME, [x, 0.34, 0.3], undefined, 12);
        for (let i = 0; i < 5; i++) k.box(0.29, 0.075, 0.27, i % 2 ? '#2f5a9a' : '#d8333f', [x, 0.42 + i * 0.18, 0.3], [0, 0, 0.45]);
        for (const y of [0.24, 1.3]) k.cyl(0.17, 0.17, 0.1, BRASS, [x, y, 0.3], undefined, 12);
      } else {
        // Bottles in front of a round mirror.
        facing(0.44, 0.03, BRASS, [0, 1.02, 0.05], 20);
        facing(0.38, 0.03, '#cfe6ea', [0, 1.02, 0.06], 20);
        for (let i = 0; i < 9; i++) {
          const h = 0.24 + (i % 3) * 0.08;
          k.cyl(0.07, 0.08, h, ['#4fb8a8', '#d8433a', '#f0c75a', '#3d5f9a'][i % 4]!, [(i - 4) * w * 0.1, 0.08, 0.26 + (i % 2) * 0.1], undefined, 8);
          k.cyl(0.025, 0.025, 0.08, DARK, [(i - 4) * w * 0.1, 0.08 + h, 0.26 + (i % 2) * 0.1], undefined, 6);
        }
      }
      return true;
    }
    case 'shoe-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, SHOE);
      const boot = (x: number, y: number, z: number, s: number, c: string, sole = '#3a2a22', heel = false) => {
        k.box(0.44 * s, 0.05 * s, 0.2 * s, sole, [x + 0.05 * s, y + (heel ? 0.05 * s : 0), z]);
        if (heel) k.box(0.12 * s, 0.07 * s, 0.18 * s, sole, [x - 0.1 * s, y, z]);
        k.box(0.4 * s, 0.15 * s, 0.19 * s, c, [x + 0.05 * s, y + 0.05 * s, z]);
        k.box(0.2 * s, (heel ? 0.12 : 0.36) * s, 0.18 * s, c, [x - 0.06 * s, y + 0.18 * s, z]);
      };
      if (p.v < 0.5) {
        // The big wooden boot.
        boot(-0.1, 0.08, 0.28, 2.3, '#b5713a', '#6a3f22');
        for (let i = 0; i < 4; i++) k.box(0.2, 0.035, 0.03, FRAME, [-0.12, 0.62 + i * 0.13, 0.5]);
        boot(w * 0.35, 0.08, 0.28, 1, '#26242e', CHROME, true);
      } else {
        for (const [i, c] of ['#8a3f2c', '#26242e', '#d9b48a'].entries()) {
          const x = (i - 1) * w * 0.3;
          k.box(0.62, 0.3 + (i % 2) * 0.26, 0.34, WOOD, [x, 0.08, 0.24]);
          boot(x - 0.06, 0.38 + (i % 2) * 0.26, 0.26, 1.05, c, i === 1 ? CHROME : '#3a2a22', i > 0);
        }
      }
      return true;
    }
    case 'soup-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, SOUP);
      // Lanterns over everything.
      for (const s of [-1, 0, 1]) {
        k.cyl(0.012, 0.012, 0.2, DARK, [s * w * 0.32, 1.5, 0.26], undefined, 5);
        k.add(new THREE.SphereGeometry(0.15, 10, 7).scale(1, 0.8, 1), '#ffb04a', [s * w * 0.32, 1.38, 0.26], undefined, 1.3);
      }
      const pot = (x: number, r: number, h: number, c: string) => {
        k.cyl(r, r * 0.92, h, c, [x, 0.08, 0.27], undefined, 14);
        k.cyl(r * 1.06, r * 1.06, 0.04, CHROME, [x, 0.08 + h, 0.27], undefined, 14);
        k.cyl(r * 0.92, r * 0.92, 0.02, '#e8a63a', [x, 0.11 + h, 0.27], undefined, 14);
      };
      if (p.v < 0.5) {
        pot(-w * 0.2, 0.3, 0.5, '#a8432f');
        pot(w * 0.22, 0.22, 0.36, '#3f7a6a');
        k.cyl(0.02, 0.02, 0.5, WOOD, [-w * 0.2 + 0.12, 0.5, 0.27], [0, 0, -0.35], 6);
      } else
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - (i % 2); j++) k.cyl(0.18, 0.09, 0.12, j % 2 ? FRAME : ['#d8533a', '#3f7a6a'][i % 2]!, [(i - 1.5) * w * 0.22, 0.09 + j * 0.09, 0.27], undefined, 10);
      return true;
    }
    case 'game-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, GAME);
      // Two cabinets, screens to the street.
      for (const [i, c] of (p.v < 0.5 ? ['#ff5fa8', '#ffd23f'] : ['#4fe3c8', '#ff8a3f']).entries()) {
        const x = (i - 0.5) * w * 0.46;
        k.box(0.78, 1.42, 0.3, '#4a3fb4', [x, 0.08, 0.2]);
        k.box(0.7, 0.18, 0.02, c, [x, 1.28, 0.36], undefined, 1.5);
        k.box(0.6, 0.44, 0.02, '#14122a', [x, 0.76, 0.36]);
        for (let n = 0; n < 4; n++) k.box(0.08, 0.08, 0.01, n % 2 ? '#7df3ff' : c, [x - 0.2 + n * 0.13, 0.84 + (n % 2) * 0.16, 0.375], undefined, 1.7);
        k.box(0.7, 0.06, 0.16, c, [x, 0.6, 0.42], [0.3, 0, 0]);
      }
      return true;
    }
    case 'rag-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, RAG);
      if (p.v < 0.5) {
        // Somebody without a head, in the best jacket.
        pool(0, 0.9, 0.62, RAG);
        k.cyl(0.03, 0.03, 0.4, DARK, [0, 0.08, 0.28]);
        k.box(0.5, 0.62, 0.24, '#d8433a', [0, 0.46, 0.28]);
        for (const s of [-1, 1]) k.box(0.14, 0.56, 0.18, '#d8433a', [s * 0.32, 0.5, 0.28], [0, 0, s * 0.16]);
        for (let i = 0; i < 3; i++) k.box(0.4, 0.05, 0.02, BRASS, [0, 0.62 + i * 0.13, 0.41]);
        k.cyl(0.07, 0.08, 0.1, WOOD, [0, 1.08, 0.28]);
        for (const s of [-1, 1]) k.box(0.5, 0.36, 0.3, s > 0 ? '#2f6f70' : '#7a2f4c', [s * w * 0.35, 0.08, 0.26]);
      } else {
        // A rail, red to blue.
        k.box(w * 0.86, 0.035, 0.035, CHROME, [0, 1.42, 0.26]);
        for (let i = 0; i < 9; i++) k.box(0.13, 0.7 + ((i * 5) % 3) * 0.12, 0.3, ['#c8323a', '#e0733a', '#f0b040', '#e8d060', '#7aa84a', '#3f9a7a', '#3a8aa8', '#3d5f9a', '#7a4a8a'][i]!, [-w * 0.36 + i * w * 0.09, 0.66 - ((i * 5) % 3) * 0.12, 0.26]);
      }
      return true;
    }
    case 'ink-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, INK);
      // Posters: one shape, two inks.
      const inks = ['#e0533a', '#26303f', '#3f9fc4', '#f0c040'];
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * w * 0.29;
        const c = (i + (p.v < 0.5 ? 0 : 2)) % 4;
        k.box(0.62, 0.86, 0.02, '#fbf4e0', [x, 0.66, 0.05], [0, 0, (i - 1) * 0.03]);
        if (i % 2) k.box(0.4, 0.4, 0.012, inks[c]!, [x, 0.98, 0.068], [0, 0, 0.7]);
        else facing(0.21, 0.012, inks[c]!, [x, 1.16, 0.07], 12);
        k.box(0.46, 0.1, 0.012, inks[(c + 1) % 4]!, [x, 0.76, 0.068]);
      }
      if (p.v < 0.5) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(0.5 - i * 0.04, 0.09, 0.32, ['#fbf4e0', '#3f9fc4', '#fbf4e0'][i]!, [s * w * 0.28, 0.09 + i * 0.09, 0.28], [0, i * 0.12, 0]);
      else for (const [i, c] of inks.entries()) k.cyl(0.13, 0.13, 0.26, c, [(i - 1.5) * w * 0.2, 0.09, 0.28], undefined, 9);
      return true;
    }
    case 'tube-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, TUBE);
      const line = (x: number, y: number, long: number, turn: number, c: string) => k.box(0.05, long, 0.04, c, [x - Math.sin(turn) * -long * 0.5, y - Math.cos(turn) * long * 0.5, 0.12], [0, 0, -turn], 1.9);
      const ring = (x: number, y: number, r: number, c: string, arc = Math.PI * 2, turn = 0) => k.add(new THREE.TorusGeometry(r, 0.026, 4, 16, arc), c, [x, y, 0.12], [0, 0, turn], 1.9);
      if (p.v < 0.5) {
        ring(-w * 0.26, 0.98, 0.34, '#ff6ac1');
        ring(-w * 0.26, 0.98, 0.2, '#7df3ff');
        for (const [x, y, t] of [[0.62, 1.26, 0.5], [0.62, 0.98, Math.PI / 2], [0.62, 0.7, 0.5]] as const) line(x, y, 0.42, t, '#ffe25a');
      } else {
        ring(-w * 0.24, 1, 0.32, '#ffe25a', Math.PI * 1.3, 0.9);
        ring(w * 0.22, 0.86, 0.13, '#7df3ff');
        line(w * 0.22 + 0.13, 1.12, 0.52, 0, '#7df3ff');
        line(w * 0.22 + 0.25, 1.32, 0.26, Math.PI / 2, '#7df3ff');
      }
      return true;
    }
    case 'show-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, SHOW);
      // One old poster in a gold frame, bulbs all round it.
      const tall = 1.42;
      k.box(1.12, tall, 0.04, BRASS, [0, 0.16, 0.05]);
      k.box(0.98, tall - 0.14, 0.02, p.v < 0.5 ? '#1f3f5a' : '#e8a04a', [0, 0.23, 0.08]);
      if (p.v < 0.5) {
        facing(0.24, 0.012, '#fff0c4', [0.12, 1.14, 0.1], 14);
        for (let i = 0; i < 3; i++) k.box(0.92, 0.12, 0.012, i % 2 ? '#3f8aa8' : '#2f6a8a', [0, 0.34 + i * 0.13, 0.1], [0, 0, i % 2 ? 0.05 : -0.05]);
      } else {
        facing(0.3, 0.012, '#b3263a', [0, 0.98, 0.1], 9);
        k.box(0.7, 0.12, 0.012, '#3a1a24', [0, 0.42, 0.1]);
      }
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) k.box(0.07, 0.07, 0.03, '#ffe9a8', [s * 0.53, 0.28 + i * 0.36, 0.09], undefined, 1.5);
        if (w > 2) for (let i = 0; i < 3; i++) k.box(0.13, 1.6, 0.1, i % 2 ? '#8f2030' : '#b32a3c', [s * (w / 2 - 0.1 - i * 0.13), 0.08, 0.12]);
      }
      return true;
    }
    case 'white-window': {
      const w = p.span?.[0] ?? 2.8;
      bay(w, 1.75, WHITE);
      if (p.v < 0.5) {
        k.box(w * 0.6, 0.72, 0.05, '#cfdde6', [0, 0.5, 0.12]);
        k.box(w * 0.56, 0.64, 0.02, '#8fd0f0', [0, 0.54, 0.15], undefined, 1.25);
        k.box(w * 0.2, 0.06, 0.02, '#ffffff', [0, 0.84, 0.17], undefined, 1.3);
      } else
        // The same small speaker, over and over.
        for (let i = 0; i < 5; i++) {
          const x = (i - 2) * w * 0.17;
          k.box(0.2, 0.3, 0.2, '#ffffff', [x, 0.09, 0.26]);
          facing(0.06, 0.02, '#b4c4d0', [x, 0.2, 0.365], 10);
        }
      return true;
    }
    case 'wash-door':
    case 'cuts-door':
    case 'shoe-door':
    case 'soup-door':
    case 'white-door':
    case 'game-door':
    case 'rag-door':
    case 'ink-door':
    case 'tube-door':
    case 'show-door':
      doorway(LOOKS[p.kind.split('-')[0]!]!);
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

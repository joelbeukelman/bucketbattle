import * as THREE from 'three';
import type { PlacedProp } from '@bb/world';
import type { PropKit } from './props';

type V3 = [number, number, number];
const FRAME = '#f0e2c4';
const DARK = '#2b2836';
const CHROME = '#c9ced6';
const BRASS = '#e6b64a';
const WOOD = '#a8703f';
/** Lit from inside: warm wall, paler where a lamp hits it. */
const BACK = '#d98a45';
const POOL = '#ffd596';

/** The music store's front. Local +z points out of the wall. Returns false when the kind isn't one of these. */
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
  const pool = (x: number, y: number, r: number) => facing(r, 0.012, POOL, [x, y, 0.028], 18, 1);

  switch (p.kind) {
    case 'music-window': {
      const w = p.span?.[0] ?? 3.2;
      const h = 1.75;
      const deep = 0.5;
      // The bay: glowing back wall, floor on a panelled base, cream frame round the opening.
      k.box(w, h, 0.02, BACK, [0, 0, 0.01], undefined, 0.95);
      k.box(w + 0.16, 0.44, deep + 0.02, '#2f6f70', [0, -0.45, deep / 2]);
      const panels = Math.round(w / 0.8);
      for (let i = 0; i < panels; i++) k.box(w / panels - 0.16, 0.26, 0.03, '#3f8a88', [-w / 2 + (w / panels) * (i + 0.5), -0.36, deep + 0.02]);
      k.box(w + 0.26, 0.09, deep + 0.12, FRAME, [0, -0.03, deep / 2]);
      k.box(w - 0.04, 0.03, deep - 0.08, '#8a3f4a', [0, 0.06, deep / 2]);
      for (const s of [-1, 1]) {
        k.box(0.09, h, 0.09, FRAME, [(s * w) / 2, 0.04, deep]);
        k.box(0.04, h, deep, '#a8603a', [(s * w) / 2, 0.04, deep / 2]);
      }
      k.box(w + 0.16, 0.1, deep + 0.06, FRAME, [0, h - 0.04, deep / 2]);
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
      // Panelled frame, two panes, a push bar and an "open" lamp; origin at the foot of the glass.
      k.box(1.5, 0.12, 0.5, '#cbbd9f', [0, -0.35, 0.22]);
      for (const s of [-1, 1]) k.box(0.13, 2, 0.12, FRAME, [s * 0.62, -0.23, 0.04]);
      k.box(1.37, 0.13, 0.12, FRAME, [0, 1.75, 0.04]);
      k.box(1.1, 0.3, 0.05, '#2f6f70', [0, -0.2, 0.03]);
      k.box(1, 0.07, 0.05, '#2f6f70', [0, 0.62, 0.03]);
      k.box(0.8, 0.05, 0.05, BRASS, [0, 0.67, 0.09]);
      k.box(0.46, 0.24, 0.03, DARK, [0, 1.12, 0.04]);
      for (const y of [1.15, 1.31]) k.box(0.36, 0.025, 0.02, '#4fe3ff', [0, y, 0.06], undefined, 1.8);
      for (let i = 0; i < 4; i++) k.box(0.04, 0.09, 0.02, '#ff4fa0', [-0.12 + i * 0.08, 1.2, 0.06], undefined, 2);
      // Gig posters on the wall either side: a sunburst drum and a pair of sticks, one a little crooked.
      const poster = (x: number, y: number, paper: string, r: number) => {
        k.box(0.86, 1.16, 0.03, FRAME, [x, y, -0.1], [0, 0, r]);
        k.box(0.76, 1.06, 0.03, paper, [x, y + 0.05, -0.09], [0, 0, r]);
      };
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
    case 'music-letters': {
      // MUSIC in raised blocks along the sign band.
      const [H, T, W, D] = [0.42, 0.09, 0.34, 0.07];
      const bar = (cx: number, x: number, y: number, w: number, h: number, r = 0) => k.add(new THREE.BoxGeometry(w, h, D), '#ffe0a0', [cx + x, y, 0.03], [0, 0, r], 1.05);
      const e = (W - T) / 2;
      [...'MUSIC'].forEach((ch, i) => {
        const c = (i - 2) * 0.62;
        if (ch === 'I') return bar(c, 0, H / 2, T, H);
        if (ch !== 'S') bar(c, -e, H / 2, T, H);
        if (ch === 'M') {
          bar(c, e, H / 2, T, H);
          for (const s of [-1, 1]) bar(c, s * 0.062, H * 0.62, 0.075, 0.27, s * -0.48);
          return;
        }
        if (ch === 'U') bar(c, e, H / 2, T, H);
        bar(c, 0, T / 2, W, T);
        if (ch === 'U') return;
        bar(c, 0, H - T / 2, W, T);
        if (ch === 'S') {
          bar(c, 0, H / 2, W, T);
          bar(c, -e, H * 0.75, T, H / 2);
          bar(c, e, H * 0.25, T, H / 2);
        }
      });
      return true;
    }
  }
  return false;
}

import * as THREE from 'three';
import type { Cover, StationDef } from '@bb/schema';

const SIZE = 256;
const [INK, CREAM] = ['#2b2836', '#fff1d6'];
type Ctx = CanvasRenderingContext2D;

const disc = (c: Ctx, x: number, y: number, r: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
const slab = (c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const shape = (c: Ctx, points: number[][], fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x!, y!));
  c.fill();
};

/** Each picture fills the sleeve and leaves the top 70 for the name. A few flat shapes, like the rest of the city (W6). */
const PICTURES: Record<Cover, { back: string; ink: string; draw: (c: Ctx) => void }> = {
  bunting: {
    back: '#ff6b6b',
    ink: CREAM,
    draw(c) {
      for (let i = 0; i < 7; i++) shape(c, [[i * 38 - 4, 78 + Math.sin((i + 0.5) / 2.2) * 14], [i * 38 + 30, 78 + Math.sin((i + 1) / 2.2) * 14], [i * 38 + 13, 116 + Math.sin((i + 0.7) / 2.2) * 14]], ['#ffd23f', '#2f6f70', CREAM][i % 3]!);
      slab(c, 78, 128, 100, 40, 12, INK);
      slab(c, 88, 138, 80, 40, 6, '#ff6b6b');
      slab(c, 36, 150, 184, 88, 14, INK);
      for (const x of [80, 176]) for (const [r, f] of [[34, CREAM], [24, '#2f6f70'], [9, '#ffd23f']] as const) disc(c, x, 194, r, f);
      slab(c, 114, 162, 28, 16, 3, '#ffd23f');
    },
  },
  keys: {
    back: '#ffd23f',
    ink: INK,
    draw(c) {
      slab(c, 26, 92, 204, 134, 18, '#c23b3b');
      slab(c, 26, 92, 204, 40, 18, '#e0574a');
      for (let i = 0; i < 7; i++) slab(c, 42 + i * 25, 138, 22, 74, 4, i === 2 || i === 4 ? '#bfe3dc' : CREAM);
      for (const i of [0, 1, 3, 4, 5]) slab(c, 58 + i * 25, 138, 14, 42, 3, INK);
      for (const x of [46, 194]) slab(c, x, 226, 16, 30, 0, '#8f2a2e');
    },
  },
  sunset: {
    back: '#5a3a6e',
    ink: CREAM,
    draw(c) {
      ['#a84a68', '#e2665a', '#f4934e'].forEach((f, i) => slab(c, 0, 82 + i * 30, SIZE, 100, 0, f));
      disc(c, 128, 172, 62, '#ffd98a');
      slab(c, 0, 176, SIZE, 80, 0, '#2f4a6e');
      for (let i = 0; i < 5; i++) slab(c, 74 + i * 9, 184 + i * 14, 108 - i * 18, 6, 3, '#ffd98a');
      shape(c, [[0, 176], [0, 128], [30, 128], [30, 150], [52, 150], [52, 176]], INK);
      shape(c, [[SIZE, 176], [SIZE, 112], [226, 112], [226, 140], [206, 140], [206, 176]], INK);
    },
  },
  cat: {
    back: '#e58fd0',
    ink: INK,
    draw(c) {
      for (let i = 0; i < 8; i++) {
        const f = i % 2 ? CREAM : '#2f8a78';
        slab(c, i * 32, 76, 32, 34, 0, f);
        disc(c, i * 32 + 16, 110, 16, f);
      }
      slab(c, 0, 226, SIZE, 30, 0, '#8a3f7a');
      c.strokeStyle = INK;
      c.lineWidth = 12;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(186, 206, 26, 1.4, 5.2, true);
      c.stroke();
      shape(c, [[84, 228], [96, 170], [160, 170], [180, 228]], INK);
      disc(c, 128, 164, 32, INK);
      for (const s of [-1, 1]) {
        shape(c, [[128 + s * 30, 158], [128 + s * 28, 118], [128 + s * 6, 138]], INK);
        disc(c, 128 + s * 13, 162, 7, '#ffd23f');
        disc(c, 128 + s * 13, 162, 3, INK);
      }
    },
  },
  tunnel: {
    back: '#24403a',
    ink: '#b9e88f',
    draw(c) {
      ['#3a6a4c', '#5c9a55', '#8fd16a', '#24403a'].forEach((f, i) => {
        const r = 112 - i * 24;
        disc(c, 128, 190, r, f);
        slab(c, 128 - r, 190, r * 2, 80, 0, f);
      });
      slab(c, 98, 166, 60, 70, 14, CREAM);
      slab(c, 106, 176, 44, 24, 4, INK);
      for (const x of [110, 146]) disc(c, x, 216, 7, '#ffd23f');
      shape(c, [[104, 236], [152, 236], [176, SIZE], [80, SIZE]], INK);
    },
  },
  handheld: {
    back: '#3f7fd0',
    ink: CREAM,
    draw(c) {
      for (const [x, y] of [[20, 96], [226, 120], [30, 214], [214, 226], [216, 84]] as const) slab(c, x, y, 12, 12, 0, '#9fd8ff');
      slab(c, 66, 82, 124, 168, 16, CREAM);
      slab(c, 80, 96, 96, 76, 6, INK);
      slab(c, 88, 104, 80, 60, 2, '#b5d96a');
      // A heart, in pixels.
      ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].forEach((row, y) => [...row].forEach((p, x) => p === '#' && slab(c, 107 + x * 6, 116 + y * 6, 6, 6, 0, '#2f5a3a')));
      slab(c, 88, 200, 36, 12, 2, INK);
      slab(c, 100, 188, 12, 36, 2, INK);
      disc(c, 146, 214, 9, '#e0574a');
      disc(c, 168, 198, 9, '#e0574a');
    },
  },
};

const fonts = () => document.fonts.load("40px 'Bucket Cut'").catch(() => {});

/** A record's sleeve, front side. */
export function coverOf({ name, record }: StationDef): THREE.CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const { back, ink, draw } = PICTURES[record!.cover];
  const paint = () => {
    const c = canvas.getContext('2d')!;
    slab(c, 0, 0, SIZE, SIZE, 0, back);
    draw(c);
    c.fillStyle = ink;
    c.textAlign = 'center';
    let size = 40;
    do c.font = `${size}px 'Bucket Cut', system-ui, sans-serif`;
    while (c.measureText(name).width > SIZE - 24 && --size > 12);
    c.fillText(name, SIZE / 2, 50);
    texture.needsUpdate = true;
  };
  paint();
  // Again in the game's own lettering, should that still be on its way.
  void fonts().then(paint);
  return texture;
}

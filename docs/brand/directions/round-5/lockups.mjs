/**
 * Round five lockups: BUCKET stacked over BATTLE in six slab serifs with a subtle 3D (thin outline, a shallow side
 * wall, soft highlight and shadow), paired with the red drum render (icon view, crossed sticks).
 * Usage (repo root): NODE_PATH=<scratch>/node_modules ARCHIVO=<ttf> node docs/brand/directions/round-5/lockups.mjs <icons dir>
 * Writes NN-name/{type.svg, type.png, lockup-vertical.png, lockup-horizontal.png} and lockups-sheet.png.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svg, dimensional, blurDefs, C, textPath, textWidth } from '../lib.mjs';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');
const { Resvg } = require('@resvg/resvg-js');
const here = dirname(fileURLToPath(import.meta.url));
const ICONS = process.argv[2] ?? join(here, 'icons');
const archivo = process.env.ARCHIVO;
const fontOpts = archivo && existsSync(archivo) ? { fontFiles: [archivo], loadSystemFonts: false, defaultFontFamily: 'Archivo' } : { loadSystemFonts: true };
const png = (s, w) => new Resvg(s, { fitTo: { mode: 'width', value: w }, font: fontOpts }).render().asPng();
const uri = (b) => 'data:image/png;base64,' + b.toString('base64');

const fonts = {};
const font = (n) => { if (!fonts[n]) { const b = readFileSync(join(here, 'fonts', `${n}.ttf`)); fonts[n] = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } return fonts[n]; };
/** A line of type as one path, its width and its cap height, at a size. */
const line = (fname, s, size, track = 0) => {
  const f = font(fname); let x = 0, d = '';
  const gs = f.stringToGlyphs(s);
  gs.forEach((g, i) => { d += g.getPath(x, 0, size).toPathData(2); x += g.advanceWidth * size / f.unitsPerEm + track; if (i < gs.length - 1) x += f.getKerningValue(g, gs[i + 1]) * size / f.unitsPerEm; });
  const cap = -f.charToGlyph('H').getPath(0, 0, size).getBoundingBox().y1;
  return { d, w: x - track, cap };
};
/** BUCKET over BATTLE, both lines set to the same width W, as path markup with the top-left at 0,0. */
const stack = (fname, W, o = {}) => {
  const t = o.track ?? 0.02;
  const probe = (s) => line(fname, s, 100, 100 * t).w / 100;
  const a = line(fname, 'BUCKET', W / probe('BUCKET'), (W / probe('BUCKET')) * t);
  const b = line(fname, 'BATTLE', W / probe('BATTLE'), (W / probe('BATTLE')) * t);
  const gap = Math.max(a.cap, b.cap) * (o.gap ?? 0.2);
  const y1 = a.cap, y2 = a.cap + gap + b.cap;
  const top = `<path d="${a.d}" transform="translate(0 ${y1.toFixed(1)})"/>`, bot = `<path d="${b.d}" transform="translate(0 ${y2.toFixed(1)})"/>`;
  return { top, bot, both: top + bot, w: W, h: y2, split: a.cap + gap / 2 };
};

const STYLES = [
  { slug: '01-cream-slab', name: 'Cream slab', font: 'AlfaSlabOne-Regular', label: 'Alfa Slab One',
    face: [[0, '#fffdf6'], [0.6, '#fbf4e6'], [1, '#efe2c8']], outline: C.bink, depthColor: '#c32233', depthColor2: '#7d1320', lo: '#c9b89a', note: 'Cream letters on a red side wall, like the bucket itself.' },
  { slug: '02-ink-slab', name: 'Ink slab', font: 'RobotoSlab-Max', label: 'Roboto Slab Black', track: 0.03,
    face: [[0, '#3a3a42'], [1, '#1d1d22']], outline: '#111114', depthColor: '#2a8c86', depthColor2: '#1f6f6a', lo: '#000000', hi: '#8a8a96', note: 'Near-black with a teal edge; cream on dark grounds.',
    dark: { face: [[0, '#fffdf6'], [0.6, '#fbf4e6'], [1, '#efe2c8']], outline: '#0b0b0d', lo: '#c9b89a', hi: '#ffffff' } },
  { slug: '03-sunset-slab', name: 'Sunset slab', font: 'Bitter-Max', label: 'Bitter Black',
    face: [[0, '#ffe58a'], [0.45, '#ffd23f'], [1, '#ff9f1c']], outline: C.bink, depthColor: '#d9541f', depthColor2: '#8c2a16', lo: '#d07a10', note: 'Yellow to orange, the icon sky in the letters.' },
  { slug: '04-teal-slab', name: 'Teal slab', font: 'Podkova-Max', label: 'Podkova ExtraBold', track: 0.03,
    face: [[0, '#8ff0e5'], [0.5, '#2fc6b8'], [1, '#22a69a']], outline: '#103a38', depthColor: '#1f6f6a', depthColor2: '#0f3f3c', lo: '#178c82', note: 'The level’s own teal, wide and geometric.' },
  { slug: '05-red-slab', name: 'Red slab', font: 'Rokkitt-Max', label: 'Rokkitt Black', track: 0.01,
    face: [[0, '#ff7680'], [0.5, '#e63946'], [1, '#c32233']], outline: C.bink, depthColor: '#8c1424', depthColor2: '#5a0d18', lo: '#a01b2a', note: 'Bucket red, the same plastic as the drum.' },
  { slug: '06-two-tone-slab', name: 'Two-tone slab', font: 'ZillaSlab-Bold', label: 'Zilla Slab Bold', track: 0.02, twoTone: true,
    face: [[0, '#ffb39c'], [0.5, '#ff7a59'], [1, '#e85a3a']], face2: [[0, '#fffdf6'], [1, '#efe2c8']], outline: C.bink, depthColor: '#2a8c86', depthColor2: '#1f6f6a', lo: '#c84a2c', lo2: '#c9b89a', note: 'Coral BUCKET over cream BATTLE, a teal side wall.' },
];

/** The type with a subtle 3D, as SVG markup in its own box (with room for the extrusion and shadow). */
function typeArt(st0, W, dark = false) {
  const st = dark && st0.dark ? { ...st0, ...st0.dark } : st0;
  const s = stack(st.font, W, { track: st.track ?? 0.02 });
  const k = W / 900;
  const opt = (face, lo) => ({ face, outline: st.outline, outlineW: 4.2 * k, depth: 9 * k, depthColor: st.depthColor, depthColor2: st.depthColor2, lo, loOpacity: 0.45, hi: st.hi ?? '#ffffff', hiOpacity: 0.55, hiOff: 2.6 * k, loOff: 3.2 * k, shadowOpacity: 0.22, shadowDy: 10 * k, blurId: 'soft' });
  const parts = st.twoTone ? [dimensional(s.top, opt(st.face, st.lo)), dimensional(s.bot, opt(st.face2, st.lo2))] : [dimensional(s.both, opt(st.face, st.lo))];
  const pad = 30 * k;
  return { defs: parts.map((p) => p.defs).join('') + blurDefs(7 * k, 'soft'), body: parts.map((p) => p.body).join(''), w: W + pad * 2, h: s.h + pad * 2 + 14 * k, pad };
}

const drumPng = readFileSync(join(ICONS, 'drum-cutout.png'));
const dSize = (() => { const b = drumPng; return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; })();
const DRUM = uri(drumPng);

mkdirSync(here, { recursive: true });
const made = [];
for (const st of STYLES) {
  const dir = join(here, st.slug); mkdirSync(dir, { recursive: true });
  const t = typeArt(st, 900);
  const typeSvg = svg(`${-t.pad} ${-t.pad} ${t.w} ${t.h}`, t.body, t.defs, 1800);
  writeFileSync(join(dir, 'type.svg'), typeSvg);
  writeFileSync(join(dir, 'type.png'), png(typeSvg, 1800));
  // Vertical: the drum over the stack.
  const dw = 640, dh = dw * dSize.h / dSize.w;
  const vW = 1000, vH = dh + 40 + t.h + 40;
  const vert = svg(`0 0 ${vW} ${vH}`, `<image href="${DRUM}" x="${(vW - dw) / 2}" y="20" width="${dw}" height="${dh}"/><g transform="translate(${(vW - t.w) / 2 + t.pad} ${dh + 40 + t.pad})">${t.body}</g>`, t.defs, 1600);
  writeFileSync(join(dir, 'lockup-vertical.png'), png(vert, 1600));
  // Horizontal: the drum beside the stack.
  const hh = t.h, hdw = hh * 1.05 * dSize.w / dSize.h, hW = hdw + 40 + t.w + 20;
  const horiz = svg(`0 0 ${hW} ${hh + 40}`, `<image href="${DRUM}" x="10" y="${20 + (hh - hdw * dSize.h / dSize.w) / 2}" width="${hdw}" height="${hdw * dSize.h / dSize.w}"/><g transform="translate(${hdw + 40 + t.pad} ${20 + t.pad})">${t.body}</g>`, t.defs, 2000);
  writeFileSync(join(dir, 'lockup-horizontal.png'), png(horiz, 2000));
  let vertDark = vert;
  if (st.dark) {
    const td = typeArt(st, 900, true);
    vertDark = svg(`0 0 ${vW} ${vH}`, `<image href="${DRUM}" x="${(vW - dw) / 2}" y="20" width="${dw}" height="${dh}"/><g transform="translate(${(vW - td.w) / 2 + td.pad} ${dh + 40 + td.pad})">${td.body}</g>`, td.defs, 1600);
    writeFileSync(join(dir, 'lockup-vertical-on-dark.png'), png(vertDark, 1600));
    const tds = svg(`${-td.pad} ${-td.pad} ${td.w} ${td.h}`, td.body, td.defs, 1800);
    writeFileSync(join(dir, 'type-on-dark.svg'), tds);
  }
  made.push({ st, vert: uri(png(vert, 900)), vertDark: uri(png(vertDark, 900)), vW, vH, horiz: uri(png(horiz, 1200)), hW, hH: hh + 40 });
  console.log(st.slug);
}

// Sheet: each style on cream and on night, with the horizontal lockup under them.
const CW = 760, M = 56, RH = 760;
const W = M * 4 + CW * 3, H = 190 + STYLES.length * (RH + 80);
const fit = (u, iw, ih, x, y, w, h) => { const s = Math.min(w / iw, h / ih); return `<image href="${u}" x="${x + (w - iw * s) / 2}" y="${y + (h - ih * s) / 2}" width="${iw * s}" height="${ih * s}"/>`; };
const text = (s, x, y, size, fill) => `<text x="${x}" y="${y}" font-family="Archivo" font-size="${size}" fill="${fill}">${s.replace(/&/g, '&amp;')}</text>`;
let b = `<rect width="${W}" height="${H}" fill="#fbf4e6"/>` + `<path d="${textPath('BUCKET BATTLE', M, 104, 64, 2)}" fill="${C.ink}"/><path d="${textPath('ROUND 5 · ICON DRUM + SLAB LOCKUPS', M + textWidth('BUCKET BATTLE', 64, 2) + 30, 104, 64, 2)}" fill="${C.coral}"/>`;
b += text('The red drum render with crossed sticks, over BUCKET and BATTLE stacked in six slab serifs with a subtle 3D. The live logo is unchanged.', M, 150, 26, '#5a4e45');
made.forEach(({ st, vert, vertDark, vW, vH, horiz, hW, hH }, i) => {
  const y = 190 + i * (RH + 80);
  b += `<rect x="${M}" y="${y}" width="${CW}" height="${RH - 40}" rx="28" fill="#ffffff" stroke="#eadfcb" stroke-width="2"/>` + fit(vert, vW, vH, M + 40, y + 30, CW - 80, RH - 100);
  b += `<rect x="${M * 2 + CW}" y="${y}" width="${CW}" height="${RH - 40}" rx="28" fill="#15181d"/>` + fit(vertDark, vW, vH, M * 2 + CW + 40, y + 30, CW - 80, RH - 100);
  b += `<rect x="${M * 3 + CW * 2}" y="${y}" width="${CW}" height="${RH - 40}" rx="28" fill="#2f6e6e"/>` + fit(horiz, hW, hH, M * 3 + CW * 2 + 30, y + 30, CW - 60, RH - 100);
  b += text(`${st.slug.slice(0, 2)}  ${st.name} · ${st.label}`, M, y + RH + 4, 30, C.ink) + text(st.note, M + 560, y + RH + 4, 24, '#6a5d52');
});
writeFileSync(join(here, 'lockups-sheet.png'), png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${b}</svg>`, W));
console.log('lockups-sheet');

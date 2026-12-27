/**
 * Shared drawing helpers for the logo directions: the game's cut letters, Bucket Cut lettering as outlines,
 * dimensional "game logo" lettering (outline, extrusion, gradient, highlight), drumsticks, bursts and the bucket drum.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');

export const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, '..', '..', '..');
const src = readFileSync(join(root, 'packages/play/src/home/Wordmark.tsx'), 'utf8');

export const CUT = Object.fromEntries([...src.matchAll(/^\s+([A-Z]): '([^']+)',$/gm)].map((m) => [m[1], m[2]]));
const list = (name) => JSON.parse(src.match(new RegExp(`const ${name} = (\\[[^\\]]+\\])`))[1].replace(/'/g, '"'));
export const FILL = list('FILL');
export const TILT = list('TILT');
export const U_EDGE = 'M4 22C2 -6 58 -6 56 22L50 79L11 80Z';
export const U_BODY = 'M2 17L58 15L50 79L11 80Z';
export const HANDLE = 'M6 22C4 -4 56 -4 54 22';

export const C = {
  ink: '#1c1714', bink: '#1d1d22', cream: '#fbf4e6', paper: '#f6f3ec',
  yellow: '#ffd23f', orange: '#ff9f1c', teal: '#2fc6b8', coral: '#ff7a59',
  red: '#e63946', rim: '#ff8088', shade: '#b8202f', slot: '#7d1320', brick: '#b8432f', amber: '#f5b13d',
  wood: '#f0c17a', woodShade: '#cf9348', deepTeal: '#1f6f6a',
};

// --- Bucket Cut -------------------------------------------------------------------------------
const css = readFileSync(join(root, 'packages/play/src/type/bucket-cut.css'), 'utf8');
const fontBuf = Buffer.from(css.match(/base64,([A-Za-z0-9+/=]+)/)[1], 'base64');
export const font = opentype.parse(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.byteLength));
export const textWidth = (s, size, track = 0) => [...s].reduce((w, ch) => w + font.charToGlyph(ch).advanceWidth * size / 1000 + track, 0) - track;
export const textPath = (s, x, y, size, track = 0) => {
  let d = '';
  for (const ch of s) { const g = font.charToGlyph(ch); d += g.getPath(x, y, size).toPathData(2); x += g.advanceWidth * size / 1000 + track; }
  return d;
};
/** Each glyph of a line as its own path, for per-letter tilt: [{ d, x, w }] in a 1000-unit em at size. */
export const glyphs = (s, size, track = 0) => {
  let x = 0; const out = [];
  for (const ch of s) { const g = font.charToGlyph(ch); const w = g.advanceWidth * size / 1000; out.push({ ch, d: g.getPath(0, 0, size).toPathData(2), x, w }); x += w + track; }
  return out;
};
export const arcText = (s, cx, cy, r, size, centreDeg, top, track = 0) => {
  const total = textWidth(s, size, track);
  const span = (total / r) * (180 / Math.PI);
  let a = top ? centreDeg - span / 2 : centreDeg + span / 2;
  let out = '';
  for (const ch of s) {
    const w = font.charToGlyph(ch).advanceWidth * size / 1000;
    const step = (w / r) * (180 / Math.PI);
    const mid = top ? a + step / 2 : a - step / 2;
    const rad = (mid - 90) * Math.PI / 180;
    const px = cx + r * Math.cos(rad), py = cy + r * Math.sin(rad);
    const glyph = font.charToGlyph(ch).getPath(-w / 2, top ? 0 : size * 0.72, size).toPathData(2);
    out += `<path d="${glyph}" transform="translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${(top ? mid : mid - 180).toFixed(2)})"/>`;
    const gap = (track / r) * (180 / Math.PI);
    a = top ? a + step + gap : a - step - gap;
  }
  return out;
};

// --- Small helpers ------------------------------------------------------------------------------
let seed = 7;
export const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const reseed = (s) => { seed = s; };
export const p = (d, a = '') => `<path d="${d}" ${a}/>`;
export const poly = (pts) => 'M' + pts.map(([x, y]) => `${(+x).toFixed(1)} ${(+y).toFixed(1)}`).join('L') + 'Z';
export const svg = (viewBox, body, defs = '', w = 1600) => {
  const [, , vw, vh] = viewBox.split(' ').map(Number);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${Math.round(w * vh / vw)}" role="img" aria-label="Bucket Battle">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`;
};
let uid = 0;
export const id = (k = 'g') => `${k}${++uid}`;
export const lin = (stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, units = '') => {
  const n = id('lg');
  return [n, `<linearGradient id="${n}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${units ? ` gradientUnits="${units}"` : ''}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a !== 1 ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`];
};
export const rad = (stops, cx = 0.5, cy = 0.5, r = 0.5, units = '', fx, fy) => {
  const n = id('rg');
  return [n, `<radialGradient id="${n}" cx="${cx}" cy="${cy}" r="${r}"${fx != null ? ` fx="${fx}" fy="${fy}"` : ''}${units ? ` gradientUnits="${units}"` : ''}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a !== 1 ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`];
};

/** The bucket in colour, flat, as the kit draws it. */
export const bucketFlat = (handle = C.bink) => p(HANDLE, `fill="none" stroke="${handle}" stroke-width="5"`)
  + p(U_BODY, `fill="${C.red}"`) + p('M2 17L58 15L57 28L4 30Z', `fill="${C.rim}"`)
  + p('M11 20L49 19L48 25L12 26Z', `fill="${C.slot}"`) + p('M34 29L57 28L50 79L36 80Z', `fill="${C.shade}"`);

/** The kit letter in three layers (paper edge, ink shadow, colour). */
export const cutLetter = (l, fill, o = {}) => {
  const paperW = o.paperW ?? 19, inkW = o.inkW ?? 9, paper = o.paper ?? C.paper, ink = o.ink ?? C.bink, sh = o.shadow ?? [2, 5];
  const d = l === 'U' ? U_BODY : CUT[l], edge = l === 'U' ? U_EDGE : CUT[l];
  let s = '';
  if (!o.noPaper) s += p(edge, `fill="${paper}" stroke="${paper}" stroke-width="${paperW}" stroke-linejoin="round" transform="translate(1.5 4)"`);
  if (!o.noShadow) s += p(d, `fill="${ink}" fill-rule="evenodd" stroke="${ink}" stroke-width="${inkW}" stroke-linejoin="round" transform="translate(${sh[0]} ${sh[1]})"`);
  s += l === 'U' ? bucketFlat(o.handle) : p(d, `fill="${fill}" fill-rule="evenodd"`);
  return s;
};

export const twoLine = (dx = 63, dy = 90) => [...'BUCKET', ...'BATTLE'].map((l, i) => {
  const row = Math.floor(i / 6);
  return { l, i, x: (i % 6) * dx + row * 4, y: row * dy, r: TILT[i] };
});
export const at = ({ x, y, r = 0, s = 1 }, body, ox = 30, oy = 40) => `<g transform="translate(${x} ${y}) rotate(${r} ${ox} ${oy})${s !== 1 ? ` translate(${ox} ${oy}) scale(${s}) translate(${-ox} ${-oy})` : ''}">${body}</g>`;

/**
 * Dimensional game lettering, the way the reference logos are built: an outer sticker edge, a deep extrusion,
 * a thick outline, a gradient face, a light crescent along the top and a darker one along the bottom.
 * shapes: SVG markup of filled shapes (no fills set) in place. Returns { defs, body }.
 * o: { face:[stops], outline, outlineW, depth, depthColor, edge, edgeW, inflate, hi, lo, gloss }
 */
export const dimensional = (shapes, o = {}) => {
  const inflate = o.inflate ?? 0;
  const ow = o.outlineW ?? 6;
  const depth = o.depth ?? 8;
  const [face, faceDef] = lin(o.face ?? [[0, '#fff6d6'], [0.45, C.yellow], [1, C.orange]], 0, 0, 0, 1);
  const sId = id('sh');
  const hiM = id('hm'), loM = id('lm');
  const hiOff = o.hiOff ?? 3.2, loOff = o.loOff ?? 3.6;
  let defs = faceDef
    + `<g id="${sId}">${shapes}</g>`
    + `<mask id="${hiM}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000"><g fill="#fff" stroke="#fff" stroke-width="${inflate}" stroke-linejoin="round"><use href="#${sId}"/></g><g fill="#000" stroke="#000" stroke-width="${inflate}" stroke-linejoin="round" transform="translate(${o.hiDx ?? 0.6} ${hiOff})"><use href="#${sId}"/></g></mask>`
    + `<mask id="${loM}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000"><g fill="#fff" stroke="#fff" stroke-width="${inflate}" stroke-linejoin="round"><use href="#${sId}"/></g><g fill="#000" stroke="#000" stroke-width="${inflate}" stroke-linejoin="round" transform="translate(${-(o.loDx ?? 0.8)} ${-loOff})"><use href="#${sId}"/></g></mask>`;
  const use = (fill, stroke, w, t = '', extra = '') => `<g fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" ${t ? `transform="${t}"` : ''} ${extra}><use href="#${sId}"/></g>`;
  let body = '';
  // Soft shadow on the ground.
  if (o.shadow !== false) body += use(o.shadowColor ?? '#000', o.shadowColor ?? '#000', inflate + ow * 2 + (o.edgeW ?? 0) * 2, `translate(${o.shadowDx ?? 3} ${depth + (o.shadowDy ?? 8)})`, `opacity="${o.shadowOpacity ?? 0.28}" filter="url(#${o.blurId ?? 'soft'})"`);
  if (o.edge) {
    for (let k = depth; k >= 0; k -= Math.max(1, depth / 8)) body += use(o.edge, o.edge, inflate + ow * 2 + o.edgeW * 2, `translate(${k * 0.25} ${k})`);
  }
  const steps = [];
  for (let k = depth; k > 0; k -= Math.max(0.75, depth / 12)) steps.push(k);
  for (const k of steps) body += use(o.outline ?? C.bink, o.outline ?? C.bink, inflate + ow * 2, `translate(${k * 0.25} ${k})`);
  body += use(o.outline ?? C.bink, o.outline ?? C.bink, inflate + ow * 2);
  // The side wall, in colour, inside the outline: what makes the letters read as thick blocks.
  if (o.depthColor !== false) {
    const [sg, sgDef] = lin([[0, o.depthColor ?? '#c0561e'], [1, o.depthColor2 ?? o.depthColor ?? '#7a2c1d']], 0, 0, 0, 1);
    defs += sgDef;
    for (const k of steps.filter((k) => k < depth - ow * 0.35)) body += use(`url(#${sg})`, `url(#${sg})`, inflate, `translate(${k * 0.25} ${k})`);
  }
  body += use(`url(#${face})`, `url(#${face})`, inflate);
  if (o.lo !== false) body += `<g mask="url(#${loM})" opacity="${o.loOpacity ?? 0.55}">${use(o.lo ?? '#a3311c', o.lo ?? '#a3311c', inflate)}</g>`;
  if (o.hi !== false) body += `<g mask="url(#${hiM})" opacity="${o.hiOpacity ?? 0.85}">${use(o.hi ?? '#ffffff', o.hi ?? '#ffffff', inflate)}</g>`;
  if (o.gloss) {
    // A soft gloss band across the upper half of the face.
    const gM = id('gm');
    const [gg, gDef] = lin([[0, '#fff', 0.55], [0.5, '#fff', 0.12], [0.52, '#fff', 0]], 0, 0, 0, 1);
    defs += gDef + `<mask id="${gM}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000">${use('#fff', '#fff', Math.max(0, inflate - 3))}</mask>`;
    body += `<g mask="url(#${gM})"><rect x="-2000" y="${o.gloss[0]}" width="5000" height="${o.gloss[1]}" fill="url(#${gg})"/></g>`;
  }
  return { defs, body, ref: sId };
};
export const blurDefs = (sd = 6, idName = 'soft') => `<filter id="${idName}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

/** A drumstick from butt to tip, faceted bead, with an outline. */
export const stick = (x1, y1, x2, y2, w0 = 9, w1 = 5, o = {}) => {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const neck = len - (o.bead ?? 12);
  const shaft = poly([[x1 + nx * w0 / 2, y1 + ny * w0 / 2], [x1 + ux * neck + nx * w1 / 2, y1 + uy * neck + ny * w1 / 2], [x1 + ux * neck - nx * w1 / 2, y1 + uy * neck - ny * w1 / 2], [x1 - nx * w0 / 2, y1 - ny * w0 / 2]]);
  const shade = poly([[x1 + ux * 2, y1 + uy * 2], [x1 + ux * neck, y1 + uy * neck], [x1 + ux * neck - nx * w1 / 2, y1 + uy * neck - ny * w1 / 2], [x1 - nx * w0 / 2, y1 - ny * w0 / 2]]);
  const hl = poly([[x1 + nx * w0 * 0.3 + ux * 4, y1 + ny * w0 * 0.3 + uy * 4], [x1 + ux * (neck - 4) + nx * w1 * 0.3, y1 + uy * (neck - 4) + ny * w1 * 0.3], [x1 + ux * (neck - 4) + nx * w1 * 0.1, y1 + uy * (neck - 4) + ny * w1 * 0.1], [x1 + ux * 4 + nx * w0 * 0.08, y1 + uy * 4 + ny * w0 * 0.08]]);
  const bs = o.beadSize ?? 1;
  const bc = [x1 + ux * (len - 5 * bs), y1 + uy * (len - 5 * bs)];
  const bead = poly([[-1, -0.55], [-0.3, -1], [0.7, -0.8], [1.1, 0], [0.6, 0.85], [-0.4, 0.95], [-1.05, 0.35]].map(([a, b]) => [bc[0] + ux * a * 7 * bs + nx * b * 4.6 * bs, bc[1] + uy * a * 7 * bs + ny * b * 4.6 * bs]));
  const ink = o.ink ?? C.bink, sw = o.edge ?? 3;
  return (o.paper ? p(shaft + bead, `fill="${o.paper}" stroke="${o.paper}" stroke-width="${sw * 2 + (o.paperW ?? 8)}" stroke-linejoin="round"`) : '')
    + (o.drop !== false ? p(shaft + bead, `fill="${ink}" stroke="${ink}" stroke-width="${sw * 2}" stroke-linejoin="round" transform="translate(${o.dropDx ?? 1.5} ${o.dropDy ?? 3.5})"`) : '')
    + p(shaft + bead, `fill="${ink}" stroke="${ink}" stroke-width="${sw * 2}" stroke-linejoin="round"`)
    + p(shaft, `fill="${o.wood ?? C.wood}"`) + p(shade, `fill="${o.woodShade ?? C.woodShade}"`) + p(hl, `fill="#fff3d8" opacity=".75"`) + p(bead, `fill="${o.wood ?? C.wood}"`);
};

export const burst = (cx, cy, R, r, n, jitter = 0.12, rot = 0) => {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const rr = (k % 2 ? r : R) * (1 + (rand() - 0.5) * jitter * 2);
    const a = (k / (n * 2)) * Math.PI * 2 + rot + (rand() - 0.5) * 0.08;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return poly(pts);
};
export const cutCircle = (cx, cy, r, n = 28, jitter = 0.02) => {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.05;
    const rr = r * (1 + (rand() - 0.5) * jitter * 2);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return poly(pts);
};
export const star = (cx, cy, R, r = R * 0.45, rot = -Math.PI / 2) => poly([...Array(10)].map((_, k) => { const a = rot + (k * Math.PI) / 5, rr = k % 2 ? r : R; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; }));
/** A four-point sparkle. */
export const sparkle = (cx, cy, R, w = R * 0.22) => `M${cx} ${cy - R}Q${cx + w} ${cy - w} ${cx + R} ${cy}Q${cx + w} ${cy + w} ${cx} ${cy + R}Q${cx - w} ${cy + w} ${cx - R} ${cy}Q${cx - w} ${cy - w} ${cx} ${cy - R}Z`;

/**
 * The bucket drum in three-quarter view: an upturned bucket (open end down), drum head on top, with shading,
 * a rim band, highlight and an ink outline. cx,cy: centre of the top ellipse; w: top width. o.colors to recolour.
 */
export const bucketDrum = (cx, cy, w, o = {}) => {
  const k = { body: C.red, light: '#ff5a66', dark: C.shade, deep: '#8c1424', rim: C.rim, top: '#c32233', topLight: '#e5404f', ink: C.bink, ...(o.colors ?? {}) };
  const h = w * (o.tall ?? 0.95);
  // An upturned bucket: its base is the drum head (narrow, on top), its mouth is on the ground (wide).
  const tx = w * 0.34, tR = w * 0.1, brx = w * 0.5 / 1.18, bry = w * 0.13;
  const by = cy + h;
  const side = `M${cx - tx} ${cy}L${cx - brx * 1.18} ${by}A${brx * 1.18} ${bry} 0 0 0 ${cx + brx * 1.18} ${by}L${cx + tx} ${cy}Z`;
  const ow = o.outline ?? w * 0.035;
  const [g, gDef] = lin([[0, k.dark], [0.18, k.body], [0.42, k.light], [0.6, k.body], [1, k.deep]], 0, 0, 1, 0);
  const [tg, tDef] = rad([[0, k.topLight], [1, k.top]], 0.4, 0.35, 0.75);
  const bandY = by - h * 0.18;
  const band = `M${cx - brx * 1.13} ${bandY}A${brx * 1.13} ${bry * 0.97} 0 0 0 ${cx + brx * 1.13} ${bandY}L${cx + brx * 1.18} ${by}A${brx * 1.18} ${bry} 0 0 1 ${cx - brx * 1.18} ${by}Z`;
  const band2Y = cy + h * 0.14;
  const band2 = `M${cx - tx * 1.04} ${cy + h * 0.06}A${tx * 1.04} ${tR} 0 0 0 ${cx + tx * 1.04} ${cy + h * 0.06}L${cx + tx * 1.08} ${band2Y}A${tx * 1.08} ${tR * 1.02} 0 0 1 ${cx - tx * 1.08} ${band2Y}Z`;
  const shine = `M${cx - tx * 0.52} ${cy + h * 0.2}L${cx - brx * 0.66} ${by - h * 0.24}L${cx - brx * 0.5} ${by - h * 0.22}L${cx - tx * 0.38} ${cy + h * 0.2}Z`;
  const defs = gDef + tDef;
  let body = '';
  if (o.shadow !== false) body += `<ellipse cx="${cx + w * 0.04}" cy="${by + bry * 0.55}" rx="${brx * 1.5}" ry="${bry * 0.75}" fill="#000" opacity=".28" filter="url(#${o.blurId ?? 'soft'})"/>`;
  body += p(side, `fill="${k.ink}" stroke="${k.ink}" stroke-width="${ow * 2}" stroke-linejoin="round"`);
  body += `<ellipse cx="${cx}" cy="${cy}" rx="${tx}" ry="${tR}" fill="${k.ink}" stroke="${k.ink}" stroke-width="${ow * 2}"/>`;
  body += p(side, `fill="url(#${g})"`);
  body += p(band, `fill="${k.dark}"`) + p(band2, `fill="${k.dark}" opacity=".7"`);
  for (const f of [0.22, 0.29]) { const yy = cy + h * f, xx = tx + (brx * 1.18 - tx) * f; body += p(`M${cx - xx} ${yy}A${xx} ${tR * (1 + f * 0.4)} 0 0 0 ${cx + xx} ${yy}`, `fill="none" stroke="${k.deep}" stroke-opacity=".55" stroke-width="${w * 0.014}"`); }
  body += p(`M${cx - brx * 1.13} ${bandY}A${brx * 1.13} ${bry * 0.97} 0 0 0 ${cx + brx * 1.13} ${bandY}`, `fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="${w * 0.012}"`);
  body += p(shine, `fill="#fff" opacity=".35"`);
  body += `<ellipse cx="${cx}" cy="${cy}" rx="${tx}" ry="${tR}" fill="url(#${tg})"/>`;
  body += `<ellipse cx="${cx}" cy="${cy}" rx="${tx * 0.8}" ry="${tR * 0.72}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="${w * 0.018}"/>`;
  body += `<path d="M${cx - tx * 0.55} ${cy - tR * 0.35}A${tx * 0.7} ${tR * 0.55} 0 0 1 ${cx + tx * 0.1} ${cy - tR * 0.6}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="${w * 0.03}" stroke-linecap="round"/>`;
  if (o.handle !== false) {
    // The bail handle of an upturned bucket hangs down across the front, from the two ears to a grip.
    const ey = cy + h * 0.3, lx = cx - (tx + (brx * 1.18 - tx) * 0.3), rx2 = cx + (tx + (brx * 1.18 - tx) * 0.3);
    const gy = by - h * 0.12, hw = w * 0.022;
    const bail = `M${lx} ${ey}C${lx + w * 0.02} ${gy} ${cx - w * 0.16} ${gy + h * 0.04} ${cx} ${gy + h * 0.04}C${cx + w * 0.16} ${gy + h * 0.04} ${rx2 - w * 0.02} ${gy} ${rx2} ${ey}`;
    body += p(bail, `fill="none" stroke="${k.ink}" stroke-width="${hw * 2 + ow * 1.6}" stroke-linecap="round"`) + p(bail, `fill="none" stroke="#d9d4cc" stroke-width="${hw * 2}" stroke-linecap="round"`) + p(bail, `fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="${hw * 0.7}" stroke-linecap="round" transform="translate(${-hw * 0.4} ${-hw * 0.5})"`);
    for (const ex of [lx, rx2]) body += `<rect x="${ex - w * 0.035}" y="${ey - w * 0.05}" width="${w * 0.07}" height="${w * 0.1}" rx="${w * 0.02}" fill="${k.dark}" stroke="${k.ink}" stroke-width="${ow * 0.9}"/>`;
    const gw = w * 0.2, gh = w * 0.07, gyy = gy + h * 0.04;
    body += `<rect x="${cx - gw / 2}" y="${gyy - gh / 2}" width="${gw}" height="${gh}" rx="${gh / 2}" fill="#2b2b33" stroke="${k.ink}" stroke-width="${ow * 0.9}"/>`;
    body += `<rect x="${cx - gw * 0.4}" y="${gyy - gh * 0.32}" width="${gw * 0.8}" height="${gh * 0.22}" rx="${gh * 0.11}" fill="#fff" opacity=".3"/>`;
  }
  return { defs, body, bottom: by };
};

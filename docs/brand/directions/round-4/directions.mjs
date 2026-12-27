/**
 * Round four: the original brand (cut-paper letters with a paper edge and an ink shadow, the kit's yellow, orange,
 * teal and coral, the red bucket standing in for the U) set in modern and urban slab serifs, one face per direction,
 * with the seal, crest, crossed sticks and Neon night's simplicity from rounds two and three.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { p, svg, lin, rad, stick, star, C, FILL, TILT, U_EDGE, U_BODY, HANDLE, bucketFlat } from '../lib.mjs';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');
const here = dirname(fileURLToPath(import.meta.url));
const fonts = {};
const font = (n) => { if (!fonts[n]) { const b = readFileSync(join(here, 'fonts', `${n}.ttf`)); fonts[n] = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } return fonts[n]; };
const capH = (fname, size) => { const bb = font(fname).charToGlyph('H').getPath(0, 0, size).getBoundingBox(); return -bb.y1; };
const drum = (n) => `data:image/png;base64,${readFileSync(join(here, 'drums', `${n}.png`)).toString('base64')}`;
const sq = (body, defs = '') => svg('0 0 1024 1024', body, defs, 1024);
const blur = (id, sd) => `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
const circle = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;

/** Lay out a word in a font; the U becomes a slot for the bucket, sized to the cap height. */
const setWord = (fname, s, size, track = 0, bucketScale = 1, noBucket = false) => {
  const f = font(fname), ch = capH(fname, size);
  let x = 0; const out = [];
  for (const c of s) {
    if (c === 'U' && !noBucket) { const w = ch * 0.78 * bucketScale; out.push({ c, bucket: true, x: x + ch * 0.04, w, ch: ch * bucketScale }); x += w + ch * 0.08 + track; continue; }
    const g = f.charToGlyph(c), w = g.advanceWidth * size / f.unitsPerEm;
    out.push({ c, d: g.getPath(x, 0, size).toPathData(2), x, w, ch }); x += w + track;
  }
  return { letters: out, w: x - track, ch };
};
const arc = (fname, s, cx, cy, r, size, track = 0, centre = 0, bottom = false) => {
  const f = font(fname); let total = 0; for (const c of s) total += f.charToGlyph(c).advanceWidth * size / f.unitsPerEm + track; total -= track;
  const span = (total / r) * 180 / Math.PI;
  let a = bottom ? centre + span / 2 : centre - span / 2; let out = '';
  for (const c of s) {
    const g = f.charToGlyph(c); const w = g.advanceWidth * size / f.unitsPerEm;
    const step = (w / r) * 180 / Math.PI; const mid = bottom ? a - step / 2 : a + step / 2; const t = (mid - 90) * Math.PI / 180;
    out += `<path d="${g.getPath(-w / 2, bottom ? size * 0.72 : 0, size).toPathData(2)}" transform="translate(${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}) rotate(${(bottom ? mid - 180 : mid).toFixed(2)})"/>`;
    const gap = (track / r) * 180 / Math.PI; a = bottom ? a - step - gap : a + step + gap;
  }
  return out;
};

/** The red bucket in a slot of cap height ch, drawn like the kit's (paper edge, ink drop, colour). */
const bucketSlot = (x, ch, o = {}) => {
  const k = ch / 80, pw = (o.paperW ?? ch * 0.16) / k, iw = (o.inkW ?? ch * 0.08) / k;
  let s = '';
  if (o.mono) return `<g transform="translate(${x} ${-ch}) scale(${k.toFixed(4)})">${p('M2 17L58 15L50 79L11 80ZM11 20L49 19L48 25L12 26Z', `fill="${o.mono}" fill-rule="evenodd"`)}${p(HANDLE, `fill="none" stroke="${o.mono}" stroke-width="5"`)}</g>`;
  if (o.paper !== false) s += p(U_EDGE, `fill="${o.paper ?? C.paper}" stroke="${o.paper ?? C.paper}" stroke-width="${pw}" stroke-linejoin="round" transform="translate(1.5 4)"`);
  if (o.ink !== false) s += p(U_BODY, `fill="${o.ink ?? C.bink}" stroke="${o.ink ?? C.bink}" stroke-width="${iw}" stroke-linejoin="round" transform="translate(2 5)"`);
  s += bucketFlat(o.handle ?? C.bink);
  return `<g transform="translate(${x} ${-ch}) scale(${k.toFixed(4)})">${s}</g>`;
};

/**
 * A word in the kit's cut-paper style: each letter tilted, a paper edge, an ink drop and its colour.
 * colours: array or one colour; tilt: array of degrees (the kit's TILT) or 0.
 */
const cutWord = (w, o = {}) => {
  const cols = Array.isArray(o.fill) ? o.fill : [o.fill ?? C.cream];
  const ch = w.ch, paper = o.paper ?? C.paper, ink = o.ink ?? C.bink;
  const pw = o.paperW ?? ch * 0.17, iw = o.inkW ?? ch * 0.09, sx = o.dx ?? ch * 0.03, sy = o.dy ?? ch * 0.08;
  return w.letters.map((l, i) => {
    const r = Array.isArray(o.tilt) ? o.tilt[(i + (o.tiltOffset ?? 0)) % o.tilt.length] : (o.tilt ?? 0);
    const cx = l.x + l.w / 2, cy = -ch / 2;
    let body;
    if (l.bucket) body = bucketSlot(l.x, l.ch, o.bucket ?? { paper: o.noPaper ? false : paper, ink: o.noInk ? false : ink, paperW: pw, inkW: iw });
    else {
      body = '';
      if (!o.noPaper) body += p(l.d, `fill="${paper}" stroke="${paper}" stroke-width="${pw}" stroke-linejoin="round" transform="translate(${sx * 0.5} ${sy * 0.5})"`);
      if (!o.noInk) body += p(l.d, `fill="${ink}" stroke="${ink}" stroke-width="${iw}" stroke-linejoin="round" transform="translate(${sx} ${sy})"`);
      body += p(l.d, `fill="${cols[(i + (o.colourOffset ?? 0)) % cols.length]}"${o.letterExtra ? ' ' + o.letterExtra : ''}`);
    }
    return `<g transform="translate(${(o.x ?? 0).toFixed(1)} ${(o.y ?? 0).toFixed(1)}) rotate(${r} ${cx.toFixed(1)} ${cy.toFixed(1)})">${body}</g>`;
  }).join('');
};
/** BUCKET over BATTLE, centred on cx, first baseline at y. */
const twoWords = (fname, cx, y, size, o = {}) => {
  const a = setWord(fname, o.top ?? 'BUCKET', size, o.track ?? 0), b = setWord(fname, o.bottom ?? 'BATTLE', size * (o.bottomScale ?? 1), o.track ?? 0);
  const gap = o.gap ?? a.ch * 1.32;
  return {
    svg: cutWord(a, { ...o, ...(o.topStyle ?? {}), x: cx - a.w / 2, y }) + cutWord(b, { ...o, ...(o.bottomStyle ?? {}), x: cx - b.w / 2, y: y + gap, tiltOffset: 6, colourOffset: 0 }),
    w: Math.max(a.w, b.w), ch: a.ch, bottom: y + gap,
  };
};
/** Wooden crossed sticks from the kit, with a paper edge. */
const sticks = (cx, cy, L, wgt = 1, o = {}) => {
  const a = L / 2 * 0.72, b = L / 2 * 0.7;
  const s = (x1, y1, x2, y2) => stick(x1, y1, x2, y2, 22 * wgt, 13 * wgt, { edge: 5 * wgt, beadSize: 2.4 * wgt, bead: 26 * wgt, paper: o.paper, paperW: 10 * wgt, ...o });
  return s(cx - a, cy + b, cx + a, cy - b) + s(cx + a, cy + b, cx - a, cy - b);
};
/** The app-icon sky from the kit. */
const skyDef = (id = 'sky') => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="270" cy="150" r="1150"><stop offset="0" stop-color="#ffac49"/><stop offset=".3" stop-color="#ff8e53"/><stop offset=".62" stop-color="#f56e57"/><stop offset=".78" stop-color="#e45c52"/><stop offset="1" stop-color="#d0454d"/></radialGradient>`;
/** The kit's bucket, large, as an icon hero: cx,cy centre, h height. */
const bigBucket = (cx, cy, h, o = {}) => { const k = h / 80; return `<g transform="translate(${cx - 30 * k} ${cy - 40 * k}) scale(${k})">${p(U_EDGE, `fill="${o.paper ?? C.paper}" stroke="${o.paper ?? C.paper}" stroke-width="${o.paperW ?? 10}" stroke-linejoin="round" transform="translate(1.5 4)"`)}${p(U_BODY, `fill="${C.bink}" stroke="${C.bink}" stroke-width="7" stroke-linejoin="round" transform="translate(2 5)"`)}${bucketFlat()}</g>`; };

const DEEP = '#2f6e6e', INK = C.bink, CREAM = C.cream, BRICK = '#b8432f';
export const directions = [];
const add = (d) => directions.push(d);

// 1. Cut slab: the original wordmark, re-cut in Alfa Slab One -----------------------------------------
{
  const F = 'AlfaSlabOne-Regular';
  const w = twoWords(F, 400, 150, 118, { fill: FILL, tilt: TILT, gap: 124 });
  const logotype = svg('0 0 800 330', w.svg, '', 1400);
  const icon = sq(`<rect width="1024" height="1024" fill="url(#sky)"/>` + sticks(512, 520, 860, 1.9, { paper: C.paper }) + bigBucket(512, 540, 620), skyDef() + blur('soft', 10));
  add({ slug: '01-cut-slab', name: 'Cut slab', kind: 'The original, in a slab',
    idea: 'The original colour wordmark rebuilt in Alfa Slab One: the same paper edge, ink drop, tilt and colours, the red bucket as the U. The icon is the kit’s bucket and sky with the crossed sticks behind.',
    why: ['Closest to what players already know, with a heavier, more modern letter', 'Slab serifs hold the paper edge better than the old cut letters at small sizes', 'Icon: the original bucket plus the crossed sticks you liked'],
    logotype, icon, bg: DEEP, heroBg: ['#3a8080', '#245858'], font: 'Alfa Slab One',
    palette: [['Yellow', C.yellow], ['Orange', C.orange], ['Teal', C.teal], ['Coral', C.coral], ['Bucket red', C.red], ['Deep teal', DEEP]] });
}

// 2. Slab seal: cream seal on deep teal, Roboto Slab ---------------------------------------------------
{
  const F = 'RobotoSlab-Max';
  const seal = (cx, cy, text) => {
    let s = `<circle cx="${cx}" cy="${cy}" r="250" fill="${C.paper}"/><circle cx="${cx}" cy="${cy}" r="234" fill="${DEEP}"/><circle cx="${cx}" cy="${cy}" r="172" fill="none" stroke="${C.paper}" stroke-width="4"/>`;
    if (text) s += `<g fill="${C.paper}">${arc(F, 'BUCKET BATTLE', cx, cy, 192, 36, 4, 0)}${arc(F, 'THEY PLAY · YOU ANSWER', cx, cy, 192, 22, 3, 180, true)}</g>` + [-62, 62].map((a) => p(star(cx + Math.sin(a * Math.PI / 180) * 203, cy - Math.cos(a * Math.PI / 180) * 203, 8), `fill="${C.yellow}"`)).join('');
    else for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; s += `<circle cx="${cx + Math.cos(a) * 203}" cy="${cy + Math.sin(a) * 203}" r="6" fill="${C.paper}"/>`; }
    s += sticks(cx, cy + 6, 340, 0.82);
    s += `<image href="${drum('redtop')}" x="${cx - 126}" y="${cy - 134}" width="252" height="252"/>`;
    return s;
  };
  const w = twoWords(F, 905, 250, 132, { fill: CREAM, noPaper: true, ink: '#173e3e', tilt: 0, gap: 150, bucket: { paper: false, ink: '#173e3e' } });
  const logotype = svg('20 20 1200 520', `<rect x="20" y="20" width="1200" height="520" rx="40" fill="${DEEP}"/>` + seal(290, 280, true) + w.svg, '', 1500);
  const icon = sq(`<rect width="1024" height="1024" fill="${DEEP}"/><g transform="translate(512 512) scale(1.78) translate(-300 -300)">${seal(300, 300, false)}</g>`);
  add({ slug: '02-slab-seal', name: 'Slab seal', kind: 'Seal + original colours',
    idea: 'The seal from round two in the original deep teal and cream: Roboto Slab around the ring, the crossed sticks, a rendered red bucket in the middle, the cream wordmark beside it.',
    why: ['The seal and sticks you liked, now in the kit’s own colours', 'Roboto Slab: clean and current, easy to read round a ring', 'Icon: the seal without words, still clear at 40 px'],
    logotype, icon, bg: DEEP, heroBg: ['#3a8080', '#1f4f4f'], font: 'Roboto Slab Black',
    palette: [['Deep teal', DEEP], ['Paper', C.paper], ['Bucket red', C.red], ['Yellow', C.yellow], ['Wood', C.wood]] });
}

// 3. Slab crest: the red drum and sticks over the cut wordmark, Bitter ----------------------------------
{
  const F = 'Bitter-Max';
  const w = twoWords(F, 300, 590, 124, { fill: FILL, tilt: TILT, gap: 136 });
  const body = `<image href="${drum('redcrest')}" x="80" y="-10" width="440" height="440"/>` + w.svg;
  const logotype = svg('-30 0 660 790', body, '', 900);
  const icon = sq(`<rect width="1024" height="1024" fill="url(#sky)"/><circle cx="512" cy="500" r="400" fill="#fff" opacity=".14"/><image href="${drum('redcrest')}" x="22" y="30" width="980" height="980"/>`, skyDef());
  add({ slug: '03-slab-crest', name: 'Slab crest', kind: 'Crest + original colours',
    idea: 'Crest from round two with a red bucket drum in the kit’s red, wooden sticks crossed behind it, and the colour wordmark under it in Bitter Black.',
    why: ['The crest’s drum and sticks, in the brand’s red', 'Bitter keeps the playful tilt but reads more grown-up', 'Icon: the drum on the kit’s warm sky'],
    logotype, icon, bg: DEEP, heroBg: ['#3a8080', '#245858'], font: 'Bitter Black',
    palette: [['Bucket red', C.red], ['Yellow', C.yellow], ['Orange', C.orange], ['Teal', C.teal], ['Coral', C.coral], ['Sky', '#ff8e53']] });
}

// 4. Stencil: spray-painted cream on brick, Stardos Stencil ----------------------------------------------
{
  const F = 'StardosStencil-Bold';
  const spray = `<filter id="spray" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3"/></filter>` + blur('over', 6);
  const word = (cx, y, size) => { const a = setWord(F, 'BUCKET', size, 6), b = setWord(F, 'BATTLE', size, 6); const st = { fill: CREAM, noPaper: true, noInk: true, tilt: 0, bucket: { mono: CREAM } }; return cutWord(a, { ...st, x: cx - a.w / 2, y }) + cutWord(b, { ...st, x: cx - b.w / 2, y: y + a.ch * 1.28 }); };
  const stencilSticks = (cx, cy, L, w) => [[-1], [1]].map(([s]) => { const x1 = cx - s * L * 0.36, y1 = cy + L * 0.35, x2 = cx + s * L * 0.36, y2 = cy - L * 0.35; return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${CREAM}" stroke-width="${w}" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="${w * 1.05}" fill="${CREAM}"/>`; }).join('');
  const wall = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${BRICK}"/>` + [...Array(Math.ceil(h / 44))].map((_, r) => `<path d="M${x} ${y + r * 44}H${x + w}" stroke="#9c3626" stroke-width="3"/>` + [...Array(Math.ceil(w / 110) + 1)].map((__, c) => `<path d="M${x + c * 110 + (r % 2) * 55} ${y + r * 44}V${y + r * 44 + 44}" stroke="#9c3626" stroke-width="3"/>`).join('')).join('');
  const art = (cx, y) => `<g filter="url(#spray)"><g opacity=".35" filter="url(#over)">${word(cx, y, 120)}</g>${word(cx, y, 120)}</g>`;
  const logotype = svg('0 0 800 380', `<clipPath id="wl"><rect width="800" height="380" rx="36"/></clipPath><g clip-path="url(#wl)">${wall(0, 0, 800, 380)}</g>` + art(400, 170), spray, 1400);
  const iconArt = `<g filter="url(#spray)"><g opacity=".35" filter="url(#over)">${stencilSticks(512, 520, 820, 34)}<g transform="translate(512 540) scale(7.4) translate(-30 -42)">${p('M2 17L58 15L50 79L11 80ZM11 20L49 19L48 25L12 26Z', `fill="${CREAM}" fill-rule="evenodd"`)}${p(HANDLE, `fill="none" stroke="${CREAM}" stroke-width="5"`)}</g></g>${stencilSticks(512, 520, 820, 34)}<g transform="translate(512 540) scale(7.4) translate(-30 -42)"><path d="M-4 12L64 10L56 84L6 86Z" fill="${BRICK}"/>${p('M2 17L58 15L50 79L11 80ZM11 20L49 19L48 25L12 26Z', `fill="${CREAM}" fill-rule="evenodd"`)}${p(HANDLE, `fill="none" stroke="${CREAM}" stroke-width="5"`)}</g></g>`;
  const icon = sq(wall(0, 0, 1024, 1024) + iconArt, spray);
  add({ slug: '04-stencil', name: 'Stencil', kind: 'Urban, one colour',
    idea: 'The cream one-colour logo from the kit, cut as a stencil in Stardos Stencil and sprayed on a brick wall, the bucket and crossed sticks as a stencil for the icon.',
    why: ['The street, where the game is set: brick, spray paint, stencil', 'Uses the kit’s cream-on-brick version as its base', 'Icon: one colour, bold enough for a sticker or a T-shirt'],
    logotype, icon, bg: BRICK, heroBg: ['#c55038', '#8e2f20'], font: 'Stardos Stencil',
    palette: [['Brick', BRICK], ['Cream', CREAM], ['Mortar', '#9c3626']] });
}

// 5. Label tape: words on strips of tape, Space Mono -----------------------------------------------------
{
  const F = 'SpaceMono-Bold';
  const tape = (x, y, w, h, c, r, inner) => {
    const n = 7, jag = (x0, up) => [...Array(n + 1)].map((_, k) => `${x0 + (k % 2 ? (up ? -7 : 7) : 0)} ${y + (k / n) * h}`).join('L');
    const d = `M${x} ${y}L${x + w} ${y}L${jag(x + w, false)}L${x} ${y + h}L${jag(x, true).split('L').reverse().join('L')}Z`;
    return `<g transform="rotate(${r} ${x + w / 2} ${y + h / 2})"><path d="${d}" fill="#000" opacity=".35" transform="translate(4 10)" filter="url(#soft)"/><path d="${d}" fill="${c}"/><path d="M${x} ${y + 6}H${x + w}" stroke="#fff" stroke-opacity=".35" stroke-width="5"/>${inner}</g>`;
  };
  const strip = (s, cx, y, size, c, r) => { const w = setWord(F, s, size, 2); const pad = w.ch * 0.5; return tape(cx - w.w / 2 - pad, y - w.ch - pad * 0.95, w.w + pad * 2, w.ch + pad * 1.9, c, r, cutWord(w, { fill: INK, noPaper: true, noInk: true, tilt: 0, x: cx - w.w / 2, y, bucket: { paper: false, ink: false } })); };
  const logotype = svg('0 0 800 400', `<rect width="800" height="400" rx="36" fill="${INK}"/>` + strip('BUCKET', 395, 175, 112, C.yellow, -3) + strip('BATTLE', 410, 320, 112, C.teal, 2), blur('soft', 6), 1400);
  const icon = sq(`<rect width="1024" height="1024" fill="${INK}"/>` + bigBucket(512, 470, 640, { paper: INK, paperW: 2 }) + `<g transform="translate(512 760) scale(2.2) translate(-512 -760)">${strip('BB', 512, 785, 112, C.yellow, -6)}</g>`, blur('soft', 6));
  add({ slug: '05-label-tape', name: 'Label tape', kind: 'Urban, two colours',
    idea: 'Each word printed on a strip of tape, yellow and teal from the kit, ink type in Space Mono with the red bucket as the U. Like a label slapped on a road case.',
    why: ['Monospace slab: street signs, road cases, gear labels', 'Two kit colours on ink, as simple as Neon night', 'Icon: the red bucket with a BB tag'],
    logotype, icon, bg: INK, heroBg: ['#2b2b33', '#121216'], font: 'Space Mono Bold',
    palette: [['Yellow', C.yellow], ['Teal', C.teal], ['Ink', INK], ['Bucket red', C.red]] });
}

// 6. Block print: each letter in its own coloured block, Zilla Slab Highlight ---------------------------
{
  const F = 'ZillaSlabHighlight-Bold';
  const w = twoWords(F, 400, 160, 112, { fill: FILL, tilt: TILT, gap: 140, paperW: 14, inkW: 8, track: 9 });
  const logotype = svg('0 0 800 360', w.svg, '', 1400);
  const bb = (cx, cy, s) => { const a = setWord(F, 'B', 300 * s), b = setWord(F, 'B', 300 * s); return cutWord(a, { fill: [C.yellow], tilt: [-6], x: cx - a.w - 6 * s, y: cy + a.ch / 2, paperW: 22 * s, inkW: 12 * s }) + cutWord(b, { fill: [C.teal], tilt: [5], x: cx + 6 * s, y: cy + b.ch / 2 + 20 * s, paperW: 22 * s, inkW: 12 * s }); };
  const icon = sq(`<rect width="1024" height="1024" fill="${DEEP}"/>` + sticks(512, 530, 900, 2.0, { paper: C.paper }) + bb(512, 500, 1.45));
  add({ slug: '06-block-print', name: 'Block print', kind: 'Poster type, kit colours',
    idea: 'Zilla Slab Highlight puts every letter in a solid block, like a street poster. Each block takes its colour from the kit and keeps the paper edge and tilt, with the bucket as the U.',
    why: ['Reads as a gig poster or a wheat-paste on a wall', 'The kit’s four colours, each letter its own piece of paper', 'Icon: a yellow B and a teal B over the crossed sticks'],
    logotype, icon, bg: DEEP, heroBg: ['#3a8080', '#245858'], font: 'Zilla Slab Highlight',
    palette: [['Yellow', C.yellow], ['Orange', C.orange], ['Teal', C.teal], ['Coral', C.coral], ['Deep teal', DEEP]] });
}

// 7. Night slab: Neon night's simplicity in the kit's colours, Podkova -----------------------------------
{
  const F = 'Podkova-Max';
  const glow = blur('g', 14);
  const word = (cx, y, size) => {
    const a = setWord(F, 'BUCKET', size, 4), b = setWord(F, 'BATTLE', size, 4);
    const top = (op) => cutWord(a, { fill: C.yellow, noPaper: true, noInk: true, tilt: 0, x: cx - a.w / 2, y, bucket: op ? { mono: C.red } : { paper: false, ink: false, handle: '#e8e6e0' } });
    const bot = cutWord(b, { fill: C.teal, noPaper: true, noInk: true, tilt: 0, x: cx - b.w / 2, y: y + a.ch * 1.36 });
    return `<g opacity=".55" filter="url(#g)">${top(true)}${bot}</g>${top(false)}${bot}`;
  };
  const logotype = svg('0 0 800 400', `<rect width="800" height="400" rx="36" fill="${INK}"/>` + word(400, 175, 124), glow, 1400);
  const icon = sq(`<rect width="1024" height="1024" fill="${INK}"/><circle cx="512" cy="520" r="372" fill="none" stroke="${C.teal}" stroke-width="16" opacity=".6" filter="url(#g)"/><circle cx="512" cy="520" r="372" fill="none" stroke="${C.teal}" stroke-width="12"/>` + sticks(512, 520, 640, 1.5) + `<g opacity=".5" filter="url(#g)">${bigBucket(512, 540, 470, { paper: INK })}</g>` + bigBucket(512, 540, 470, { paper: INK, paperW: 4 }), glow);
  add({ slug: '07-night-slab', name: 'Night slab', kind: 'Neon night + kit colours',
    idea: 'The calm of Neon night with the kit’s colours: an ink ground, BUCKET in yellow and BATTLE in teal set in Podkova, a soft glow, and the red bucket as the U.',
    why: ['The simplicity you liked in round two’s first direction', 'Geometric slab: modern, wide, made for screens', 'Icon: the red bucket and crossed sticks in a teal ring'],
    logotype, icon, bg: INK, heroBg: ['#2b2b33', '#121216'], font: 'Podkova ExtraBold',
    palette: [['Yellow', C.yellow], ['Teal', C.teal], ['Bucket red', C.red], ['Ink', INK]] });
}

// 8. Badge: a condensed stack in a cream shield, Rokkitt ---------------------------------------------------
{
  const F = 'Rokkitt-Max';
  const shield = (cx, cy, s) => { const w = 250 * s, h = 300 * s; return `M${cx - w} ${cy - h}H${cx + w}V${cy + h * 0.25}Q${cx + w} ${cy + h * 0.8} ${cx} ${cy + h * 1.05}Q${cx - w} ${cy + h * 0.8} ${cx - w} ${cy + h * 0.25}Z`; };
  const badge = (cx, cy, s, text) => {
    let o = sticks(cx, cy - 20 * s, 720 * s, 1.5 * s, { paper: C.paper });
    o += p(shield(cx, cy, s), `fill="${INK}" transform="translate(${6 * s} ${12 * s})"`) + p(shield(cx, cy, s), `fill="${C.paper}" stroke="${INK}" stroke-width="${12 * s}"`);
    o += p(shield(cx, cy, s * 0.9), `fill="none" stroke="${C.coral}" stroke-width="${5 * s}"`);
    if (text) {
      const a = setWord(F, 'BUCKET', 100 * s, 1), b = setWord(F, 'BATTLE', 100 * s, 1);
      o += cutWord(a, { fill: INK, noPaper: true, noInk: true, tilt: 0, x: cx - a.w / 2, y: cy - 40 * s, bucket: { paper: false, ink: false } }) + cutWord(b, { fill: INK, noPaper: true, noInk: true, tilt: 0, x: cx - b.w / 2, y: cy + 80 * s });
      const tg = setWord(F, 'THEY PLAY · YOU ANSWER', 26 * s, 2 * s, 1, true);
      o += `<rect x="${cx - tg.w / 2 - 20 * s}" y="${cy + 108 * s}" width="${tg.w + 40 * s}" height="${44 * s}" rx="${6 * s}" fill="${C.coral}"/>` + cutWord(tg, { fill: C.paper, noPaper: true, noInk: true, tilt: 0, x: cx - tg.w / 2, y: cy + 139 * s });
    } else o += bigBucket(cx, cy + 10 * s, 330 * s);
    return o;
  };
  const logotype = svg('-40 -40 680 760', badge(300, 330, 1, true), '', 900);
  const icon = sq(`<rect width="1024" height="1024" fill="url(#sky)"/>` + badge(512, 470, 1.18, false), skyDef());
  add({ slug: '08-badge', name: 'Badge', kind: 'Crest, team badge',
    idea: 'A cream shield with an ink edge and a coral inner line, the crossed sticks behind it, BUCKET over BATTLE in Rokkitt Black with the red bucket as the U, and a coral band with the tagline.',
    why: ['A team badge for a game about crews and battles', 'A sturdy slab that stacks tight, so the name fits a shield', 'Icon: the shield with the bucket, on the kit’s warm sky'],
    logotype, icon, bg: DEEP, heroBg: ['#3a8080', '#245858'], font: 'Rokkitt Black',
    palette: [['Paper', C.paper], ['Ink', INK], ['Coral', C.coral], ['Bucket red', C.red], ['Wood', C.wood]] });
}

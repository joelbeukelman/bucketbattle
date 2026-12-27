/**
 * Round three: Neon night's simplicity (one dark ground, a script word and a block word, two glowing colours)
 * with the content Joel liked in Gold seal and Crest (the medallion, the ribbon, the crossed sticks, the drum).
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { p, poly, svg, lin, rad, stick, star } from '../lib.mjs';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');
const here = dirname(fileURLToPath(import.meta.url));
const fonts = {};
const font = (n) => { if (!fonts[n]) { const b = readFileSync(join(here, 'fonts', `${n}.ttf`)); fonts[n] = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } return fonts[n]; };
const line = (fname, s, x, y, size, track = 0) => {
  const f = font(fname); let d = ''; let cx = x; const gs = f.stringToGlyphs(s);
  gs.forEach((g, i) => { d += g.getPath(cx, y, size).toPathData(2); cx += g.advanceWidth * size / f.unitsPerEm + track; if (i < gs.length - 1) cx += f.getKerningValue(g, gs[i + 1]) * size / f.unitsPerEm; });
  return { d, w: cx - x - track };
};
const arcLine = (fname, s, cx, cy, r, size, track = 0, centre = 0, bottom = false) => {
  const f = font(fname); const total = line(fname, s, 0, 0, size, track).w;
  const span = (total / r) * 180 / Math.PI;
  let a = bottom ? centre + span / 2 : centre - span / 2; let out = '';
  for (const ch of s) {
    const g = f.charToGlyph(ch); const w = g.advanceWidth * size / f.unitsPerEm;
    const step = (w / r) * 180 / Math.PI; const mid = bottom ? a - step / 2 : a + step / 2; const t = (mid - 90) * Math.PI / 180;
    out += `<path d="${g.getPath(-w / 2, bottom ? size * 0.72 : 0, size).toPathData(2)}" transform="translate(${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}) rotate(${(bottom ? mid - 180 : mid).toFixed(2)})"/>`;
    const gap = (track / r) * 180 / Math.PI; a = bottom ? a - step - gap : a + step + gap;
  }
  return out;
};
const drum = (n) => `data:image/png;base64,${readFileSync(join(here, 'drums', `${n}.png`)).toString('base64')}`;
const sq = (body, defs = '') => svg('0 0 1024 1024', body, defs, 1024);

const PINK = '#ff3ea5', TEAL = '#2ff3e0', GOLD = '#f2c45a', NIGHT = '#120b17', IVORY = '#fbf1dc';
const glowDef = (id = 'ng', sd = 12) => `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
/** A neon tube along a path: a wide glow, the coloured tube, a white-hot core. */
const tube = (d, c, w = 9, g = 'ng', extra = '') => `<g ${extra}><path d="${d}" fill="none" stroke="${c}" stroke-width="${w * 2.4}" stroke-linejoin="round" stroke-linecap="round" opacity=".55" filter="url(#${g})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w * 0.32}" stroke-linejoin="round" stroke-linecap="round" opacity=".95"/></g>`;
/** Filled letters that glow, for small type a tube can't hold. */
const glowFill = (inner, c, g = 'ng') => `<g fill="${c}" opacity=".7" filter="url(#${g})">${inner}</g><g fill="${c}">${inner}</g>`;
const circle = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
/** The neon-night wordmark: Bucket in pink script, BATTLE in teal block, centred on cx. */
const neonWord = (cx, y, size = 1, pink = PINK, teal = TEAL, g = 'ng') => {
  const a = line('Pacifico-Regular', 'Bucket', 0, 0, 150 * size);
  const b = line('Bungee-Regular', 'BATTLE', 0, 0, 74 * size, 8 * size);
  return { svg: tube(a.d, pink, 7 * size, g, `transform="translate(${cx - a.w / 2} ${y})"`) + tube(b.d, teal, 5.5 * size, g, `transform="translate(${cx - b.w / 2} ${y + 112 * size})"`), w: a.w, h: 112 * size + 74 * size };
};
const stickLine = (x1, y1, x2, y2, c, w = 8, g = 'ng') => {
  // A drumstick drawn in one line: a shaft and a bead.
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const bx = x2 - ux * w * 1.6, by = y2 - uy * w * 1.6;
  return tube(`M${x1} ${y1}L${bx} ${by}`, c, w, g) + tube(circle(x2 - ux * w * 0.2, y2 - uy * w * 0.2, w * 1.2), c, w * 0.8, g);
};
const vignette = (id, c1, c2) => rad([[0, c1], [1, c2]], 512, 440, 760, 'userSpaceOnUse');

export const directions = [];
const add = (d) => directions.push(d);
const brick = `<pattern id="brick" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#1e1219"/><rect x="2" y="2" width="76" height="17" fill="#2a1824"/><rect x="-38" y="22" width="76" height="17" fill="#2a1824"/><rect x="42" y="22" width="76" height="17" fill="#2a1824"/></pattern>`;

// 1. Neon seal ---------------------------------------------------------------------------------------
{
  const seal = (cx, cy, text) => {
    let s = tube(circle(cx, cy, 250), TEAL, 9) + tube(circle(cx, cy, 196), TEAL, 5);
    if (text) s += glowFill(arcLine('Bungee-Regular', 'THEY PLAY', cx, cy, 210, 30, 6, -48) + arcLine('Bungee-Regular', 'YOU ANSWER', cx, cy, 210, 30, 6, 48), TEAL);
    else for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; s += glowFill(`<circle cx="${cx + Math.cos(a) * 223}" cy="${cy + Math.sin(a) * 223}" r="7"/>`, TEAL); }
    s += stickLine(cx - 130, cy + 130, cx + 120, cy - 140, PINK, 9) + stickLine(cx + 130, cy + 130, cx - 120, cy - 140, PINK, 9);
    s += `<image href="${drum('neontop')}" x="${cx - 150}" y="${cy - 160}" width="300" height="300"/>`;
    return s;
  };
  const w = neonWord(300, 650);
  const logotype = svg('-20 0 640 900', `<rect x="-20" y="0" width="640" height="900" rx="40" fill="${NIGHT}"/><rect x="-20" y="0" width="640" height="900" rx="40" fill="url(#brick)" opacity=".35"/>` + seal(300, 300, true) + w.svg, glowDef() + brick, 900);
  const [bg, bgd] = vignette('v', '#24142a', '#07040a');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/>` + `<g transform="translate(512 512) scale(1.62) translate(-300 -300)">${seal(300, 300, false)}</g>`, bgd + glowDef('ng', 10));
  add({ slug: '01-neon-seal', name: 'Neon seal', kind: 'Seal + neon night',
    idea: 'The seal drawn as a neon sign: a teal ring with “They play, you answer”, pink crossed sticks and a rendered black bucket, the neon wordmark under it.',
    why: ['Neon night’s two colours and two words, nothing more', 'The seal and crossed sticks you liked, kept whole', 'Icon: the glowing ring reads at any size'],
    logotype, icon, bg: NIGHT, heroBg: ['#1c1020', '#07040a'],
    palette: [['Neon pink', PINK], ['Neon teal', TEAL], ['Night', NIGHT], ['Hot white', '#ffffff']] });
}

// 2. Neon crest --------------------------------------------------------------------------------------
{
  const w = neonWord(300, 630);
  const body = `<image href="${drum('neoncrest')}" x="40" y="-10" width="520" height="520"/>` + w.svg;
  const logotype = svg('-20 -20 640 860', body, glowDef(), 900);
  const [bg, bgd] = vignette('v', '#24142a', '#07040a');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/>` + tube(circle(512, 470, 360), PINK, 16, 'ng') + `<image href="${drum('neoncrest')}" x="32" y="40" width="960" height="960"/>`, bgd + glowDef('ng', 18));
  add({ slug: '02-neon-crest', name: 'Neon crest', kind: 'Crest + neon night',
    idea: 'The crest, lit by neon: a black drum with crossed sticks catching pink and teal light, over the neon wordmark.',
    why: ['The crossed sticks as the hero, as in Crest', 'Neon night’s mood and type, no extra decoration', 'Icon: the lit drum inside a pink ring'],
    logotype, icon, bg: NIGHT, heroBg: ['#1c1020', '#07040a'],
    palette: [['Neon pink', PINK], ['Neon teal', TEAL], ['Night', NIGHT], ['Bucket black', '#1a1a1f']] });
}

// 3. Line seal, one colour ---------------------------------------------------------------------------
{
  const C1 = IVORY, BG = '#0f5e58';
  const flatBucket = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="${4 / s}" stroke-linejoin="round" stroke-linecap="round"><path d="M-30 -10L30 -10L38 60L-38 60Z"/><path d="M-40 60L40 60L40 68L-40 68Z"/><ellipse cx="0" cy="-10" rx="30" ry="6"/><path d="M-36 40Q0 56 36 40"/></g>`;
  const seal = (cx, cy, text) => {
    let s = `<g fill="none" stroke="${C1}"><circle cx="${cx}" cy="${cy}" r="250" stroke-width="10"/><circle cx="${cx}" cy="${cy}" r="236" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="180" stroke-width="3"/></g>`;
    if (text) s += `<g fill="${C1}">${arcLine('Graduate-Regular', 'THEY PLAY', cx, cy, 196, 30, 5, -46)}${arcLine('Graduate-Regular', 'YOU ANSWER', cx, cy, 196, 30, 5, 46)}</g>` + [-90, 90].map((a) => { const r = (a - 90) * Math.PI / 180; return p(star(cx + Math.cos(r) * 208, cy + Math.sin(r) * 208, 9), `fill="${C1}"`); }).join('');
    else for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; s += `<circle cx="${cx + Math.cos(a) * 208}" cy="${cy + Math.sin(a) * 208}" r="5" fill="${C1}"/>`; }
    const st = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${C1}" stroke-width="12" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="11" fill="${C1}"/>`;
    s += `<g>${st(cx - 120, cy + 120, cx + 106, cy - 112)}${st(cx + 120, cy + 120, cx - 106, cy - 112)}</g>`;
    s += `<circle cx="${cx}" cy="${cy + 6}" r="86" fill="${BG}"/>` + flatBucket(cx, cy - 24, 1.7, C1);
    return s;
  };
  const a = line('Pacifico-Regular', 'Bucket', 0, 0, 150), b = line('Bungee-Regular', 'BATTLE', 0, 0, 70, 10);
  const word = `<path d="${a.d}" transform="translate(${300 - a.w / 2} 690)" fill="${C1}"/><path d="${b.d}" transform="translate(${300 - b.w / 2} 790)" fill="${C1}"/>`;
  const logotype = svg('-20 0 640 840', seal(300, 300, true) + word, '', 900);
  const icon = sq(`<rect width="1024" height="1024" fill="${BG}"/>` + `<g transform="translate(512 512) scale(1.6) translate(-300 -300)">${seal(300, 300, false)}</g>`);
  add({ slug: '03-line-seal', name: 'Line seal', kind: 'Seal + crest, one colour',
    idea: 'The seal and crossed sticks drawn as one-colour line art, ivory on deep teal, with the neon-night type set flat. Works as a stamp, a patch or a print.',
    why: ['The simplest take: one colour, no glow, no render', 'Prints, stitches and engraves cleanly', 'Icon: still clear at 40 px'],
    logotype, icon, bg: BG, heroBg: ['#147a72', '#0a3f3b'],
    palette: [['Ivory', IVORY], ['Deep teal', BG]] });
}

// 4. Gold line ---------------------------------------------------------------------------------------
{
  const [g1, g1d] = lin([[0, '#fff1b8'], [0.45, '#e8b84a'], [1, '#9a6514']], 0, 0, 0, 1);
  const gl = (inner) => `<g fill="url(#${g1})">${inner}</g>`;
  const sticks = (cx, cy, s = 1) => [[-1, 1], [1, 1]].map(([sx]) => { const x1 = cx - sx * 150 * s, y1 = cy + 150 * s, x2 = cx + sx * 140 * s, y2 = cy - 150 * s; return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="url(#${g1})" stroke-width="${10 * s}" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="${11 * s}" fill="url(#${g1})"/>`; }).join('');
  const a = line('Pacifico-Regular', 'Bucket', 0, 0, 150), b = line('Bungee-Regular', 'BATTLE', 0, 0, 52, 22);
  const body = `<circle cx="300" cy="250" r="230" fill="none" stroke="url(#${g1})" stroke-width="3"/>` + sticks(300, 250) + `<image href="${drum('goldtop')}" x="160" y="100" width="280" height="280"/>`
    + `<g opacity=".5" filter="url(#ng)">${gl(`<path d="${a.d}" transform="translate(${300 - a.w / 2} 640)"/>`)}</g>` + gl(`<path d="${a.d}" transform="translate(${300 - a.w / 2} 640)"/>`)
    + gl(`<path d="${b.d}" transform="translate(${300 - b.w / 2} 730)"/>`) + `<path d="M${300 - b.w / 2 - 70} 708L${300 - b.w / 2 - 20} 708M${300 + b.w / 2 + 20} 708L${300 + b.w / 2 + 70} 708" stroke="url(#${g1})" stroke-width="3"/>`;
  const logotype = svg('-20 0 640 780', body, g1d + glowDef('ng', 10), 900);
  const icon = sq(`<rect width="1024" height="1024" fill="#0b0907"/><circle cx="512" cy="500" r="420" fill="none" stroke="url(#${g1})" stroke-width="6"/>` + sticks(512, 500, 2) + `<image href="${drum('goldtop')}" x="242" y="210" width="540" height="540"/>`, g1d);
  add({ slug: '04-gold-line', name: 'Gold line', kind: 'Crest + seal, gold on black',
    idea: 'One thin gold ring, gold crossed sticks and a rendered gold bucket on black, with the neon-night type in gold. Quiet and expensive.',
    why: ['As simple as Neon night, with the seal’s ring and the crest’s sticks', 'Gold makes the bucket a trophy', 'Icon: three shapes, nothing else'],
    logotype, icon, bg: '#0b0907', heroBg: ['#1a1510', '#060504'],
    palette: [['Gold light', '#fff1b8'], ['Gold', '#e8b84a'], ['Gold dark', '#9a6514'], ['Black', '#0b0907']] });
}

// 5. Neon ribbon -------------------------------------------------------------------------------------
{
  const seal = (cx, cy, ribbon) => {
    let s = tube(circle(cx, cy, 240), GOLD, 9);
    s += stickLine(cx - 128, cy + 120, cx + 120, cy - 140, PINK, 8) + stickLine(cx + 128, cy + 120, cx - 120, cy - 140, PINK, 8);
    s += `<image href="${drum('neontop')}" x="${cx - 145}" y="${cy - 165}" width="290" height="290"/>`;
    if (ribbon) {
      const rw = 520, rx = cx - rw / 2, ry = cy + 150;
      const rib = `M${rx} ${ry}Q${cx} ${ry + 40} ${rx + rw} ${ry}L${rx + rw - 10} ${ry + 82}Q${cx} ${ry + 122} ${rx + 10} ${ry + 82}Z`;
      s += p(rib, `fill="${NIGHT}"`) + tube(rib, TEAL, 6) + tube(`M${rx - 46} ${ry + 30}L${rx} ${ry + 20}M${rx - 46} ${ry + 30}L${rx - 22} ${ry + 62}L${rx - 46} ${ry + 96}L${rx + 6} ${ry + 86}`, TEAL, 5) + tube(`M${rx + rw + 46} ${ry + 30}L${rx + rw} ${ry + 20}M${rx + rw + 46} ${ry + 30}L${rx + rw + 22} ${ry + 62}L${rx + rw + 46} ${ry + 96}L${rx + rw - 6} ${ry + 86}`, TEAL, 5);
      const t = line('Bungee-Regular', 'BATTLE', 0, 0, 50, 10);
      s += glowFill(`<path d="${t.d}" transform="translate(${cx - t.w / 2} ${ry + 76})"/>`, TEAL);
      const a = line('Pacifico-Regular', 'Bucket', 0, 0, 120);
      s += tube(a.d, PINK, 6, 'ng', `transform="translate(${cx - a.w / 2} ${cy - 250})"`);
    }
    return s;
  };
  const logotype = svg('-30 -110 660 760', `<rect x="-30" y="-110" width="660" height="760" rx="40" fill="${NIGHT}"/>` + seal(300, 340, true), glowDef(), 900);
  const [bg, bgd] = vignette('v', '#24142a', '#07040a');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/><g transform="translate(512 512) scale(1.66) translate(-300 -340)">${seal(300, 340, false)}</g>`, bgd + glowDef('ng', 10));
  add({ slug: '05-neon-ribbon', name: 'Neon ribbon', kind: 'Gold seal, in neon',
    idea: 'Gold seal rebuilt in neon: a gold tube ring, pink crossed sticks, the rendered bucket, BATTLE on a teal ribbon and Bucket in script over the top.',
    why: ['Keeps the ribbon and medallion from Gold seal', 'Three neon colours, still one simple badge', 'Icon: the ring, sticks and bucket without words'],
    logotype, icon, bg: NIGHT, heroBg: ['#1c1020', '#07040a'],
    palette: [['Neon gold', GOLD], ['Neon pink', PINK], ['Neon teal', TEAL], ['Night', NIGHT]] });
}

// 6. BB monogram -------------------------------------------------------------------------------------
{
  const mono = (cx, cy, s = 1) => {
    const a = line('Pacifico-Regular', 'B', 0, 0, 300 * s), b = line('Bungee-Regular', 'B', 0, 0, 210 * s);
    let o = stickLine(cx - 170 * s, cy + 160 * s, cx + 150 * s, cy - 170 * s, GOLD, 8 * s) + stickLine(cx + 170 * s, cy + 160 * s, cx - 150 * s, cy - 170 * s, GOLD, 8 * s);
    o += tube(circle(cx, cy, 230 * s), TEAL, 7 * s);
    o += tube(a.d, PINK, 9 * s, 'ng', `transform="translate(${cx - a.w + 30 * s} ${cy + 80 * s})"`);
    o += tube(b.d, TEAL, 8 * s, 'ng', `transform="translate(${cx + 10 * s} ${cy + 76 * s})"`);
    return o;
  };
  const w = neonWord(820, 150, 0.95);
  const logotype = svg('20 -60 1080 500', `<rect x="20" y="-60" width="1080" height="500" rx="40" fill="${NIGHT}"/>` + mono(280, 190, 0.92) + w.svg, glowDef(), 1300);
  const [bg, bgd] = vignette('v', '#24142a', '#07040a');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/>` + mono(512, 512, 1.6), bgd + glowDef('ng', 14));
  add({ slug: '06-bb-monogram', name: 'BB monogram', kind: 'Crossed sticks + monogram',
    idea: 'A pink script B and a teal block B in one neon ring, gold crossed sticks behind, beside the neon wordmark. A badge you could hang on a wall.',
    why: ['The two typefaces of Neon night, as one mark', 'Crossed sticks frame it like the crest', 'Icon: a monogram that reads without the name'],
    logotype, icon, bg: NIGHT, heroBg: ['#1c1020', '#07040a'],
    palette: [['Neon pink', PINK], ['Neon teal', TEAL], ['Neon gold', GOLD], ['Night', NIGHT]] });
}

// 7. Simple gold seal --------------------------------------------------------------------------------
{
  const [g1, g1d] = lin([[0, '#fff1b8'], [0.3, '#e8b84a'], [0.55, '#8c5a12'], [0.75, '#f2c45a'], [1, '#7a4a0c']], 0, 0, 1, 1);
  const seal = (cx, cy) => {
    let s = `<circle cx="${cx + 6}" cy="${cy + 12}" r="240" fill="#000" opacity=".4" filter="url(#sb)"/><circle cx="${cx}" cy="${cy}" r="240" fill="url(#${g1})"/><circle cx="${cx}" cy="${cy}" r="214" fill="#1a1210"/>`;
    s += stick(cx - 150, cy + 140, cx + 140, cy - 160, 22, 13, { edge: 5, beadSize: 2.4, bead: 26 }) + stick(cx + 150, cy + 140, cx - 140, cy - 160, 22, 13, { edge: 5, beadSize: 2.4, bead: 26 });
    s += `<image href="${drum('seal')}" x="${cx - 160}" y="${cy - 178}" width="320" height="320"/>`;
    return s;
  };
  const a = line('Pacifico-Regular', 'Bucket', 0, 0, 140), b = line('Bungee-Regular', 'BATTLE', 0, 0, 62, 10);
  const body = seal(300, 280) + `<g fill="url(#${g1})"><path d="${a.d}" transform="translate(${300 - a.w / 2} 660)"/></g><path d="${b.d}" transform="translate(${300 - b.w / 2} 750)" fill="${IVORY}"/>`;
  const sb = `<filter id="sb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="12"/></filter>`;
  const logotype = svg('-10 0 620 790', body, g1d + sb, 900);
  const [bg, bgd] = vignette('v', '#2a1c16', '#0b0706');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/><g transform="translate(512 512) scale(1.78) translate(-300 -280)">${seal(300, 280)}</g>`, bgd + g1d + sb);
  add({ slug: '07-simple-seal', name: 'Simple seal', kind: 'Gold seal, stripped back',
    idea: 'Gold seal with everything extra taken off: one gold ring, the rendered bucket, the crossed sticks, and the neon-night type in gold and ivory below.',
    why: ['The seal you liked, at Neon night’s level of calm', 'Orange bucket and gold on near-black: warm, simple', 'Icon: a single coin-like mark'],
    logotype, icon, bg: '#0b0706', heroBg: ['#2a1c16', '#0b0706'],
    palette: [['Gold', '#e8b84a'], ['Dark gold', '#8c5a12'], ['Bucket orange', '#f25a1c'], ['Ivory', IVORY], ['Near black', '#1a1210']] });
}

// 8. Crest with neon type ----------------------------------------------------------------------------
{
  const w = neonWord(300, 640);
  const body = `<ellipse cx="300" cy="300" rx="230" ry="200" fill="#2a9d93" opacity=".22" filter="url(#ng2)"/><image href="${drum('crest')}" x="40" y="0" width="520" height="520"/>` + w.svg;
  const logotype = svg('-20 -20 640 880', body, glowDef() + glowDef('ng2', 40), 900);
  const [bg, bgd] = vignette('v', '#123a37', '#030f0e');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/>` + tube(circle(512, 470, 370), PINK, 14) + `<image href="${drum('crest')}" x="42" y="40" width="940" height="940"/>`, bgd + glowDef('ng', 16));
  add({ slug: '08-crest-neon', name: 'Crest, neon type', kind: 'Crest + neon wordmark',
    idea: 'Crest as you saw it, the teal drum and wooden crossed sticks, now over the neon-night wordmark and inside a pink ring.',
    why: ['The closest mix of 1 and 8: their best parts side by side', 'The drum keeps its real colour against the neon', 'Icon: the crest inside the ring'],
    logotype, icon, bg: '#030f0e', heroBg: ['#123a37', '#030f0e'],
    palette: [['Drum teal', '#0f9a90'], ['Neon pink', PINK], ['Neon teal', TEAL], ['Night teal', '#030f0e'], ['Wood', '#e9b977']] });
}

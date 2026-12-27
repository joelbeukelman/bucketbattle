/**
 * Round two: eight bolder directions. Each type style comes from a different family (all SIL Open Font License,
 * turned into outlines here), and every icon uses a ray-traced bucket drum from render/drum.py (drums/*.png).
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { C, p, poly, svg, lin, rad, dimensional, blurDefs, stick, burst, cutCircle, star, sparkle, reseed, rand, textPath as cutText } from '../lib.mjs';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');
const here = dirname(fileURLToPath(import.meta.url));
const fonts = {};
const font = (name) => {
  if (!fonts[name]) { const b = readFileSync(join(here, 'fonts', `${name}.ttf`)); fonts[name] = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
  return fonts[name];
};
/** One line of text as outlines. Returns { d, w } with the baseline at y. */
const line = (fname, s, x, y, size, track = 0) => {
  const f = font(fname); let d = ''; let cx = x;
  const glyphs = f.stringToGlyphs(s);
  glyphs.forEach((g, i) => {
    d += g.getPath(cx, y, size).toPathData(2);
    cx += g.advanceWidth * size / f.unitsPerEm + track;
    if (i < glyphs.length - 1) cx += f.getKerningValue(g, glyphs[i + 1]) * size / f.unitsPerEm;
  });
  return { d, w: cx - x - track };
};
const width = (fname, s, size, track = 0) => line(fname, s, 0, 0, size, track).w;
/** Glyphs set along an arc (centre cx,cy, radius r), upright to the curve. */
const arcLine = (fname, s, cx, cy, r, size, track = 0, centre = 0) => {
  const f = font(fname); const total = width(fname, s, size, track);
  let a = centre - (total / r) * 90 / Math.PI;
  let out = '';
  for (const ch of s) {
    const g = f.charToGlyph(ch); const w = g.advanceWidth * size / f.unitsPerEm;
    const mid = a + (w / 2 / r) * 180 / Math.PI;
    const t = (mid - 90) * Math.PI / 180;
    out += `<path d="${g.getPath(-w / 2, 0, size).toPathData(2)}" transform="translate(${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}) rotate(${mid.toFixed(2)})"/>`;
    a += ((w + track) / r) * 180 / Math.PI;
  }
  return out;
};
const drum = (name) => `data:image/png;base64,${readFileSync(join(here, 'drums', `${name}.png`)).toString('base64')}`;
const sq = (body, defs = '') => svg('0 0 1024 1024', body, defs, 1024);
const glow = (id, sd, color, op = 1) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}" result="b"/><feFlood flood-color="${color}" flood-opacity="${op}"/><feComposite in2="b" operator="in"/></filter>`;
const rays = (cx, cy, n, R, fill, op = 0.14, rot = 0) => { let s = ''; for (let k = 0; k < n; k++) { const a = rot + (k / n) * Math.PI * 2, b = a + Math.PI / n; s += p(poly([[cx, cy], [cx + Math.cos(a) * R, cy + Math.sin(a) * R], [cx + Math.cos(b) * R, cy + Math.sin(b) * R]]), `fill="${fill}" opacity="${op}"`); } return s; };

export const directions = [];
const add = (d) => directions.push(d);

// =================================================================================================
// 1. Neon night
// =================================================================================================
{
  const pink = '#ff3ea5', teal = '#2ff3e0';
  const a = line('Pacifico-Regular', 'Bucket', 0, 150, 190);
  const b = line('Bungee-Regular', 'BATTLE', 0, 0, 96, 10);
  const bx = (a.w - b.w) / 2 + 30;
  const tube = (d, c, t = '') => `<g ${t}><path d="${d}" fill="none" stroke="${c}" stroke-width="22" stroke-linejoin="round" opacity=".55" filter="url(#ng)"/><path d="${d}" fill="none" stroke="${c}" stroke-width="9" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" opacity=".95"/></g>`;
  let body = `<rect x="-60" y="-40" width="${a.w + 120}" height="420" rx="36" fill="#120b17"/>`;
  body += `<rect x="-60" y="-40" width="${a.w + 120}" height="420" rx="36" fill="url(#brick)" opacity=".35"/>`;
  body += tube(a.d, pink);
  body += tube(b.d, teal, `transform="translate(${bx} 318)"`);
  // A small tube underline, like a sign's flourish.
  const defs = `<filter id="ng" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>`
    + `<pattern id="brick" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#2a1a24"/><rect x="2" y="2" width="76" height="17" fill="#3a2230"/><rect x="-38" y="22" width="76" height="17" fill="#3a2230"/><rect x="42" y="22" width="76" height="17" fill="#3a2230"/></pattern>`;
  const logotype = svg(`-80 -60 ${a.w + 160} 460`, body, defs);
  let ib = `<rect width="1024" height="1024" fill="#0d0812"/><rect width="1024" height="1024" fill="url(#brick)" opacity=".5"/>`;
  ib += `<circle cx="512" cy="500" r="400" fill="none" stroke="${pink}" stroke-width="60" opacity=".45" filter="url(#ng2)"/><circle cx="512" cy="500" r="400" fill="none" stroke="${pink}" stroke-width="20"/><circle cx="512" cy="500" r="400" fill="none" stroke="#fff" stroke-width="6"/>`;
  ib += `<ellipse cx="512" cy="900" rx="380" ry="60" fill="${teal}" opacity=".25" filter="url(#ng2)"/>`;
  ib += `<image href="${drum('neon')}" x="62" y="40" width="900" height="900"/>`;
  const idefs = `<filter id="ng2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="30"/></filter><pattern id="brick" width="160" height="80" patternUnits="userSpaceOnUse"><rect width="160" height="80" fill="#1a1018"/><rect x="4" y="4" width="152" height="34" fill="#2a1824"/><rect x="-76" y="44" width="152" height="34" fill="#2a1824"/><rect x="84" y="44" width="152" height="34" fill="#2a1824"/></pattern>`;
  add({
    slug: '01-neon-night', name: 'Neon night', kind: 'Script + block, neon tubes',
    idea: 'A night-time sign on a brick wall: Bucket in pink script tube, BATTLE in teal block tube. The icon is a black bucket lit pink and teal inside a neon ring.',
    why: ['Street at night: the corner after dark, buskers under signs', 'Script against block is a big type contrast with the first round', 'Icon glows on any home screen, light or dark'],
    logotype, icon: sq(ib, idefs), bg: '#0d0812', heroBg: ['#1c1020', '#07040a'],
    palette: [['Neon pink', pink], ['Neon teal', teal], ['Hot white', '#ffffff'], ['Night', '#120b17'], ['Brick', '#3a2230']],
  });
}

// =================================================================================================
// 2. Wildstyle
// =================================================================================================
reseed(9);
{
  const F = 'SedgwickAveDisplay-Regular';
  const a = line(F, 'BUCKET', 0, 0, 170, -4), b = line(F, 'BATTLE', 0, 0, 170, -4);
  const shapes = `<path d="${a.d}" transform="translate(0 150) rotate(-4)"/><path d="${b.d}" transform="translate(40 300) rotate(-2)"/>`;
  const d = dimensional(shapes, { inflate: 6, outlineW: 6, depth: 18, outline: '#14101a', face: [[0, '#fff6a0'], [0.35, '#ffd23f'], [0.7, '#ff7a59'], [1, '#ff3ea5']], depthColor: '#6b2bd9', depthColor2: '#2a0f5e', lo: '#c2185b', gloss: [40, 70], edge: '#ffffff', edgeW: 8, shadowOpacity: 0.35 });
  let body = d.body;
  // Drips off the bottoms of the letters.
  for (const [x, y, h] of [[60, 290, 50], [190, 300, 34], [330, 296, 64], [480, 300, 40], [610, 292, 56]]) {
    body += `<path d="M${x - 9} ${y}L${x + 9} ${y}L${x + 7} ${y + h}A9 9 0 1 1 ${x - 7} ${y + h}Z" fill="#ff3ea5" stroke="#14101a" stroke-width="5"/>`;
  }
  // An arrow, the oldest wildstyle flourish.
  body += `<path d="M${a.w - 20} 30Q${a.w + 80} -40 ${a.w + 90} 60L${a.w + 116} 46L${a.w + 100} 110L${a.w + 50} 72L${a.w + 74} 64Q${a.w + 70} 10 ${a.w + 2} 48Z" fill="#2ff3e0" stroke="#14101a" stroke-width="6" stroke-linejoin="round"/>`;
  for (const [x, y, r] of [[-30, 40, 22], [a.w + 40, 220, 26], [300, -20, 16]]) body += p(sparkle(x, y, r), `fill="#fff" stroke="#14101a" stroke-width="4"`);
  const logotype = svg(`-80 -80 ${a.w + 260} 480`, body, blurDefs(6) + d.defs);
  let ib = `<rect width="1024" height="1024" fill="#8d8a86"/><rect width="1024" height="1024" fill="url(#conc)"/>`;
  const tag = line(F, 'BB', 0, 0, 560, -20);
  ib += `<path d="${tag.d}" transform="translate(${470 - tag.w / 2} 560) rotate(-8 ${tag.w / 2} -240)" fill="#ff3ea5" opacity=".9"/>`;
  ib += `<path d="${tag.d}" transform="translate(${470 - tag.w / 2} 560) rotate(-8 ${tag.w / 2} -240)" fill="none" stroke="#14101a" stroke-width="14" opacity=".8"/>`;
  for (const [x, h] of [[180, 120], [330, 70], [560, 110]]) ib += `<rect x="${x}" y="520" width="12" height="${h}" rx="6" fill="#ff3ea5" opacity=".8"/>`;
  ib += `<image href="${drum('graffiti')}" x="172" y="250" width="760" height="760"/>`;
  const idefs = `<filter id="cn"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .29  0 0 0 0 .28  0 0 0 .5 0"/></filter><pattern id="conc" width="1024" height="1024" patternUnits="userSpaceOnUse"><rect width="1024" height="1024" filter="url(#cn)"/></pattern>`;
  add({
    slug: '02-wildstyle', name: 'Wildstyle', kind: 'Graffiti handstyle, 3D',
    idea: 'A handstyle piece: gradient fill, purple 3D, white cut-out edge, drips and an arrow. The icon is a sticker-bombed black bucket in front of a sprayed BB.',
    why: ['Pure street culture, loud and personal', 'The most divergent type: drawn by hand, not set', 'Icon: the bucket a real busker would play, stickers and tape'],
    logotype, icon: sq(ib, idefs), bg: '#14101a', heroBg: ['#3a3438', '#1a1618'],
    palette: [['Spray pink', '#ff3ea5'], ['Hit yellow', '#ffd23f'], ['Coral', '#ff7a59'], ['Deep purple', '#6b2bd9'], ['Teal', '#2ff3e0'], ['Ink', '#14101a']],
  });
}

// =================================================================================================
// 3. Varsity
// =================================================================================================
{
  const F = 'Graduate-Regular';
  const navy = '#14254f', red = '#d7263d', cream = '#f8eed8';
  const top = arcLine(F, 'BUCKET', 300, 520, 430, 92, 6);
  const b = line(F, 'BATTLE', 0, 0, 150, 6);
  const shapes = top + `<path d="${b.d}" transform="translate(${300 - b.w / 2} 250)"/>`;
  const L = (fill, stroke, w, t = '') => `<g fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" ${t}>${shapes}</g>`;
  // Navy shadow, navy edge, red band, cream line, red letters with a cream inline.
  let body = L(navy, navy, 34, 'transform="translate(5 9)"') + L(navy, navy, 34) + L(red, red, 20) + L(cream, cream, 8) + L(red, 'none', 0) + L('none', cream, 2.4, 'opacity=".9"');
  for (const [x, y] of [[40, 300], [560, 300]]) body += p(star(x, y, 26), `fill="${C.yellow}" stroke="${navy}" stroke-width="6" stroke-linejoin="round"`);
  const logotype = svg('-40 30 680 330', body);
  // Icon: a chenille B patch, the bucket in front.
  const B = line(F, 'B', 0, 0, 900);
  const patch = `<path d="${B.d}" transform="translate(${512 - B.w / 2} 860)"/>`;
  let ib = `<rect width="1024" height="1024" fill="${red}"/><rect width="1024" height="1024" fill="url(#felt)" opacity=".5"/>`;
  ib += `<g transform="translate(-28 -40)"><g fill="${navy}" stroke="${navy}" stroke-width="60" stroke-linejoin="round">${patch}</g><g fill="${cream}" stroke="${cream}" stroke-width="30" stroke-linejoin="round">${patch}</g><g fill="${navy}">${patch}</g><g fill="none" stroke="${cream}" stroke-width="5" stroke-dasharray="14 10">${patch}</g></g>`;
  ib += `<image href="${drum('varsity')}" x="150" y="230" width="760" height="760"/>`;
  const idefs = `<filter id="fl"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 0"/></filter><pattern id="felt" width="1024" height="1024" patternUnits="userSpaceOnUse"><rect width="1024" height="1024" filter="url(#fl)"/></pattern>`;
  add({
    slug: '03-varsity', name: 'Varsity', kind: 'Collegiate slab, arched',
    idea: 'BUCKET arched over BATTLE in collegiate slab letters, cream on red on navy. The icon is a navy bucket with varsity stripes in front of a chenille B.',
    why: ['Battles as a sport: teams, rivals, a league of corners', 'Familiar shapes in an unexpected place for a music game', 'Strong on merch: jackets, caps, patches'],
    logotype, icon: sq(ib, idefs), bg: navy, heroBg: ['#d7263d', '#8f1426'],
    palette: [['Navy', navy], ['Varsity red', red], ['Cream', cream], ['Gold star', C.yellow]],
  });
}

// =================================================================================================
// 4. Chrome
// =================================================================================================
reseed(17);
{
  const F = 'RussoOne-Regular';
  const a = line(F, 'BUCKET', 0, 0, 150, 2), b = line(F, 'BATTLE', 0, 0, 150, 2);
  const shapes = `<g transform="skewX(-12)"><path d="${a.d}" transform="translate(40 130)"/><path d="${b.d}" transform="translate(70 272)"/></g>`;
  const [cg, cgd] = lin([[0, '#ffffff'], [0.3, '#c9d6ff'], [0.47, '#5a4f8f'], [0.5, '#1d1638'], [0.53, '#ff9fd8'], [0.75, '#ffe1f3'], [1, '#ffffff']], 0, 0, 0, 1);
  const d = dimensional(shapes, { inflate: 3, outlineW: 4, depth: 10, outline: '#160f2e', face: [[0, '#ffffff'], [0.3, '#c9d6ff'], [0.47, '#5a4f8f'], [0.5, '#1d1638'], [0.53, '#ff9fd8'], [0.78, '#ffe1f3'], [1, '#ffffff']], depthColor: '#7a5cff', depthColor2: '#2a1866', hi: '#ffffff', hiOpacity: 1, lo: '#3a2a7a', loOpacity: 0.4, edge: '#c9b8ff', edgeW: 3, shadowOpacity: 0.4 });
  let body = `<g opacity=".7" filter="url(#cgl)">${shapes.replace(/<path /g, '<path fill="#b48cff" ')}</g>` + d.body;
  for (const [x, y, r] of [[70, 60, 30], [a.w + 60, 120, 22], [a.w - 20, 300, 36], [20, 250, 14]]) body += p(sparkle(x, y, r, r * 0.12), `fill="#fff"`) + `<circle cx="${x}" cy="${y}" r="${r * 0.35}" fill="#fff" filter="url(#cgl)"/>`;
  const logotype = svg(`-40 -10 ${a.w + 200} 360`, body, blurDefs(6) + d.defs + cgd + `<filter id="cgl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>`);
  const [ibg, ibgd] = rad([[0, '#ff9fd8'], [0.45, '#7a5cff'], [1, '#1a0f3a']], 512, 380, 820, 'userSpaceOnUse');
  let ib = `<rect width="1024" height="1024" fill="url(#${ibg})"/>`;
  ib += `<circle cx="512" cy="470" r="360" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/><circle cx="512" cy="470" r="300" fill="#fff" opacity=".12"/>`;
  ib += `<image href="${drum('chrome')}" x="82" y="70" width="860" height="860"/>`;
  for (const [x, y, r] of [[200, 230, 60], [830, 340, 40], [780, 820, 52], [250, 780, 28]]) ib += p(sparkle(x, y, r, r * 0.12), `fill="#fff"`) + `<circle cx="${x}" cy="${y}" r="${r * 0.4}" fill="#fff" opacity=".8" filter="url(#ig)"/>`;
  add({
    slug: '04-chrome', name: 'Chrome', kind: 'Extended italic, liquid metal',
    idea: 'Heavy italic letters in mirror chrome with a lilac edge and sparkles, Y2K style. The icon is a polished metal bucket on a pink-to-purple glow.',
    why: ['Feels like a record cover or a club flyer', 'High shine reads as premium in the store', 'The bucket becomes a trophy, not a prop'],
    logotype, icon: sq(ib, ibgd + `<filter id="ig" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>`), bg: '#1a0f3a', heroBg: ['#7a5cff', '#1a0f3a'],
    palette: [['Chrome white', '#ffffff'], ['Ice blue', '#c9d6ff'], ['Lilac', '#b48cff'], ['Violet', '#7a5cff'], ['Pink', '#ff9fd8'], ['Night', '#160f2e']],
  });
}

// =================================================================================================
// 5. Sign painter
// =================================================================================================
reseed(29);
{
  const navy = '#1f2a44', red = '#d62f2f', cream = '#fbf1dc', mustard = '#f2b632';
  const a = line('KaushanScript-Regular', 'Bucket', 0, 0, 230, 0);
  const shp = `<path d="${a.d}" transform="translate(0 200) rotate(-6 ${a.w / 2} -80)"/>`;
  const L = (fill, stroke, w, t = '') => `<g fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" ${t}>${shp}</g>`;
  let body = '';
  for (let k = 14; k > 0; k -= 1) body += L(navy, navy, 16, `transform="translate(${k * 0.6} ${k * 0.9})"`);
  body += L(cream, cream, 16) + L(red, red, 0.01) + L('none', '#fff', 2, 'transform="translate(-1.5 -2)" opacity=".5"');
  // A ribbon for BATTLE.
  const rw = a.w * 0.82, rx = (a.w - rw) / 2 + 10, ry = 236;
  const ribbon = `M${rx} ${ry}Q${rx + rw / 2} ${ry + 26} ${rx + rw} ${ry}L${rx + rw} ${ry + 70}Q${rx + rw / 2} ${ry + 96} ${rx} ${ry + 70}Z`;
  body += p(`M${rx - 50} ${ry + 20}L${rx + 10} ${ry + 14}L${rx + 10} ${ry + 84}L${rx - 50} ${ry + 90}L${rx - 26} ${ry + 52}Z`, `fill="#a8202a" stroke="${navy}" stroke-width="6" stroke-linejoin="round"`);
  body += p(`M${rx + rw + 50} ${ry + 20}L${rx + rw - 10} ${ry + 14}L${rx + rw - 10} ${ry + 84}L${rx + rw + 50} ${ry + 90}L${rx + rw + 26} ${ry + 52}Z`, `fill="#a8202a" stroke="${navy}" stroke-width="6" stroke-linejoin="round"`);
  body += p(ribbon, `fill="${navy}" stroke="${navy}" stroke-width="10" stroke-linejoin="round" transform="translate(4 7)"`) + p(ribbon, `fill="${mustard}" stroke="${navy}" stroke-width="7" stroke-linejoin="round"`);
  const bt = line('Bungee-Regular', 'BATTLE', 0, 0, 52, 8);
  body += `<path d="${bt.d}" transform="translate(${rx + rw / 2 - bt.w / 2} ${ry + 62})" fill="${navy}"/>`;
  const logotype = svg(`-80 -40 ${a.w + 160} 430`, body);
  let ib = `<rect width="1024" height="1024" fill="${cream}"/>`;
  // Brush swoosh and paint splats behind the bucket.
  ib += `<path d="M60 830C260 700 560 680 960 760L970 880C580 800 320 840 80 960Z" fill="${red}"/>`;
  for (let k = 0; k < 14; k++) { const x = 140 + rand() * 760, y = 160 + rand() * 300, r = 8 + rand() * 26; ib += `<circle cx="${x}" cy="${y}" r="${r}" fill="${[red, mustard, navy][k % 3]}" opacity=".9"/>`; }
  ib += `<image href="${drum('paint')}" x="112" y="110" width="800" height="800"/>`;
  add({
    slug: '05-sign-painter', name: 'Sign painter', kind: 'Brush script + ribbon',
    idea: 'Bucket in a hand-painted brush script with a deep shadow, BATTLE on a mustard ribbon. Old shop signs and street-fair posters. The icon is a white paint bucket, repurposed.',
    why: ['Handmade, like the game’s story: music made by hand', 'Warm and inviting, not aggressive', 'Icon: a paint bucket turned drum, a real busker move'],
    logotype, icon: sq(ib), bg: navy, heroBg: ['#fbf1dc', '#efdcb5'],
    palette: [['Sign red', red], ['Mustard', mustard], ['Navy', navy], ['Cream', cream]],
  });
}

// =================================================================================================
// 6. Impact poster
// =================================================================================================
reseed(37);
{
  const F = 'Anton-Regular';
  const a = line(F, 'BUCKET', 0, 0, 220, 4), b = line(F, 'BATTLE', 0, 0, 220, 4);
  const shp = `<g transform="skewX(-10)"><path d="${a.d}" transform="translate(30 200)"/><path d="${b.d}" transform="translate(${30 + (a.w - b.w) / 2 + 60} 400)"/></g>`;
  let body = '';
  // Speed lines.
  for (let k = 0; k < 22; k++) { const y = 20 + k * 19 + rand() * 6, x0 = -80 + rand() * 60, w = 120 + rand() * 260; body += `<rect x="${x0 - w}" y="${y}" width="${w}" height="${3 + rand() * 5}" fill="#14141a" opacity=".85"/>`; }
  body += `<g fill="#00c2ff" transform="translate(-9 6)" opacity=".9">${shp}</g><g fill="#ff2e88" transform="translate(9 -5)" opacity=".9">${shp}</g><g fill="#14141a">${shp}</g>`;
  body += `<g fill="url(#half)">${shp}</g>`;
  const defs = `<pattern id="half" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="5" cy="5" r="1.7" fill="#ffd400" opacity=".55"/></pattern>`;
  const logotype = svg(`-160 -30 ${a.w + 320} 470`, body, defs);
  let ib = `<rect width="1024" height="1024" fill="#14141a"/>` + rays(512, 360, 40, 1300, '#ffd400', 0.55);
  ib += p(burst(512, 330, 300, 170, 12, 0.18, 0.1), `fill="#fff"`);
  ib += `<image href="${drum('poster')}" x="32" y="120" width="960" height="960"/>`;
  add({
    slug: '06-impact', name: 'Impact', kind: 'Ultra-condensed poster',
    idea: 'Tall condensed letters slammed together with speed lines, print misregistration and halftone, like a fight poster. The icon looks up at a yellow bucket mid-strike.',
    why: ['Says battle before anything else', 'Fast to read at any size, even tiny', 'Icon: a hero angle on the drum, like a boxing poster'],
    logotype, icon: sq(ib), bg: '#14141a', heroBg: ['#ffd400', '#ffb000'],
    palette: [['Hazard yellow', '#ffd400'], ['Ink', '#14141a'], ['Print pink', '#ff2e88'], ['Print cyan', '#00c2ff'], ['White', '#ffffff']],
  });
}

// =================================================================================================
// 7. The seal, made precious
// =================================================================================================
reseed(5);
{
  const F = 'Graduate-Regular';
  const seal = (withText) => {
    const cx = 300, cy = 300;
    const [gold, gd] = lin([[0, '#fff1b8'], [0.25, '#e8b84a'], [0.5, '#8c5a12'], [0.7, '#f2c45a'], [1, '#7a4a0c']], 0, 0, 1, 1);
    const [gold2, gd2] = lin([[0, '#7a4a0c'], [0.5, '#f7d77a'], [1, '#9a6514']], 0, 0, 1, 1);
    const [en, end] = rad([[0, '#3fe0d0'], [0.7, '#109e93'], [1, '#07514c']], 0.45, 0.35, 0.75);
    let s = `<defs>${gd}${gd2}${end}</defs>`;
    s += `<circle cx="${cx + 8}" cy="${cy + 14}" r="282" fill="#000" opacity=".35" filter="url(#sb)"/>`;
    // Scalloped gold edge.
    let sc = ''; for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; sc += `<circle cx="${cx + Math.cos(a) * 270}" cy="${cy + Math.sin(a) * 270}" r="16"/>`; }
    s += `<g fill="url(#${gold})">${sc}</g><circle cx="${cx}" cy="${cy}" r="272" fill="url(#${gold})"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="250" fill="url(#${gold2})"/><circle cx="${cx}" cy="${cy}" r="236" fill="#2a1a08"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="230" fill="#f5ead2"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="168" fill="url(#${gold2})"/><circle cx="${cx}" cy="${cy}" r="158" fill="url(#${en})"/>`;
    s += rays(cx, cy, 16, 158, '#ffffff', 0.12);
    s += `<path d="M${cx - 120} ${cy - 40}A140 120 0 0 1 ${cx + 60} ${cy - 130}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="12" stroke-linecap="round"/>`;
    if (withText) {
      s += `<g fill="#2a1a08">${arcLine(F, 'THEY PLAY', cx, cy, 186, 34, 4, -50)}${arcLine(F, 'YOU ANSWER', cx, cy, 186, 34, 4, 50)}</g>`;
    } else {
      for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; s += p(star(cx + Math.cos(a) * 199, cy + Math.sin(a) * 199, 11), `fill="#2a1a08"`); }
    }
    s += stick(cx - 118, cy + 118, cx + 112, cy - 122, 20, 12, { edge: 5, beadSize: 2.2, bead: 24, paper: '#f5ead2', paperW: 6 }) + stick(cx + 118, cy + 118, cx - 112, cy - 122, 20, 12, { edge: 5, beadSize: 2.2, bead: 24, paper: '#f5ead2', paperW: 6 });
    s += `<image href="${drum('seal')}" x="${cx - 150}" y="${cy - 168}" width="300" height="300"/>`;
    if (withText) {
      const rw = 520, rx = cx - rw / 2, ry = cy + 150;
      const rib = `M${rx} ${ry}Q${cx} ${ry + 40} ${rx + rw} ${ry}L${rx + rw - 10} ${ry + 78}Q${cx} ${ry + 118} ${rx + 10} ${ry + 78}Z`;
      s += p(`M${rx - 50} ${ry + 30}L${rx + 14} ${ry + 20}L${rx + 14} ${ry + 92}L${rx - 50} ${ry + 104}L${rx - 24} ${ry + 64}Z`, `fill="#8f1426" stroke="#2a1a08" stroke-width="6" stroke-linejoin="round"`);
      s += p(`M${rx + rw + 50} ${ry + 30}L${rx + rw - 14} ${ry + 20}L${rx + rw - 14} ${ry + 92}L${rx + rw + 50} ${ry + 104}L${rx + rw + 24} ${ry + 64}Z`, `fill="#8f1426" stroke="#2a1a08" stroke-width="6" stroke-linejoin="round"`);
      s += p(rib, `fill="#2a1a08" transform="translate(4 8)"`) + p(rib, `fill="#d7263d" stroke="#2a1a08" stroke-width="7" stroke-linejoin="round"`);
      s += p(`M${rx + 20} ${ry + 14}Q${cx} ${ry + 50} ${rx + rw - 20} ${ry + 14}`, `fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="5"`);
      const t = line(F, 'BUCKET BATTLE', 0, 0, 46, 5);
      s += `<path d="${t.d}" transform="translate(${cx - t.w / 2} ${ry + 70})" fill="#f5ead2"/>`;
    }
    return s;
  };
  const logotype = svg('-60 -10 720 640', seal(true), `<filter id="sb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="12"/></filter>`, 1200);
  const [bg, bgd] = rad([[0, '#c23a2e'], [1, '#5c1410']], 512, 420, 760, 'userSpaceOnUse');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/>` + rays(512, 512, 28, 1000, '#fff', 0.05) + `<g transform="translate(512 512) scale(1.58) translate(-300 -300)">${seal(false)}</g>`, bgd + `<filter id="sb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="12"/></filter>`);
  add({
    slug: '07-gold-seal', name: 'Gold seal', kind: 'Medallion, the seal you liked',
    idea: 'The round seal you liked, made precious: scalloped gold, enamel teal, a rendered bucket with crossed sticks, the name on a red ribbon.',
    why: ['Keeps the seal and the crossed sticks', 'Reads like an award you win on a corner', 'Icon: the medallion alone, rich at full size and clear when small'],
    logotype, icon, bg: '#5c1410', heroBg: ['#2a1a08', '#120a03'],
    palette: [['Gold', '#e8b84a'], ['Dark gold', '#8c5a12'], ['Enamel teal', '#109e93'], ['Ribbon red', '#d7263d'], ['Ivory', '#f5ead2'], ['Bucket orange', '#f25a1c']],
  });
}

// =================================================================================================
// 8. Crest: crossed sticks over the drum
// =================================================================================================
{
  const F = 'BungeeInline-Regular';
  const a = line(F, 'BUCKET', 0, 0, 120, 4), b = line(F, 'BATTLE', 0, 0, 120, 4);
  const W = Math.max(a.w, b.w);
  const shapes = `<path d="${a.d}" transform="translate(${(W - a.w) / 2} 420)"/><path d="${b.d}" transform="translate(${(W - b.w) / 2} 548)"/>`;
  const d = dimensional(shapes, { inflate: 2, outlineW: 5, depth: 12, outline: '#06201e', face: [[0, '#fffaf0'], [1, '#f1dfb8']], depthColor: '#0f8a80', depthColor2: '#06403b', lo: false, hi: false, shadowOpacity: 0.35 });
  let body = `<image href="${drum('crest')}" x="${W / 2 - 230}" y="-40" width="460" height="460"/>` + d.body;
  const logotype = svg(`-60 -60 ${W + 120} 680`, body, blurDefs(6) + d.defs, 1100);
  const [bg, bgd] = rad([[0, '#2a9d93'], [0.5, '#0f5e58'], [1, '#04221f']], 512, 300, 820, 'userSpaceOnUse');
  let ib = `<rect width="1024" height="1024" fill="url(#${bg})"/>`;
  ib += `<ellipse cx="512" cy="180" rx="420" ry="260" fill="#fff" opacity=".08"/>`;
  ib += `<image href="${drum('crest')}" x="-58" y="-40" width="1140" height="1140"/>`;
  add({
    slug: '08-crest', name: 'Crest', kind: 'Inline display + the crossed sticks',
    idea: 'The crossed sticks you liked, standing behind a rendered teal drum like a coat of arms, over a stacked inline wordmark.',
    why: ['Keeps the crossed sticks as the hero', 'Inline letters feel like a marquee, distinct from round one', 'Icon: the crest alone under a spotlight'],
    logotype, icon: sq(ib, bgd), bg: '#04221f', heroBg: ['#0f5e58', '#04221f'],
    palette: [['Drum teal', '#0f9a90'], ['Deep teal', '#06403b'], ['Ivory', '#fffaf0'], ['Sand', '#f1dfb8'], ['Wood', '#e9b977']],
  });
}

/**
 * The eight directions. Each returns a logotype (transparent SVG), an app icon (1024 square SVG, unrounded:
 * Apple rounds it), its palette and a few words for the brand sheet.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  C, CUT, U_BODY, U_EDGE, FILL, twoLine, at, p, poly, svg, lin, rad, id, dimensional, blurDefs, stick, burst, cutCircle,
  star, sparkle, bucketDrum, bucketFlat, cutLetter, textPath, textWidth, arcText, glyphs, rand, reseed, here,
} from './lib.mjs';

const art = process.env.CHAR_ART ?? join(here, 'art');
const img = (name) => {
  const f = join(art, `${name}.png`);
  if (!existsSync(f)) throw new Error(`Missing character art ${f}`);
  return `data:image/png;base64,${readFileSync(f).toString('base64')}`;
};
const letterShapes = (L, skip = 'U') => L.filter((q) => !skip.includes(q.l)).map((q) => at(q, p(CUT[q.l], 'fill-rule="evenodd"'))).join('');
const rays = (cx, cy, n, R, fill, op = 0.14, rot = 0) => {
  let s = '';
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * Math.PI * 2, b = a + Math.PI / n;
    s += p(poly([[cx, cy], [cx + Math.cos(a) * R, cy + Math.sin(a) * R], [cx + Math.cos(b) * R, cy + Math.sin(b) * R]]), `fill="${fill}" opacity="${op}"`);
  }
  return s;
};
const sq = (body, defs = '') => svg('0 0 1024 1024', body, defs, 1024);

export const directions = [];
const add = (d) => directions.push(d);

// =================================================================================================
// 1. Paper craft: the kit, pushed further
// =================================================================================================
reseed(11);
{
  const L = twoLine().map((q) => (q.l === 'U' ? { ...q, s: 1.14, y: q.y - 6 } : q));
  const edges = L.map((q) => at(q, p(q.l === 'U' ? U_EDGE : CUT[q.l], 'stroke-linejoin="round"'))).join('');
  const grain = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
  const defs = blurDefs(6) + grain;
  let body = `<g transform="rotate(-2 190 85)">`;
  body += `<g fill="#000" stroke="#000" stroke-width="58" stroke-linejoin="round" opacity=".25" filter="url(#soft)" transform="translate(6 16)">${edges}</g>`;
  body += `<g fill="${C.bink}" stroke="${C.bink}" stroke-width="54" stroke-linejoin="round" transform="translate(5 9)">${edges}</g>`;
  body += `<g fill="${C.deepTeal}" stroke="${C.deepTeal}" stroke-width="54" stroke-linejoin="round">${edges}</g>`;
  body += `<g fill="${C.teal}" stroke="${C.teal}" stroke-width="44" stroke-linejoin="round" transform="translate(-1.5 -2)">${edges}</g>`;
  body += stick(10, -58, 128, 44, 9, 5.5, { edge: 2.6 }) + stick(176, -58, 58, 44, 9, 5.5, { edge: 2.6 });
  body += L.map((q) => at(q, cutLetter(q.l, FILL[q.i % 6], { paperW: 17, inkW: 8 }))).join('');
  body += `<g filter="url(#grain)">${L.map((q) => at(q, p(q.l === 'U' ? U_BODY : CUT[q.l], 'fill="#fff" fill-rule="evenodd"'))).join('')}</g>`;
  body += `</g>`;
  const logotype = svg('-60 -90 500 320', body, defs);

  // Icon: the kit bucket, struck, on the warm sky with cut-paper rays.
  const [sky, skyDef] = rad([[0, '#ffac49'], [0.3, '#ff8e53'], [0.62, '#f56e57'], [0.78, '#e45c52'], [1, '#d0454d']], 270, 150, 1150, 'userSpaceOnUse');
  let ib = `<rect width="1024" height="1024" fill="url(#${sky})"/>` + rays(512, 600, 18, 1200, '#fff3d6', 0.13, 0.1);
  for (const [x, y, a, s] of [[250, 330, -2.3, 1], [770, 320, -0.85, 1], [215, 560, 3.0, 0.8], [815, 560, 0.15, 0.8]]) {
    ib += p(poly([[x, y], [x + Math.cos(a - 0.2) * 90 * s, y + Math.sin(a - 0.2) * 90 * s], [x + Math.cos(a) * 130 * s, y + Math.sin(a) * 130 * s], [x + Math.cos(a + 0.22) * 80 * s, y + Math.sin(a + 0.22) * 80 * s]]), `fill="${C.yellow}" stroke="${C.bink}" stroke-width="12" stroke-linejoin="round"`);
  }
  ib += `<g transform="translate(512 600) rotate(-4) scale(7.6) translate(-30 -45)"><g fill="#000" opacity=".25" filter="url(#soft)" transform="translate(2 6)">${p(U_EDGE)}</g>${cutLetter('U', '', { paperW: 9, inkW: 6, shadow: [2, 4] })}</g>`;
  ib += stick(130, 120, 470, 430, 52, 30, { edge: 10, beadSize: 5, bead: 50, dropDx: 6, dropDy: 12 }) + stick(894, 120, 560, 430, 52, 30, { edge: 10, beadSize: 5, bead: 50, dropDx: 6, dropDy: 12 });
  const icon = sq(ib, skyDef + blurDefs(10) + grain);
  add({
    slug: '01-paper-craft', name: 'Paper craft', kind: 'Evolution of today',
    idea: 'Today’s cut-card wordmark, mounted on a teal card with crossed sticks behind the bucket and a paper grain. The safest step.',
    why: ['Keeps everything players already know', 'Adds depth without leaving the hand-cut look', 'Icon: the bucket mid-hit, on the sky the app already has'],
    logotype, icon, bg: '#f3e6cb', heroBg: ['#1f6f6a', '#123f3c'],
    palette: [['Hit yellow', C.yellow], ['Low teal', C.teal], ['Deep teal', C.deepTeal], ['Coral', C.coral], ['Bucket red', C.red], ['Paper', C.paper]],
  });
}

// =================================================================================================
// 2. Chunky candy, with a character icon
// =================================================================================================
reseed(23);
{
  const L = twoLine(64, 92).map((q) => ({ ...q, r: q.r * 0.6 }));
  const shapes = letterShapes(L);
  const d = dimensional(shapes, {
    inflate: 10, outlineW: 5.5, depth: 11, outline: '#2a1830',
    face: [[0, '#ffffff'], [0.4, '#fff1dc'], [1, '#ffb98f']], depthColor: '#e0634e', depthColor2: '#8a2f45',
    lo: '#e2825f', loOpacity: 0.5, gloss: [-12, 42], shadowOpacity: 0.3,
  });
  const dr = bucketDrum(95, 2, 74, { outline: 3 });
  const sticks = stick(26, -60, 104, 20, 8, 5, { edge: 2.6, ink: '#2a1830' }) + stick(172, -54, 110, 16, 8, 5, { edge: 2.6, ink: '#2a1830' });
  const logotype = svg('-50 -95 490 320', d.body + sticks + dr.body, blurDefs(5) + d.defs + dr.defs);

  const [bg, bgDef] = rad([[0, '#5ee6d6'], [0.55, '#1fa79b'], [1, '#0c5550']], 512, 420, 760, 'userSpaceOnUse');
  let ib = `<rect width="1024" height="1024" fill="url(#${bg})"/>` + rays(512, 460, 16, 1100, '#ffffff', 0.08);
  ib += `<circle cx="512" cy="470" r="330" fill="#ffd23f" opacity=".9"/><circle cx="512" cy="470" r="330" fill="none" stroke="#2a1830" stroke-width="16"/>`;
  ib += `<clipPath id="c2"><circle cx="512" cy="470" r="322"/></clipPath><image href="${img('face-bap')}" x="152" y="60" width="720" height="900" preserveAspectRatio="xMidYMid slice" clip-path="url(#c2)"/>`;
  const dr2 = bucketDrum(512, 820, 520, { outline: 16, tall: 0.5 });
  ib += dr2.body + stick(120, 980, 430, 760, 46, 28, { edge: 10, beadSize: 4.6, bead: 44, ink: '#2a1830' }) + stick(904, 980, 594, 760, 46, 28, { edge: 10, beadSize: 4.6, bead: 44, ink: '#2a1830' });
  const icon = sq(ib, bgDef + blurDefs(12) + dr2.defs);
  add({
    slug: '02-chunky-candy', name: 'Chunky candy', kind: 'Mobile game logotype',
    idea: 'Soft, inflated letters in cream and peach with a thick plum outline and a glossy bucket drum for the U. The App Store look.',
    why: ['Reads like the top casual games in the store', 'Friendly and loud at any size', 'Icon: Bap’s face over a bucket drum, the most common game icon pattern'],
    logotype, icon, bg: '#2a1830', heroBg: ['#2fc6b8', '#0c5550'], character: 'Bap',
    palette: [['Cream', '#fff1dc'], ['Peach', '#ffb98f'], ['Plum ink', '#2a1830'], ['Low teal', C.teal], ['Hit yellow', C.yellow], ['Bucket red', C.red]],
  });
}

// =================================================================================================
// 3. Gloss hero: the bucket drum in the middle
// =================================================================================================
reseed(31);
{
  const L = twoLine(64, 94).map((q) => ({ ...q, r: q.r * 0.5 }));
  const top = letterShapes(L.filter((q) => q.i < 6));
  const bot = letterShapes(L.filter((q) => q.i >= 6));
  const a = dimensional(top, { inflate: 8, outlineW: 5, depth: 10, face: [[0, '#fff7c8'], [0.35, C.yellow], [1, C.orange]], depthColor: '#d2581b', depthColor2: '#7d2412', gloss: [-12, 46] });
  const b = dimensional(bot, { inflate: 8, outlineW: 5, depth: 10, face: [[0, '#d8fff9'], [0.35, '#45e0d0'], [1, '#169c91']], depthColor: '#11756d', depthColor2: '#08403c', lo: '#0c6e66', gloss: [82, 46] });
  const dr = bucketDrum(95, -6, 86, { outline: 3.2, tall: 1.05 });
  let body = a.body + b.body;
  body += stick(-2, -78, 112, 30, 9, 5.5, { edge: 2.8 }) + stick(192, -78, 78, 30, 9, 5.5, { edge: 2.8 });
  body += dr.body;
  for (const [x, y, r] of [[22, -40, 9], [168, -46, 7], [380, -16, 8], [-24, 120, 6], [400, 176, 7]]) body += p(sparkle(x, y, r), `fill="#fff" stroke="${C.bink}" stroke-width="1.6"`);
  const logotype = svg('-60 -110 500 340', body, blurDefs(5) + a.defs + b.defs + dr.defs);

  const [bg, bgDef] = rad([[0, '#ffe28a'], [0.35, '#ffa23a'], [0.75, '#e8503f'], [1, '#a92637']], 512, 430, 780, 'userSpaceOnUse');
  let ib = `<rect width="1024" height="1024" fill="url(#${bg})"/>` + rays(512, 470, 20, 1200, '#fff', 0.13, 0.05);
  const dr2 = bucketDrum(512, 400, 560, { outline: 18, tall: 0.92 });
  ib += stick(150, 70, 560, 420, 60, 34, { edge: 12, beadSize: 5.6, bead: 56, dropDx: 8, dropDy: 14 }) + stick(874, 70, 464, 420, 60, 34, { edge: 12, beadSize: 5.6, bead: 56, dropDx: 8, dropDy: 14 });
  ib += dr2.body;
  for (const [x, y, r] of [[170, 520, 46], [860, 470, 38], [800, 160, 30], [230, 860, 26]]) ib += p(sparkle(x, y, r), `fill="#fff" stroke="${C.bink}" stroke-width="7"`);
  const icon = sq(ib, bgDef + blurDefs(14) + dr2.defs);
  add({
    slug: '03-gloss-hero', name: 'Gloss hero', kind: 'Bucket drum logo',
    idea: 'Glossy yellow over glossy teal, with a real bucket drum as the U and crossed sticks behind it. Built like a game title screen.',
    why: ['The bucket drum becomes the hero object', 'Yellow and teal map to the game’s hit and low drum', 'Icon: the drum and sticks alone, readable at 32 px'],
    logotype, icon, bg: '#1c1714', heroBg: ['#ffa23a', '#a92637'],
    palette: [['Hit yellow', C.yellow], ['Orange', C.orange], ['Low teal', C.teal], ['Deep teal', '#169c91'], ['Bucket red', C.red], ['Ink', C.bink]],
  });
}

// =================================================================================================
// 4. Stencil tag
// =================================================================================================
reseed(41);
{
  const L = twoLine().map((q) => ({ ...q, r: q.r * 0.5 }));
  const bars = `<g fill="#000">${L.map((q) => { if (q.l === 'U') return ''; const y = q.l === 'T' ? 30 : q.l === 'L' ? 40 : 38; return at(q, `<rect x="-4" y="${y}" width="68" height="4.2"/>` + (q.l === 'B' || q.l === 'A' ? `<rect x="27" y="-4" width="4" height="22"/>` : '')); }).join('')}</g>`;
  const spray = `<filter id="spray" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".3"/></filter><filter id="over" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4"/></filter><filter id="over2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".7"/></filter>`;
  const mask = (mid) => `<mask id="${mid}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="600" height="400"><rect x="-100" y="-100" width="600" height="400" fill="#fff"/>${bars}</mask>`;
  const shapes = letterShapes(L);
  const drips = [[24, 78, 22], [140, 170, 14], [214, 80, 30], [300, 171, 18], [338, 80, 11]].map(([x, y, h]) => `<rect x="${x}" y="${y}" width="3.6" height="${h}" rx="1.8"/><circle cx="${x + 1.8}" cy="${y + h}" r="3.1"/>`).join('');
  const tag = poly([[-34, -26], [178, -34], [412, -22], [418, 196], [190, 206], [-30, 198]]);
  const body = `<g filter="url(#spray)">` + p(tag, `fill="${C.bink}" transform="translate(6 8)"`) + p(tag, `fill="${C.brick}"`)
    + `<g fill="${C.cream}" opacity=".2" filter="url(#over)">${shapes}</g><g fill="${C.cream}" mask="url(#stm)">${shapes}${drips}</g></g>`
    + at({ ...L[1], s: 1.08 }, cutLetter('U', '', { paperW: 15, inkW: 7 }));
  const logotype = svg('-50 -50 490 280', body, spray + mask('stm') + blurDefs(5));

  // Icon: a brick wall, a sprayed BB and the bucket stuck on top.
  let ib = `<rect width="1024" height="1024" fill="#7e2f22"/>`;
  for (let r = 0; r < 14; r++) for (let c = -1; c < 8; c++) {
    const x = c * 150 + (r % 2) * 75, y = r * 76;
    ib += `<rect x="${x + 4}" y="${y + 4}" width="142" height="68" fill="${['#a8402d', '#9b3a29', '#b2482f', '#943524'][(r * 3 + c * 7 + 20) % 4]}"/>`;
  }
  ib += `<rect width="1024" height="1024" fill="#1c1714" opacity=".18"/>`;
  const bb = [{ l: 'B', x: 0, y: 0, r: -5 }, { l: 'B', x: 66, y: 0, r: 4 }];
  const bbShapes = bb.map((q) => at(q, p(CUT[q.l], 'fill-rule="evenodd"'))).join('');
  const bbBars = `<g fill="#000">${bb.map((q) => at(q, `<rect x="-4" y="38" width="68" height="4.4"/><rect x="27" y="-4" width="4.2" height="22"/>`)).join('')}</g>`;
  ib += `<g filter="url(#spray)" transform="translate(130 170) scale(6)"><g fill="${C.cream}" opacity=".22" filter="url(#over2)">${bbShapes}</g><mask id="bbm" maskUnits="userSpaceOnUse" x="-50" y="-50" width="300" height="200"><rect x="-50" y="-50" width="300" height="200" fill="#fff"/>${bbBars}</mask><g fill="${C.cream}" mask="url(#bbm)">${bbShapes}<rect x="12" y="78" width="2.4" height="18" rx="1.2"/><rect x="100" y="78" width="2.4" height="11" rx="1.2"/></g></g>`;
  ib += `<g transform="translate(560 560) rotate(9) scale(5.6) translate(-30 -45)"><g fill="#000" opacity=".35" filter="url(#soft)" transform="translate(3 6)">${p(U_EDGE)}</g>${cutLetter('U', '', { paperW: 10, inkW: 6, shadow: [2, 4] })}</g>`;
  const icon = sq(ib, spray + blurDefs(10));
  add({
    slug: '04-stencil-tag', name: 'Stencil tag', kind: 'Street mark',
    idea: 'Sprayed through a stencil onto a brick-red patch, bridges and drips and all, with the bucket stuck on top like a sticker.',
    why: ['Pure street: corners, walls, buskers', 'Works in one colour on a wall or a T-shirt', 'Icon: BB sprayed on brick with the bucket sticker'],
    logotype, icon, bg: '#2b2420', heroBg: ['#3a302a', '#1c1714'],
    palette: [['Brick', C.brick], ['Cream', C.cream], ['Bucket red', C.red], ['Wall', '#7e2f22'], ['Ink', C.bink]],
  });
}

// =================================================================================================
// 5. Low vs high
// =================================================================================================
reseed(61);
{
  const L = twoLine();
  const seam = [[-60, 112], [70, 66], [118, 96], [210, 50], [262, 82], [440, 30]];
  const topS = poly([[-56, -46], [436, -54], ...seam.slice().reverse()]);
  const botS = poly([...seam, [436, 222], [-52, 214]]);
  const d = dimensional(letterShapes(L), { inflate: 4, outlineW: 4.5, depth: 7, face: [[0, '#ffffff'], [1, '#f3e2c2']], depthColor: '#b9a27a', depthColor2: '#6d5a3e', lo: '#c6ad83', loOpacity: 0.4, shadow: false });
  let body = '';
  body += p(topS, `fill="${C.bink}" transform="translate(6 8)"`) + p(botS, `fill="${C.bink}" transform="translate(6 8)"`);
  const [tg, tgd] = lin([[0, '#5fe3d6'], [1, '#1c9d92']]);
  const [og, ogd] = lin([[0, '#ffc15a'], [1, '#f07d16']]);
  body += p(topS, `fill="url(#${tg})"`) + p(botS, `fill="url(#${og})"`);
  body += p('M' + seam.map(([x, y]) => `${x} ${y}`).join('L'), `fill="none" stroke="${C.paper}" stroke-width="7" stroke-linejoin="round"`);
  body += d.body + at(L[1], cutLetter('U', '', { paperW: 12, inkW: 8 }));
  body += p(textPath('LOW', 330, -26, 15, 1.5) + textPath('HIGH', -36, 204, 15, 1.5), `fill="${C.bink}" opacity=".55"`);
  const logotype = svg('-70 -70 520 310', body, d.defs + tgd + ogd + blurDefs(5));

  // Icon: the two drum heads from the battle screen, low and high, sticks crossed over them.
  const pad = (cx, cy, r, top, side, label) => {
    let s = `<ellipse cx="${cx + 8}" cy="${cy + 60}" rx="${r * 1.04}" ry="${r * 0.86}" fill="#000" opacity=".3" filter="url(#soft)"/>`;
    s += `<ellipse cx="${cx}" cy="${cy + 40}" rx="${r}" ry="${r * 0.82}" fill="${side}" stroke="${C.bink}" stroke-width="14"/>`;
    s += `<rect x="${cx - r}" y="${cy}" width="${r * 2}" height="40" fill="${side}"/><line x1="${cx - r}" y1="${cy}" x2="${cx - r}" y2="${cy + 40}" stroke="${C.bink}" stroke-width="14"/><line x1="${cx + r}" y1="${cy}" x2="${cx + r}" y2="${cy + 40}" stroke="${C.bink}" stroke-width="14"/>`;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 0.82}" fill="#efe9dc" stroke="${C.bink}" stroke-width="14"/>`;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${r * 0.86}" ry="${r * 0.7}" fill="${top}"/>`;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${r * 0.7}" ry="${r * 0.56}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="8"/>`;
    s += p(textPath(label, cx - textWidth(label, 72, 4) / 2, cy + 26, 72, 4), `fill="${C.bink}" opacity=".82"`);
    return s;
  };
  const [ibg, ibgd] = lin([[0, '#2a221d'], [1, '#14100d']]);
  let ib = `<rect width="1024" height="1024" fill="url(#${ibg})"/>`;
  ib += p(poly([[0, 0], [1024, 0], [1024, 380], [0, 640]]), `fill="#1d8f86"`) + p(poly([[0, 640], [1024, 380], [1024, 1024], [0, 1024]]), `fill="#e07a16"`);
  ib += p('M0 640L1024 380', `stroke="${C.paper}" stroke-width="16"`);
  ib += pad(330, 360, 230, C.teal, '#147a72', 'LOW') + pad(700, 640, 230, C.orange, '#b85d0e', 'HIGH');
  ib += stick(80, 980, 420, 420, 54, 30, { edge: 11, beadSize: 5, bead: 50, dropDx: 8, dropDy: 14 }) + stick(990, 90, 640, 600, 54, 30, { edge: 11, beadSize: 5, bead: 50, dropDx: 8, dropDy: 14 });
  const icon = sq(ib, ibgd + blurDefs(12));
  add({
    slug: '05-low-vs-high', name: 'Low vs high', kind: 'Versus logo',
    idea: 'A battle in two colours: teal (the low drum) against orange (the high drum), split by a jagged cut, letters cut from cream card.',
    why: ['Tells the game in one look: two sides, two drums', 'Colours are the game’s own drum colours', 'Icon: the LOW and HIGH pads players tap, with sticks'],
    logotype, icon, bg: '#1c1714', heroBg: ['#2a221d', '#14100d'],
    palette: [['Low teal', C.teal], ['Orange', C.orange], ['Cream card', '#f3e2c2'], ['Paper', C.paper], ['Bucket red', C.red], ['Ink', C.bink]],
  });
}

// =================================================================================================
// 6. Corner badge
// =================================================================================================
reseed(5);
{
  const badge = (cx, cy, withText) => {
    let s = '';
    s += p(cutCircle(cx + 6, cy + 10, 186, 30, 0.012), `fill="${C.bink}"`);
    s += p(cutCircle(cx, cy, 186, 30, 0.012), `fill="${C.paper}"`);
    s += p(cutCircle(cx, cy, 174, 30, 0.012), `fill="${C.bink}"`);
    const [yg, ygd] = rad([[0, '#ffe37a'], [1, '#f2b220']], 0.4, 0.3, 0.8);
    s += `<defs>${ygd}</defs>` + p(cutCircle(cx, cy, 166, 30, 0.012), `fill="url(#${yg})"`);
    s += p(cutCircle(cx, cy, 116, 24, 0.015), `fill="${C.bink}"`);
    const [tg, tgd] = rad([[0, '#6fe8dc'], [1, '#169c91']], 0.45, 0.35, 0.75);
    s += `<defs>${tgd}</defs>` + p(cutCircle(cx, cy, 108, 24, 0.015), `fill="url(#${tg})"`);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + 0.13, a2 = a + 0.13; s += p(poly([[cx, cy], [cx + Math.cos(a) * 106, cy + Math.sin(a) * 106], [cx + Math.cos(a2) * 106, cy + Math.sin(a2) * 106]]), `fill="#fff" opacity=".18"`); }
    if (withText) {
      s += `<g fill="${C.bink}">${arcText('BUCKET BATTLE', cx, cy, 128, 44, 0, true, 3)}</g>`;
      s += `<g fill="${C.bink}">${arcText('THEY PLAY  YOU ANSWER', cx, cy, 130, 22, 180, false, 2.2)}</g>`;
      for (const a of [-118, 118]) { const r = (a - 90) * Math.PI / 180; s += p(star(cx + Math.cos(r) * 141, cy + Math.sin(r) * 141, 11), `fill="${C.bink}"`); }
    } else {
      for (let k = 0; k < 16; k++) { const r = (k / 16) * Math.PI * 2; s += p(star(cx + Math.cos(r) * 141, cy + Math.sin(r) * 141, 9), `fill="${C.bink}"`); }
    }
    s += stick(cx - 82, cy + 90, cx + 68, cy - 104, 11, 6.5, { edge: 3 }) + stick(cx + 82, cy + 90, cx - 68, cy - 104, 11, 6.5, { edge: 3 });
    s += `<g transform="translate(${cx - 39} ${cy - 80}) scale(1.32)">${cutLetter('U', '', { paperW: 14, inkW: 7 })}</g>`;
    return s;
  };
  const logotype = svg('-10 -10 420 425', badge(200, 200, true), blurDefs(5), 1200);
  const [bg, bgd] = rad([[0, '#d6573c'], [1, '#7e2a1f']], 512, 400, 760, 'userSpaceOnUse');
  const icon = sq(`<rect width="1024" height="1024" fill="url(#${bg})"/>` + rays(512, 512, 24, 1000, '#fff', 0.06) + `<g transform="translate(512 512) scale(2.12) translate(-200 -200)">${badge(200, 200, false)}</g>`, bgd + blurDefs(5));
  add({
    slug: '06-corner-badge', name: 'Corner badge', kind: 'Emblem',
    idea: 'A round seal for the corner: the bucket and crossed sticks in a teal sunburst, the name and “They play. You answer.” around it.',
    why: ['Feels like a club, a crew, a corner you earn', 'Great on merch, stickers and the loading screen', 'Icon: the seal without words, still a bucket at 32 px'],
    logotype, icon, bg: C.brick, heroBg: ['#d6573c', '#7e2a1f'],
    palette: [['Hit yellow', C.yellow], ['Low teal', C.teal], ['Paper', C.paper], ['Brick', C.brick], ['Bucket red', C.red], ['Ink', C.bink]],
  });
}

// =================================================================================================
// 7. Sound burst, with a character icon
// =================================================================================================
reseed(53);
{
  const L = twoLine();
  const cx = 192, cy = 92;
  let body = '';
  const b = burst(cx, cy, 255, 190, 16, 0.1, 0.1);
  body += p(b, `fill="${C.bink}" transform="translate(7 10)"`) + p(b, `fill="${C.paper}" stroke="${C.paper}" stroke-width="14" stroke-linejoin="round"`);
  const [bg1, bgd1] = rad([[0, '#fff2a8'], [0.6, C.yellow], [1, '#f6b419']], cx, cy, 260, 'userSpaceOnUse');
  body += p(b, `fill="url(#${bg1})"`) + p(burst(cx, cy, 214, 178, 16, 0.06, 0.3), `fill="${C.orange}"`);
  const bx = 93, by = 4;
  for (const [k, r] of [[0, 46], [1, 62]]) for (const side of [-1, 1]) {
    const pts = []; for (let t = 0; t <= 4; t++) { const a = (-90 + side * (32 + t * 11)) * Math.PI / 180; pts.push([bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.9]); }
    body += p('M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'), `fill="none" stroke="${C.bink}" stroke-width="${6 - k}" stroke-linejoin="round" stroke-linecap="square"`);
  }
  const d = dimensional(letterShapes(L), { inflate: 3, outlineW: 5, depth: 8, face: [[0, '#ffffff'], [1, '#f6ead2']], depthColor: '#c94a2c', depthColor2: '#7a2418', lo: '#d9c39c', loOpacity: 0.45, shadow: false });
  body += d.body + at(L[1], cutLetter('U', '', { paperW: 10, inkW: 9 }));
  const logotype = svg('-90 -190 560 560', body, bgd1 + d.defs + blurDefs(5), 1200);

  const [ib1, ibd] = rad([[0, '#fff2a8'], [0.55, C.yellow], [1, '#f08a1c']], 512, 470, 700, 'userSpaceOnUse');
  let ib = `<rect width="1024" height="1024" fill="${C.coral}"/>`;
  const bb = burst(512, 500, 640, 470, 14, 0.08, 0.2);
  ib += p(bb, `fill="${C.bink}" transform="translate(14 22)"`) + p(bb, `fill="url(#${ib1})" stroke="${C.bink}" stroke-width="16" stroke-linejoin="round"`);
  for (const [r, w] of [[380, 22], [450, 16]]) for (const side of [-1, 1]) {
    const pts = []; for (let t = 0; t <= 5; t++) { const a = (-90 + side * (40 + t * 9)) * Math.PI / 180; pts.push([512 + Math.cos(a) * r, 480 + Math.sin(a) * r * 0.85]); }
    ib += p('M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'), `fill="none" stroke="${C.bink}" stroke-width="${w}" stroke-linejoin="round"`);
  }
  ib += `<circle cx="512" cy="520" r="372" fill="#2a1b14"/><circle cx="512" cy="520" r="352" fill="#ffe9a8"/><clipPath id="c7"><circle cx="512" cy="520" r="352"/></clipPath><image href="${img('face-casey')}" x="152" y="120" width="720" height="900" preserveAspectRatio="xMidYMid slice" clip-path="url(#c7)"/><circle cx="512" cy="520" r="352" fill="none" stroke="${C.bink}" stroke-width="18"/>`;
  const icon = sq(ib, ibd + blurDefs(10));
  add({
    slug: '07-sound-burst', name: 'Sound burst', kind: 'Poster logo',
    idea: 'Cream letters punched out of a loud yellow burst, sound rings coming off the bucket. The icon puts Casey right in the blast.',
    why: ['The loudest option: posters, trailers, the App Store', 'Comic energy that fits a battle', 'Icon: a character’s face, hat breaking the burst'],
    logotype, icon, bg: C.coral, heroBg: ['#ff8f6e', '#d9533a'], character: 'Casey',
    palette: [['Hit yellow', C.yellow], ['Orange', C.orange], ['Coral', C.coral], ['Cream', '#f6ead2'], ['Bucket red', C.red], ['Ink', C.bink]],
  });
}

// =================================================================================================
// 8. Mascot pop: a character over the logo
// =================================================================================================
reseed(71);
{
  const L = [...'BUCKET'].map((l, i) => ({ l, i, x: i * 66, y: (i % 2 ? -4 : 3), r: [-5, 3, -3, 4, -2, 5][i] }));
  const d = dimensional(letterShapes(L), { inflate: 9, outlineW: 5.5, depth: 10, outline: '#1b2a3a', face: [[0, '#e8fffb'], [0.35, '#6ff0e2'], [1, '#1aa69b']], depthColor: '#14857c', depthColor2: '#0a3f44', lo: '#0f7d75', gloss: [-12, 44] });
  // The plate for BATTLE, like the banners under game titles.
  const plate = poly([[34, 96], [360, 90], [372, 118], [360, 176], [44, 182], [26, 150]]);
  const [pg, pgd] = lin([[0, '#ff5a66'], [1, '#a5162b']]);
  const bl = glyphs('BATTLE', 64, 3);
  const bw = bl.at(-1).x + bl.at(-1).w;
  const bShapes = bl.map((g, k) => `<path d="${g.d}" transform="translate(${200 - bw / 2 + g.x} ${162}) rotate(${[-3, 2, -2, 3, -2, 2][k]} ${g.w / 2} -24)"/>`).join('');
  const b2 = dimensional(bShapes, { inflate: 3, outlineW: 3.5, depth: 5, outline: '#3a0a14', face: [[0, '#ffffff'], [1, '#ffe2c4']], depthColor: '#d77b62', depthColor2: '#7e2a20', lo: false, shadow: false });
  let body = '';
  body += `<clipPath id="peek"><rect x="100" y="-240" width="360" height="280"/></clipPath><g clip-path="url(#peek)"><image href="${img('body-pocket')}" x="206" y="-166" width="240" height="446" preserveAspectRatio="xMidYMid meet"/></g>`;
  body += d.body;
  const dr = bucketDrum(96, 0, 72, { outline: 3, colors: { ink: '#1b2a3a' } });
  body += dr.body;
  body += `<g fill="#000" opacity=".3" filter="url(#soft)" transform="translate(4 14)">${p(plate)}</g>` + p(plate, `fill="#3a0a14" stroke="#3a0a14" stroke-width="14" stroke-linejoin="round" transform="translate(2 6)"`) + p(plate, `fill="url(#${pg})" stroke="#3a0a14" stroke-width="7" stroke-linejoin="round"`);
  body += p(poly([[46, 102], [352, 96], [356, 108], [48, 116]]), `fill="#fff" opacity=".28"`);
  body += b2.body;
  // Beat sparks around the letters, like the splashes on the references.
  for (const [x, y, r, a] of [[-28, 10, 9, -0.6], [-20, 62, 6, 0.4], [398, 0, 8, 0.5], [408, 70, 6, -0.3], [150, -44, 7, 0], [232, -40, 5, 0.2]]) body += `<g transform="translate(${x} ${y}) rotate(${a * 57})">${p(`M0 ${-r * 1.6}Q${r} 0 0 ${r}Q${-r} 0 0 ${-r * 1.6}Z`, `fill="#6ff0e2" stroke="#1b2a3a" stroke-width="2.4"`)}</g>`;
  body += `<g transform="translate(372 120) scale(.9)">${p(cutCircle(0, 0, 26, 10, 0.05), `fill="${C.yellow}" stroke="#1b2a3a" stroke-width="5"`)}${p(star(0, 0, 14), `fill="#1b2a3a"`)}</g>`;
  const logotype = svg('-60 -180 500 390', body, blurDefs(5) + d.defs + b2.defs + pgd + dr.defs);

  const [bg, bgd] = rad([[0, '#ffe7a6'], [0.4, '#ffb347'], [1, '#e8573f']], 512, 360, 820, 'userSpaceOnUse');
  let ib = `<rect width="1024" height="1024" fill="url(#${bg})"/>` + rays(512, 380, 18, 1200, '#fff', 0.14);
  ib += stick(150, 930, 870, 120, 56, 32, { edge: 12, beadSize: 5.4, bead: 52, dropDx: 8, dropDy: 14 }) + stick(874, 930, 154, 120, 56, 32, { edge: 12, beadSize: 5.4, bead: 52, dropDx: 8, dropDy: 14 });
  ib += `<circle cx="520" cy="540" r="372" fill="#000" opacity=".25" filter="url(#soft)"/><circle cx="512" cy="520" r="370" fill="#1b2a3a"/><circle cx="512" cy="520" r="348" fill="#6ff0e2"/>`;
  ib += `<clipPath id="c8"><circle cx="512" cy="520" r="348"/></clipPath><image href="${img('face-pocket')}" x="142" y="110" width="740" height="925" preserveAspectRatio="xMidYMid slice" clip-path="url(#c8)"/>`;
  const icon = sq(ib, bgd + blurDefs(12));
  add({
    slug: '08-mascot-pop', name: 'Mascot pop', kind: 'Character lockup',
    idea: 'Pocket, the player, standing behind a glossy teal BUCKET with BATTLE on a red plate. Built like the game title screens you sent.',
    why: ['Puts our cast front and centre, like the references', 'The plate gives a clear home for BATTLE and any subtitle', 'Icon: Pocket’s face, wide-eyed, sticks up'],
    logotype, icon, bg: '#1b2a3a', heroBg: ['#ffb347', '#e8573f'], character: 'Pocket',
    palette: [['Bright teal', '#6ff0e2'], ['Low teal', '#1aa69b'], ['Navy ink', '#1b2a3a'], ['Plate red', '#e63946'], ['Hit yellow', C.yellow], ['Cream', '#ffe2c4']],
  });
}

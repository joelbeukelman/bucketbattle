/**
 * Eight logo explorations for Bucket Battle: logotype, app icon and a brand sheet for each, and a contact sheet.
 * Usage (from the repo root): NODE_PATH=<scratch>/node_modules node docs/brand/directions/build.mjs
 *
 * Needs opentype.js and @resvg/resvg-js (install them in a scratch folder; they aren't project dependencies), the
 * character renders in docs/brand/directions/art/ (or CHAR_ART), and Archivo (docs/brand/fonts, or ARCHIVO).
 * Writes NN-name/{logotype.svg, logotype.png, app-icon.svg, app-icon-1024.png, brand-sheet.png} and contact-sheet.png.
 * None of this replaces the live logo or icon; these are options to pick from.
 */
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { textPath, textWidth, C } from '../lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
import { directions } from './directions.mjs';

const { Resvg } = createRequire(import.meta.url)('@resvg/resvg-js');
const archivo = process.env.ARCHIVO ?? join(here, '..', '..', 'fonts', 'Archivo[wdth,wght].ttf');
const fontOpts = existsSync(archivo) ? { fontFiles: [archivo], loadSystemFonts: false, defaultFontFamily: 'Archivo' } : { loadSystemFonts: true };
const png = (s, w) => new Resvg(s, { fitTo: { mode: 'width', value: w }, font: fontOpts }).render().asPng();
const uri = (b) => 'data:image/png;base64,' + b.toString('base64');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const vb = (s) => s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
const wrap = (s, n) => { const out = []; let line = ''; for (const w of s.split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line.trim()); line = w; } else line += ' ' + w; } out.push(line.trim()); return out; };
const text = (s, x, y, size, fill, o = '') => `<text x="${x}" y="${y}" font-family="Archivo" font-size="${size}" fill="${fill}" ${o}>${esc(s)}</text>`;
const cut = (s, x, y, size, fill, track = 0) => `<path d="${textPath(s.toUpperCase(), x, y, size, track)}" fill="${fill}"/>`;

/** An image fitted into a box, centred. */
const fit = (b64, iw, ih, x, y, w, h, extra = '') => {
  const s = Math.min(w / iw, h / ih), dw = iw * s, dh = ih * s;
  return `<image href="${b64}" x="${(x + (w - dw) / 2).toFixed(1)}" y="${(y + (h - dh) / 2).toFixed(1)}" width="${dw.toFixed(1)}" height="${dh.toFixed(1)}" ${extra}/>`;
};
const panel = (x, y, w, h, fill, r = 28, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

// Placeholder neighbours for the home-screen mock-up: plain tiles, nobody's real icon.
const neighbours = ['#5b8def', '#34c27a', '#f2f2f7', '#ffcc33', '#ff6b5e', '#8e6cf0', '#2bb3c0', '#f08bb5', '#3f4a5c', '#f7a440', '#7bd389'];
const glyph = (k, x, y, s) => {
  const c = 'rgba(255,255,255,.9)';
  return [
    `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s * 0.22}" fill="none" stroke="${c}" stroke-width="${s * 0.07}"/>`,
    `<rect x="${x + s * 0.28}" y="${y + s * 0.28}" width="${s * 0.44}" height="${s * 0.44}" rx="${s * 0.08}" fill="${c}"/>`,
    `<path d="M${x + s * 0.3} ${y + s * 0.66}L${x + s * 0.5} ${y + s * 0.3}L${x + s * 0.7} ${y + s * 0.66}Z" fill="${c}"/>`,
  ][k % 3];
};

const SW = 2400, SH = 1560, M = 64;
const sheetsMade = [];
directions.forEach((d, n) => {
  const dir = join(here, d.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'logotype.svg'), d.logotype);
  writeFileSync(join(dir, 'app-icon.svg'), d.icon);
  const [, , lw, lh] = vb(d.logotype);
  const ltPng = png(d.logotype, 2400);
  const icPng = png(d.icon, 1024);
  writeFileSync(join(dir, 'logotype.png'), ltPng);
  writeFileSync(join(dir, 'app-icon-1024.png'), icPng);
  const LT = uri(ltPng), IC = uri(icPng);
  const ltH = 2400 * lh / lw;
  // True-size icons, rendered at their real pixel size and drawn 1:1 on the sheet.
  const small = [180, 120, 87, 60, 40].map((s) => [s, uri(png(d.icon, s))]);

  let s = `<defs>${grad('hero', d.heroBg[0], d.heroBg[1])}<filter id="mono" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/></filter><filter id="lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#000" flood-opacity=".28"/></filter>`;
  s += `<clipPath id="bigIcon"><rect x="1690" y="188" width="646" height="646" rx="146"/></clipPath>`;
  s += `</defs><rect width="${SW}" height="${SH}" fill="#fbf4e6"/>`;
  // Header.
  s += cut(`${String(n + 1).padStart(2, '0')}`, M, 118, 64, C.coral, 2) + cut(d.name, M + 104, 118, 64, C.ink, 2);
  s += text(d.kind.toUpperCase(), M + 112 + textWidth(d.name.toUpperCase(), 64, 2), 116, 22, '#8a7b6f', 'letter-spacing="3"');
  s += text(d.idea, M, 162, 26, '#4c4038');
  // Hero: logotype on its own colour.
  s += panel(M, 188, 1592, 646, 'url(#hero)');
  s += fit(LT, 2400, ltH, M + 70, 218, 1452, 586);
  // App icon, big, with Apple's rounding, then true sizes.
  s += `<g filter="url(#lift)"><image href="${IC}" x="1690" y="188" width="646" height="646" clip-path="url(#bigIcon)"/></g>`;
  let x = 1690;
  for (const [sz, u] of small) {
    const r = sz * 0.2237;
    s += `<clipPath id="ic${sz}"><rect x="${x}" y="${1052 - sz}" width="${sz}" height="${sz}" rx="${r}"/></clipPath><image href="${u}" x="${x}" y="${1052 - sz}" width="${sz}" height="${sz}" clip-path="url(#ic${sz})"/>`;
    s += text(`${sz}`, x + sz / 2, 1080, 18, '#8a7b6f', 'text-anchor="middle"');
    x += sz + 22;
  }
  s += text('App icon · 1024 master, true sizes in px', 1690, 868, 20, '#8a7b6f');
  // Bottom row.
  const by = 1116, bh = 380;
  s += panel(M, by, 520, bh, '#ffffff', 28, 'stroke="#eadfcb" stroke-width="2"');
  s += fit(LT, 2400, ltH, M + 30, by + 26, 460, bh - 92);
  s += text('On light', M + 26, by + bh - 24, 18, '#8a7b6f');
  s += panel(M + 544, by, 520, bh, d.bg);
  s += fit(LT, 2400, ltH, M + 574, by + 26, 460, bh - 92);
  s += text('On dark', M + 570, by + bh - 24, 18, 'rgba(255,255,255,.7)');
  s += panel(M + 1088, by, 400, bh, '#ffffff', 28, 'stroke="#eadfcb" stroke-width="2"');
  s += `<g filter="url(#mono)">${fit(LT, 2400, ltH, M + 1112, by + 26, 352, bh - 92)}</g>`;
  s += text('Greyscale check', M + 1114, by + bh - 24, 18, '#8a7b6f');
  // Home screen.
  const hx = M + 1512, hw = 400;
  s += `<clipPath id="home"><rect x="${hx}" y="${by}" width="${hw}" height="${bh}" rx="28"/></clipPath><g clip-path="url(#home)"><rect x="${hx}" y="${by}" width="${hw}" height="${bh}" fill="url(#hero)"/><rect x="${hx}" y="${by}" width="${hw}" height="${bh}" fill="#000" opacity=".18"/>`;
  const ts = 76, gap = (hw - 4 * ts) / 5;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const k = r * 4 + c, tx = hx + gap + c * (ts + gap), ty = by + 46 + r * (ts + 56);
    if (k === 5) {
      s += `<clipPath id="hm"><rect x="${tx}" y="${ty}" width="${ts}" height="${ts}" rx="${ts * 0.2237}"/></clipPath><image href="${uri(png(d.icon, ts * 2))}" x="${tx}" y="${ty}" width="${ts}" height="${ts}" clip-path="url(#hm)"/>`;
      s += text('Bucket Battle', tx + ts / 2, ty + ts + 22, 13, '#fff', 'text-anchor="middle"');
    } else {
      s += `<rect x="${tx}" y="${ty}" width="${ts}" height="${ts}" rx="${ts * 0.2237}" fill="${neighbours[k % neighbours.length]}"/>` + glyph(k, tx, ty, ts);
      s += `<rect x="${tx + 12}" y="${ty + ts + 12}" width="${ts - 24}" height="8" rx="4" fill="#fff" opacity=".55"/>`;
    }
  }
  s += `</g>`;
  s += text('Home screen', hx + 22, by + bh - 20, 18, '#fff');
  // Palette and notes, right column.
  const px = M + 1936, pw = SW - M - px;
  s += panel(px, by, pw, bh, '#ffffff', 28, 'stroke="#eadfcb" stroke-width="2"');
  d.palette.forEach(([name, hex], k) => {
    const yy = by + 26 + k * 44;
    s += `<rect x="${px + 22}" y="${yy}" width="34" height="34" rx="9" fill="${hex}" stroke="rgba(0,0,0,.12)"/>`;
    s += text(name, px + 68, yy + 16, 17, C.ink) + text(hex.toUpperCase(), px + 68, yy + 34, 14, '#8a7b6f');
  });
  s += text('Palette', px + 22, by + bh - 24, 18, '#8a7b6f');
  // Why it fits, between the hero and the bottom row.
  s += text('Why it fits', M + 4, 878, 20, '#8a7b6f');
  d.why.forEach((w, k) => { s += text(`•  ${w}`, M + 4, 914 + k * 34, 22, '#4c4038'); });
  s += text((d.character ? `Character art: ${d.character}, from the game’s own renders. ` : '') + 'Type outlined from open-licence fonts (see README); drum ray-traced by render/drum.py.', M + 4, 1032 + 18, 18, '#8a7b6f');
  const final = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SH}" width="${SW}" height="${SH}">${s}</svg>`;
  const sheetPng = png(final, SW);
  writeFileSync(join(dir, 'brand-sheet.png'), sheetPng);
  sheetsMade.push({ d, LT, IC, ltH });
  console.log(d.slug);
});

// Contact sheet: 2 columns x 4 rows. Each card: logotype on its colour and the icon beside it.
const CW = 1120, CH = 470, G = 40, CM = 72, HEAD = 200, LAB = 124;
const W = CM * 2 + CW * 2 + G, H = HEAD + 4 * (CH + LAB + G) + CM - G;
let cs = `<defs>`;
sheetsMade.forEach(({ d }, k) => { cs += grad(`h${k}`, d.heroBg[0], d.heroBg[1]); });
cs += `</defs><rect width="${W}" height="${H}" fill="#fbf4e6"/>`;
cs += cut('Bucket Battle', CM, CM + 58, 64, C.ink, 2) + cut('8 logo explorations, round 2', CM + textWidth('BUCKET BATTLE', 64, 2) + 30, CM + 58, 64, C.coral, 2);
cs += text('Round two: bolder type from eight different families and ray-traced bucket drums. Options to pick from; the live logo is unchanged.', CM, CM + 106, 24, '#5a4e45');
sheetsMade.forEach(({ d, LT, IC, ltH }, k) => {
  const col = k % 2, row = Math.floor(k / 2), x = CM + col * (CW + G), y = HEAD + row * (CH + LAB + G);
  cs += panel(x, y, CW, CH, `url(#h${k})`, 26);
  cs += fit(LT, 2400, ltH, x + 30, y + 26, 700, CH - 52);
  const isz = 330, ix = x + CW - isz - 40, iy = y + (CH - isz) / 2;
  cs += `<clipPath id="ci${k}"><rect x="${ix}" y="${iy}" width="${isz}" height="${isz}" rx="${isz * 0.2237}"/></clipPath><image href="${IC}" x="${ix}" y="${iy}" width="${isz}" height="${isz}" clip-path="url(#ci${k})"/>`;
  cs += cut(`${k + 1}. ${d.name}`, x, y + CH + 44, 32, C.ink, 1);
  wrap(d.idea, 100).slice(0, 2).forEach((line, j) => { cs += text(line, x, y + CH + 80 + j * 28, 20, '#5a4e45'); });
});
writeFileSync(join(here, 'contact-sheet.png'), png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${cs}</svg>`, W));
console.log('contact-sheet.png');

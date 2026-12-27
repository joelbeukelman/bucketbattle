/**
 * Builds the brand kit's logo files from the game's own drawing of the wordmark.
 * Usage (from the repo root): node docs/brand/source/build-brand.mjs
 *
 * The letter outlines, colours and tilts are read from packages/play/src/home/Wordmark.tsx, so the kit follows the game:
 * change a letter there, run this again. PNGs are written only when @resvg/resvg-js can be loaded
 * (for example `npm i @resvg/resvg-js` in a scratch folder and run with NODE_PATH pointing at its node_modules).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const out = join(here, '..');
const src = readFileSync(join(root, 'packages/play/src/home/Wordmark.tsx'), 'utf8');

// --- Read the game's wordmark -------------------------------------------------------------------
const CUT = Object.fromEntries([...src.matchAll(/^\s+([A-Z]): '([^']+)',$/gm)].map((m) => [m[1], m[2]]));
const list = (name) => JSON.parse(src.match(new RegExp(`const ${name} = (\\[[^\\]]+\\])`))[1].replace(/'/g, '"'));
const FILL = list('FILL');
const TILT = list('TILT');
const bucketSrc = src.slice(src.indexOf('function Bucket'), src.indexOf('export function Wordmark'));
const bucketParts = [...bucketSrc.matchAll(/<path d="([^"]+)" fill="([^"]+)"(?: stroke="([^"]+)" strokeWidth="([^"]+)")?/g)].map((m) => ({ d: m[1], fill: m[2], stroke: m[3], width: m[4] }));
const U_EDGE = 'M4 22C2 -6 58 -6 56 22L50 79L11 80Z'; // the bucket's paper edge, as in Wordmark()
const U_BODY = 'M2 17L58 15L50 79L11 80Z';
for (const l of 'BCKETAL') if (!CUT[l]) throw new Error(`Letter ${l} not found in Wordmark.tsx`);
if (bucketParts.length < 5) throw new Error('Bucket paths not found in Wordmark.tsx');

const INK = '#1d1d22';
const PAPER = '#f6f3ec';
const CREAM = '#fbf4e6';
const VIEW = '-14 -20 404 210'; // the game's own viewBox: room for the paper edge and the tilt

const path = (d, attrs) => `<path d="${d}" ${attrs}/>`;
const bucketColour = () => bucketParts.map((p) => p.stroke
  ? path(p.d, `fill="none" stroke="${p.stroke}" stroke-width="${p.width}"`)
  : path(p.d, `fill="${p.fill}"`)).join('');
const bucketSolid = (c) => path(`${U_BODY}M11 20L49 19L48 25L12 26Z`, `fill="${c}" fill-rule="evenodd"`) + path('M6 22C4 -4 56 -4 54 22', `fill="none" stroke="${c}" stroke-width="5"`);

/** One letter, drawn the way each variant asks. i is its place in BUCKETBATTLE. */
const letter = (l, i, v) => {
  if (l === 'U') {
    if (v === 'color') return path(U_EDGE, `fill="${PAPER}" stroke="${PAPER}" stroke-width="19" stroke-linejoin="round" transform="translate(1.5 4)"`)
      + path(U_BODY, `fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="round" transform="translate(2 5)"`) + bucketColour();
    // The app icon's bucket has a slimmer paper edge and shadow (measured from the 1024 px PNG).
    if (v === 'icon') return path(U_EDGE, `fill="${PAPER}" stroke="${PAPER}" stroke-width="8.5" stroke-linejoin="round" transform="translate(1 1)"`)
      + path(U_BODY, `fill="${INK}" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round" transform="translate(2 3)"`) + bucketColour();
    if (v === 'cream' || v === 'ink') return path(U_BODY, `fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="round" transform="translate(2 5)"`) + bucketColour();
    return bucketSolid(v === 'mono-ink' ? INK : CREAM);
  }
  const d = CUT[l];
  if (v === 'color') return path(d, `fill="${PAPER}" stroke="${PAPER}" stroke-width="19" stroke-linejoin="round" transform="translate(1.5 4)"`)
    + path(d, `fill="${INK}" fill-rule="evenodd" stroke="${INK}" stroke-width="9" stroke-linejoin="round" transform="translate(2 5)"`)
    + path(d, `fill="${FILL[i % 6]}" fill-rule="evenodd"`);
  if (v === 'cream') return path(d, `fill="rgba(20,14,10,.45)" fill-rule="evenodd" stroke="rgba(20,14,10,.45)" stroke-width="4" stroke-linejoin="round" transform="translate(2 5)"`)
    + path(d, `fill="${CREAM}" fill-rule="evenodd"`);
  if (v === 'ink') return path(d, `fill="${INK}" fill-rule="evenodd"`);
  return path(d, `fill="${v === 'mono-ink' ? INK : CREAM}" fill-rule="evenodd"`);
};

const wordmark = (v) => {
  const letters = [...'BUCKET', ...'BATTLE'].map((l, i) => {
    const row = Math.floor(i / 6);
    return `<g transform="translate(${(i % 6) * 63 + row * 4} ${row * 90}) rotate(${TILT[i]} 30 40)">${letter(l, i, v)}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW}" width="808" height="420" role="img" aria-label="Bucket Battle">${letters}</svg>\n`;
};

const bucketMark = (v) => {
  const body = v === 'color' ? letter('U', 1, 'color') : bucketSolid(v === 'mono-ink' ? INK : CREAM);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -14 82 108" width="328" height="432" role="img" aria-label="Bucket Battle">${body}</svg>\n`;
};

/** The app icon, redrawn as vectors from the 1024 px PNG in apps/site/squarespace: the same bucket, its place and edges fitted to that PNG. */
const appIcon = (rounded = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" role="img" aria-label="Bucket Battle">
<defs>
<radialGradient id="sky" gradientUnits="userSpaceOnUse" cx="270" cy="150" r="1150">
<stop offset="0" stop-color="#ffac49"/><stop offset=".3" stop-color="#ff8e53"/><stop offset=".62" stop-color="#f56e57"/><stop offset=".78" stop-color="#e45c52"/><stop offset="1" stop-color="#d0454d"/>
</radialGradient>
<filter id="lift" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".35"/></filter>
${rounded ? '<clipPath id="corner"><rect width="1024" height="1024" rx="230"/></clipPath>' : ''}
</defs>
<g${rounded ? ' clip-path="url(#corner)"' : ''}><rect width="1024" height="1024" fill="url(#sky)"/>
<g filter="url(#lift)" transform="translate(231.25 148) scale(9.345)">${letter('U', 1, 'icon')}</g></g>
</svg>\n`;

// --- Write -------------------------------------------------------------------------------------
const files = {
  'logo/wordmark-color.svg': wordmark('color'),
  'logo/wordmark-cream.svg': wordmark('cream'),
  'logo/wordmark-ink.svg': wordmark('ink'),
  'logo/wordmark-mono-ink.svg': wordmark('mono-ink'),
  'logo/wordmark-mono-cream.svg': wordmark('mono-cream'),
  'logo/bucket-mark-color.svg': bucketMark('color'),
  'logo/bucket-mark-mono-ink.svg': bucketMark('mono-ink'),
  'logo/bucket-mark-mono-cream.svg': bucketMark('mono-cream'),
  'logo/app-icon.svg': appIcon(),
  'logo/app-icon-rounded-preview.svg': appIcon(true),
};
mkdirSync(join(out, 'logo'), { recursive: true });
for (const [name, svg] of Object.entries(files)) writeFileSync(join(out, name), svg);
console.log(`${Object.keys(files).length} SVGs written to docs/brand/logo`);

let Resvg;
try { ({ Resvg } = createRequire(import.meta.url)('@resvg/resvg-js')); } catch { console.log('No @resvg/resvg-js: PNGs skipped.'); process.exit(0); }
const png = (svg, size, by = 'width') => new Resvg(svg, { fitTo: { mode: by, value: size } }).render().asPng();
const PNG = [
  ...['color', 'cream', 'ink', 'mono-ink', 'mono-cream'].flatMap((v) => [600, 1200, 2400].map((w) => [`png/wordmark-${v}-${w}w.png`, files[`logo/wordmark-${v}.svg`], w])),
  ...['color', 'mono-ink', 'mono-cream'].flatMap((v) => [256, 512, 1024].map((h) => [`png/bucket-mark-${v}-${h}h.png`, files[`logo/bucket-mark-${v}.svg`], h, 'height'])),
  ...[1024, 512, 180, 167, 152, 120, 64, 32, 16].map((s) => [`png/app-icon-${s}.png`, files['logo/app-icon.svg'], s]),
];
mkdirSync(join(out, 'png'), { recursive: true });
for (const [name, svg, size, by] of PNG) writeFileSync(join(out, name), png(svg, size, by));
console.log(`${PNG.length} PNGs written to docs/brand/png`);

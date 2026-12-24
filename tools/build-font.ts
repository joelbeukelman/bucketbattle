/**
 * Bucket Cut, the game's own lettering: the capitals of the wordmark (home/Wordmark.tsx) drawn on to a whole alphabet.
 * Usage: pnpm font [preview.html]. Writes packages/play/src/type/bucket-cut.css, with the font inside it.
 * Every glyph is cut from a 60 x 80 card with straight edges (C7). There is no lower case: small letters are the same capitals cut a second
 * time, a little differently, so the two Ts of "Battle" aren't twins. To change a letter, change its points here.
 */
import { writeFileSync } from 'node:fs';
// @ts-expect-error: no types
import opentype from 'opentype.js';

type Point = [number, number];
/** [outline, width of the card]. */
const O_IN = 'M25 19L20 30L21 54L27 62L36 61L40 50L39 28L35 18Z';
const P_IN = 'M20 17L21 35L34 33L38 25L33 16Z';
const QUOTE = 'M4 1L19 2L15 28L6 29Z';
const GLYPHS: Record<string, [string, number?]> = {
  A: ['M21 2L40 1L59 78L41 79L37 63L22 64L18 79L1 77ZM30 23L25 49L35 48Z'],
  B: ['M4 3L36 1L52 11L53 27L44 37L57 48L56 67L42 79L3 78ZM20 16L20 31L33 30L37 23L33 15ZM20 45L21 64L36 63L41 55L35 45Z'],
  C: ['M40 1L57 12L52 26L38 17L25 21L20 39L26 59L40 62L51 53L58 67L44 79L20 77L5 60L3 26L18 5Z'],
  D: ['M4 3L32 1L52 14L57 40L50 66L31 79L3 78ZM20 18L21 62L32 60L40 40L33 19Z'],
  E: ['M4 2L53 1L51 17L21 18L21 31L46 30L45 46L21 46L22 62L54 61L55 78L3 79Z', 57],
  F: ['M4 2L54 1L52 18L21 19L21 34L46 33L45 49L21 49L20 79L3 78Z', 55],
  G: ['M40 1L57 11L50 25L38 17L26 20L20 39L25 59L38 62L42 52L32 51L33 37L58 38L56 70L40 79L19 77L5 60L3 26L18 5Z', 61],
  H: ['M3 2L20 1L21 31L39 30L40 2L57 1L57 79L40 78L39 47L21 48L20 79L3 78Z'],
  I: ['M4 2L22 1L23 79L3 78Z', 26],
  J: ['M30 1L48 2L49 58L38 76L20 79L5 71L3 54L19 51L21 62L31 60Z', 52],
  K: ['M3 2L20 1L20 29L38 2L57 3L36 37L58 77L38 79L21 48L21 79L4 78Z'],
  L: ['M4 1L21 3L22 61L52 59L54 78L3 79Z', 55],
  M: ['M3 79L5 2L21 1L36 34L52 2L67 1L70 78L53 79L51 36L41 60L31 60L21 36L20 78Z', 73],
  N: ['M3 78L4 2L19 1L40 44L40 2L57 1L56 79L42 78L20 36L20 79Z'],
  O: [`M19 3L42 1L57 22L56 57L42 78L18 79L4 59L3 23Z${O_IN}`],
  P: [`M4 2L36 1L53 12L55 33L43 48L21 50L20 79L3 78Z${P_IN}`, 57],
  Q: [`M19 3L42 1L57 22L56 52L51 63L60 74L49 84L39 75L18 79L4 59L3 23Z${O_IN}`],
  R: [`M4 2L36 1L53 12L54 32L43 44L58 77L39 79L27 49L21 50L20 79L3 78Z${P_IN}`],
  S: ['M38 1L54 9L50 23L35 17L23 20L23 28L46 35L56 48L53 68L38 79L17 78L3 67L9 53L23 62L36 61L38 53L14 45L4 32L6 12L20 3Z', 59],
  T: ['M1 3L58 1L57 18L38 18L40 79L21 78L21 19L2 20Z', 59],
  U: ['M3 2L20 1L21 55L28 62L37 59L39 2L57 1L56 60L42 77L19 79L5 63Z'],
  V: ['M1 2L19 1L30 51L41 2L59 3L39 79L21 78Z'],
  W: ['M1 2L18 1L25 45L34 18L47 17L55 46L62 1L79 3L66 78L50 79L41 48L31 79L15 78Z', 80],
  X: ['M3 3L21 1L31 25L40 2L58 3L42 39L59 77L40 79L30 54L20 79L1 77L19 40Z'],
  Y: ['M1 2L19 1L30 29L41 2L59 3L39 47L39 79L21 78L21 48Z'],
  Z: ['M4 2L56 1L55 16L27 61L57 60L56 78L3 79L4 62L32 19L5 19Z'],
  '0': [`M19 3L42 1L57 22L56 57L42 78L18 79L4 59L3 23Z${O_IN}`],
  '1': ['M17 1L31 2L32 79L15 78L15 24L5 29L1 15Z', 36],
  '2': ['M18 3L40 1L54 14L53 32L28 60L56 59L55 78L3 79L5 62L36 28L34 18L23 18L18 29L3 24Z', 58],
  '3': ['M5 4L51 2L51 17L38 31L52 42L55 60L42 77L19 79L3 68L11 54L24 62L35 60L37 50L30 44L17 45L16 32L28 19L6 20Z', 58],
  '4': ['M32 1L48 2L48 46L58 46L57 61L48 62L47 79L31 78L31 63L2 62L3 47ZM31 25L19 47L31 46Z'],
  '5': ['M7 2L52 1L51 18L23 19L22 30L42 30L55 43L54 64L40 78L18 79L3 68L11 54L23 62L34 61L38 52L34 45L20 45L6 49Z', 58],
  '6': ['M37 1L50 6L44 19L33 19L23 33L42 31L56 44L55 64L41 78L19 79L5 64L4 38L17 12ZM24 48L23 57L29 63L36 61L38 52L33 46Z', 59],
  '7': ['M3 2L55 1L56 17L31 79L13 77L35 20L4 19Z', 57],
  '8': ['M18 2L41 1L53 13L52 28L44 38L56 49L55 67L41 79L18 78L4 66L4 49L15 39L6 28L7 12ZM24 16L22 25L29 31L37 26L36 17ZM25 46L21 56L26 64L36 63L39 54L35 46Z'],
  '9': ['M23 79L10 74L16 61L27 61L37 47L18 49L4 36L5 16L19 2L41 1L55 16L56 42L43 68ZM36 32L37 23L31 17L24 19L22 28L27 34Z', 59],
  '.': ['M4 62L20 61L21 78L3 79Z', 24],
  ',': ['M4 61L21 60L20 76L10 90L2 87L7 77L3 77Z', 24],
  ':': ['M4 24L20 23L21 40L3 41ZM4 62L20 61L21 78L3 79Z', 24],
  '!': ['M3 2L23 1L19 53L7 54ZM5 62L21 61L21 78L4 79Z', 26],
  '?': ['M3 8L20 1L42 2L53 14L51 32L35 44L34 54L18 53L17 37L34 27L35 19L27 16L11 23ZM17 62L34 61L34 78L16 79Z', 55],
  "'": [QUOTE, 22],
  '‘': [QUOTE, 22],
  '’': [QUOTE, 22],
  '“': [`${QUOTE}M25 1L40 2L36 28L27 29Z`, 43],
  '”': [`${QUOTE}M25 1L40 2L36 28L27 29Z`, 43],
  '-': ['M4 34L35 33L34 49L3 50Z', 38],
  '–': ['M4 34L51 33L50 49L3 50Z', 54],
  '+': ['M18 20L33 19L33 34L49 33L48 48L33 49L32 64L17 63L18 49L3 48L4 34L18 34Z', 52],
  '/': ['M30 1L45 4L17 84L2 80Z', 46],
  '%': ['M14 3L27 2L34 14L32 30L21 37L9 34L3 20ZM17 13L14 23L20 27L24 17ZM48 2L61 5L27 79L14 76ZM52 44L65 46L71 60L66 75L54 79L43 72L40 56ZM55 55L51 65L57 69L61 60Z', 74],
  '&': ['M20 3L38 1L48 12L45 27L36 36L45 47L52 38L62 47L54 58L63 72L49 80L42 73L28 80L11 76L3 60L10 44L17 37L11 22ZM25 15L29 27L35 16ZM24 50L19 58L26 65L34 62Z', 65],
  '✓': ['M3 42L16 32L26 47L47 12L60 22L29 72Z', 63],
  '✕': ['M4 22L17 10L30 25L43 10L56 22L42 38L56 56L43 68L30 52L17 68L4 56L18 38Z'],
};
/** Marks that sit on top of a capital, so that names like José and Zoë hold together. */
const MARKS: Record<string, string> = {
  '\u0301': 'M27 -6L36 -22L49 -17L36 -4Z',
  '\u0300': 'M33 -6L24 -22L11 -17L24 -4Z',
  '\u0302': 'M12 -7L25 -22L36 -22L48 -7L36 -4L30 -11L23 -4Z',
  '\u0308': 'M12 -20L25 -21L25 -6L11 -5ZM35 -21L48 -20L49 -5L35 -6Z',
  '\u0303': 'M9 -9L19 -21L32 -14L42 -21L51 -14L40 -3L28 -9L18 -3Z',
  '\u030a': 'M24 -24L37 -24L43 -14L37 -4L24 -4L18 -14ZM28 -18L26 -13L30 -10L34 -14Z',
  '\u0327': 'M25 77L38 76L42 88L30 97L18 92L29 87Z',
};
const ACCENTED = 'ÁÀÂÄÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ';

const SCALE = 9;
const BASE = 79;
const parse = (d: string): Point[][] => d.split('Z').filter(Boolean).map((c) => c.slice(1).split('L').map((p) => p.split(' ').map(Number) as Point));
const area = (c: Point[]) => c.reduce((sum, [x, y], i) => sum + x * c[(i + 1) % c.length]![1] - c[(i + 1) % c.length]![0] * y, 0);
const inside = ([x, y]: Point, c: Point[]) => c.reduce((odd, [ax, ay], i) => {
  const [bx, by] = c[(i + 1) % c.length]!;
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
}, false);
/** Fonts fill by direction, so a hole has to run against the outline it is cut from. */
const wind = (all: Point[][]) => all.map((c) => (area(c) > 0 === all.some((o) => o !== c && inside(c[0]!, o)) ? [...c].reverse() : c));
/** A second cut of the same letter. Seeded, so the file only changes when a letter does. */
const recut = (all: Point[][], seed: number): Point[][] => {
  let s = seed * 7919;
  const slip = () => ((s = (s * 48271) % 2147483647) / 2147483647 - 0.5) * 3.4;
  const turn = ((seed % 5) - 2) * 0.011;
  return all.map((c) => c.map(([x, y]) => [x + (y - 40) * -turn + slip(), y + (x - 30) * turn + slip() * 0.8] as Point));
};

const glyphs = [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 300, path: new opentype.Path() }), new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: 235, path: new opentype.Path() })];
const add = (char: string, contours: Point[][], width: number) => {
  const path = new opentype.Path();
  for (const c of wind(contours)) {
    c.forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](Math.round(x * SCALE), Math.round((BASE - y) * SCALE)));
    path.close();
  }
  const unicode = char.codePointAt(0)!;
  glyphs.push(new opentype.Glyph({ name: `u${unicode.toString(16)}`, unicode, advanceWidth: Math.round((width + 3) * SCALE), path }));
};
const both = (char: string, contours: Point[][], width: number) => {
  add(char, contours, width);
  const small = char.toLowerCase();
  if (small !== char) add(small, recut(contours, char.codePointAt(0)!), width);
};
for (const [char, [d, width = 60]] of Object.entries(GLYPHS)) both(char, parse(d), width);
for (const char of ACCENTED) {
  const [letter, mark] = char.normalize('NFD') as unknown as [string, string];
  const [d, width = 60] = GLYPHS[letter]!;
  both(char, [...parse(d), ...parse(MARKS[mark]!).map((c) => c.map(([x, y]) => [x + (width - 60) / 2, y] as Point))], width);
}

const font = new opentype.Font({ familyName: 'Bucket Cut', styleName: 'Regular', unitsPerEm: 1000, ascender: 930, descender: -170, glyphs });
const data = Buffer.from(font.toArrayBuffer()).toString('base64');
const css = `/* Made by tools/build-font.ts (pnpm font): change the letters there. */
@font-face { font-family: 'Bucket Cut'; font-display: block; src: url(data:font/otf;base64,${data}) format('opentype'); }
`;
writeFileSync('packages/play/src/type/bucket-cut.css', css);
console.log(`${glyphs.length} glyphs, ${(data.length / 1024).toFixed(0)} KB`);
if (process.argv[2]) writeFileSync(process.argv[2], `<style>${css}p{font:44px/1.25 'Bucket Cut';margin:12px 20px;color:#ffd23f;-webkit-text-stroke:7px #1d1d22;paint-order:stroke fill;text-shadow:1px 4px 0 #1d1d22}body{background:#2f6d70}</style><p>ABCDEFGHIJKLMNOPQRSTUVWXYZ<p>abcdefghijklmnopqrstuvwxyz<p>0123456789 100% + 7/7 ? ! & , . : - ✓ ✕<p>You beat Gallon! Who’s playing?<p style="font-size:26px;-webkit-text-stroke-width:5px">Quarters and Eighths, Zoë José Ñandú Çağla<p style="font-size:18px;color:#fff;-webkit-text-stroke:0;text-shadow:none">Continue  New game  Create a character  Streetlights On  Resume`);

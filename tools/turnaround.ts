/**
 * Measure a character against its turnaround sheet: same four views, same stance, same scale.
 * Usage: pnpm turnaround [id…]   (default: every character with a layout in tools/turnaround-sheets.ts)
 * Writes OUT/<id>-turnaround.png: the sheet, the model, and both outlines (grey = agree, red = only the art, blue = only
 * the model), and prints how much the outlines overlap. OUT defaults to docs/progress/turnaround. WIDTHS=1 prints widths; POSES=1 also writes <id>-poses.png.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { SHEETS } from './turnaround-sheets';

const out = process.env.OUT ?? 'docs/progress/turnaround';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHEETS);
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
mkdirSync(out, { recursive: true });

// Vite belongs to the studio; borrow it rather than adding a second bundler.
const { build } = (await import(pathToFileURL(createRequire(`${process.cwd()}/apps/studio/package.json`).resolve('vite/package.json').replace('package.json', 'dist/node/index.js')).href)) as { build: (o: object) => Promise<unknown> };
const bundle = await build({
  configFile: false,
  root: 'apps/studio',
  logLevel: 'error',
  build: { write: false, minify: false, lib: { entry: `${process.cwd()}/apps/studio/src/characters/turnaround.ts`, formats: ['iife'], name: 'turnaround' } },
});
const code = (Array.isArray(bundle) ? bundle[0]! : (bundle as { output: { code: string }[] })).output[0] as { code: string };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
await page.addScriptTag({ content: code.code });

for (const id of ids) {
  const layout = SHEETS[id];
  if (!layout) throw new Error(`No turnaround layout for ${id}; add one to tools/turnaround-sheets.ts`);
  const art = readFileSync(layout.image);
  const ref = `data:image/jpeg;base64,${art.toString('base64')}`;
  const size = await page.evaluate(async (src) => {
    const i = new Image();
    i.src = src;
    await i.decode();
    return [i.width, i.height] as const;
  }, ref);
  const result = await page.evaluate((s) => (window as unknown as { sheet: (s: unknown) => Promise<any> }).sheet(s), {
    def: json(process.env.DEF ?? `assets/data/characters/${id}.json`),
    env: json('assets/data/environments/city-day.json'),
    ref,
    width: size[0],
    height: size[1],
    views: layout.views.map((v) => ({ turn: (v.turn * Math.PI) / 180, x: v.x, foot: v.foot, tall: v.foot - v.top })),
    crops: layout.views.map((v) => v.crop),
  });
  writeFileSync(`${out}/${id}-turnaround.png`, Buffer.from(result.png.split(',')[1], 'base64'));
  const score = result.views.map((v: { match: number }) => `${Math.round(v.match * 100)}%`).join(' ');
  console.log(`${id}: outline overlap ${score} (front, 3/4, side, back) · ${result.triangles} tris · ${result.drawCalls} draws · ${result.tall.toFixed(2)} m`);
  if (process.env.WIDTHS) for (const v of result.views) console.table(v.widths);
}

// POSES=1: the same characters moving, to catch cloth tearing or parts poking through.
if (process.env.POSES)
  for (const id of ids) {
    const poses = [['idle', 0.8], ['walk', 0.2], ['drum', 0.3], ['idle', 0.6, 'wave'], ['idle', 0.7, 'cheer'], ['idle', 0.6, 'shrug'], ['idle', 1, undefined, 'happy'], ['idle', 1, undefined, 'wince']];
    const png: string = await page.evaluate((s) => (window as unknown as { lineup: (s: unknown) => string }).lineup(s), {
      def: json(process.env.DEF ?? `assets/data/characters/${id}.json`),
      env: json('assets/data/environments/city-day.json'),
      width: 2560,
      height: 1500,
      poses,
      views: poses.map((_, i) => ({ turn: [0.5, 0.9, 0.35, 0.2, 0, -0.4, 0.3, 0][i]!, x: 330 + (i % 4) * 630, foot: 730 + Math.floor(i / 4) * 740, tall: 560 })),
    });
    writeFileSync(`${out}/${id}-poses.png`, Buffer.from(png.split(',')[1]!, 'base64'));
  }
await browser.close();

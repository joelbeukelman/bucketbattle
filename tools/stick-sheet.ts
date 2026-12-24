/**
 * Every pair of drumsticks side by side: close up from two sides, then the battle and street versions.
 * Usage: pnpm stick-sheet [out.png] [ids, comma separated: all their colours]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { StickDef } from '../packages/schema/src/index';
import { studioPage } from './studio-page';

const [out = 'sticks.png', ids] = process.argv.slice(2);
const pairs = StickDef.array().parse(JSON.parse(readFileSync('assets/data/sticks.json', 'utf8')));
const looks = pairs.flatMap((p) => (ids ? (ids.split(',').includes(p.id) ? p.colors : []) : p.colors.slice(0, 1)).map((c) => ({ shape: p.shape, colors: c.of })));
const { browser, page } = await studioPage();
const [across, width, height] = [6, 1500, 560];
const rows: string[] = [];
for (let i = 0; i < looks.length; i += across) {
  const row = looks.slice(i, i + across);
  rows.push(await page.evaluate((s) => (window as unknown as { sticks: (s: unknown) => string }).sticks(s), { looks: row, width: (width * row.length) / across, height }));
}
await page.setViewportSize({ width, height: height * rows.length });
await page.setContent(`<body style="margin:0;background:#8f9496">${rows.map((r) => `<img style="display:block" height="${height}" src="${r}">`).join('')}</body>`);
writeFileSync(out, await page.screenshot());
await browser.close();

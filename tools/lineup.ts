/**
 * Random characters side by side, as the creator's dice makes them. Usage: pnpm lineup [out.png] [seed] [how many]
 * The same seed always gives the same people. FACES=1 moves in on the heads.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CharacterDef } from '../packages/schema/src/index';
import { randomLook } from '../packages/characters/src/wardrobe';
import { rng } from '../packages/characters/src/geometry';
import { studioPage } from './studio-page';

const [out = 'lineup.png', seed = '1', count = '8'] = process.argv.slice(2);
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const pocket = CharacterDef.parse(json('assets/data/characters/07-kid.json'));
const { browser, page } = await studioPage();
const people: string[] = [];
for (let i = 0; i < Number(count); i++) {
  const def = CharacterDef.parse(randomLook(pocket, rng(Number(seed) * 100 + i)));
  console.log(def.name, def.stance, JSON.stringify(def.body));
  // The feet stand on one line and everyone is drawn to the same scale.
  people.push(await page.evaluate((s) => (window as unknown as { lineup: (s: unknown) => string }).lineup(s), {
    def, env: json('assets/data/environments/city-day.json'), width: 480, height: 800, poses: [['idle', 0.6]],
    views: [process.env.FACES ? { turn: 0.3, x: 240, foot: 130 + 1100 * def.body.height, tall: 1100 * def.body.height } : { turn: 0.3, x: 240, foot: 750, tall: 340 * def.body.height }],
  }));
}
await page.setViewportSize({ width: 1920, height: 800 * Math.ceil(people.length / 4) });
await page.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#8e9496">${people.map((p) => `<img width="480" height="800" src="${p}">`).join('')}</body>`);
writeFileSync(out, await page.screenshot());
await browser.close();

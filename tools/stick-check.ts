/**
 * Stick check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm stick-check [outDir] [url]
 * On a phone-sized screen: carries a bought pair round the street, picks another and its colour in the creator, then puts every pair in
 * hand in a battle. Fails when a choice isn't kept, when a locked pair can be picked, or when sticks hide so much of a drumhead that Low
 * and High are hard to tell apart. Saves pictures. Takes about a minute.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium, devices, type Page } from 'playwright';
import { StickDef } from '../packages/schema/src/index';

const [out = 'docs/progress/sticks', url = 'http://localhost:5173/?q=clean&map=level-01'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const pairs = StickDef.array().parse(JSON.parse(readFileSync('assets/data/sticks.json', 'utf8')));
/** Share of a drumhead that must still read as its own drum. */
const CLEAR = 0.85;

const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
// A game that has bought every pair for sale, and claims to have the locked one.
const sticks = Object.fromEntries(pairs.filter((p) => p.from === 'shop' || p.from === 'story').map((p) => [p.id, { tune: false, show: false, color: null }]));
/** A phone with that game open. */
async function play(): Promise<Page> {
  const page = await browser.newPage({ ...phone, deviceScaleFactor: 1 });
  page.setDefaultTimeout(25000);
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  // tsx names the functions it sends to the page with this.
  await page.addInitScript('window.__name = (f) => f');
  await page.addInitScript((sticks) => {
    if (!localStorage.getItem('bb-save-v2')) localStorage.setItem('bb-save-v2', JSON.stringify({ games: [{ id: 'g', who: 'pocket', world: 'world.nyc.level-01', won: ['enc.level-01.busker'], best: { 'enc.level-01.busker': 0.8 }, gear: { sticks: 'candy' }, purse: { sticks } }] }));
  }, sticks);
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats);
  await lifted(page);
  return page;
}
const lifted = (page: Page) => page.locator('.curtain.open').waitFor({ state: 'attached' });

async function street() {
  const page = await play();
  const shot = (name: string) => page.screenshot({ path: `${out}/${name}.png` });
  const button = (name: string | RegExp) => page.getByRole('button', { name }).first();
  await page.waitForTimeout(1500);
  await shot('street');

  // The creator: only what you own, and it stays picked.
  await button('Pause').click();
  await button('Your look and drums').click();
  await page.getByRole('tab', { name: 'Drums' }).click();
  await lifted(page);
  await page.waitForTimeout(2500);
  await shot('creator');
  if (await button(/Tuesday/).count()) errors.push('the Tuesday Sticks can be picked');
  await button(/^Little Dragon/).click();
  await button('Cloud').click();
  await page.waitForTimeout(1200);
  await shot('creator-colour');
  await button('Back to the game').click();
  await page.locator('.hud-pause').waitFor();
  await lifted(page);
  const g = (await page.evaluate(() => JSON.parse(localStorage.getItem('bb-save-v2')!))).games[0];
  if (g.gear.sticks !== 'dragon' || g.purse.sticks.dragon.color !== 'cloud') errors.push(`not saved: ${JSON.stringify([g.gear, g.purse.sticks.dragon])}`);
  await page.waitForTimeout(1000);
  await shot('street-colour');
  await page.evaluate(() => (window as any).__bb.view('bird'));
  await page.waitForTimeout(2500);
  await shot('street-near');
  await page.close();
}

async function battles() {
  const page = await play();

  // A battle, seen through your own eyes, with every pair.
  await page.evaluate(() => {
    const { encounters, teleport } = (window as any).__bb;
    teleport(encounters[0].at[0] + 2, encounters[0].at[1] + 2);
  });
  // Already beaten, so they wait to be asked.
  await page.locator('.hud-battle').click();
  await page.locator('.battle-card').waitFor();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/battle-beside.png` });
  await page.evaluate(() => ((window as any).__bb.cut.skip = true));
  await page.locator('.battle-actions').getByRole('button', { name: /^(Battle|Play again)$/ }).click();
  await page.locator('.battle.playing').waitFor();
  await page.waitForFunction(() => (window as any).__bb.cut.pov === 1);
  for (const { id } of pairs) {
    await page.evaluate((id) => (window as any).__bb.wear(id), id);
    await page.waitForTimeout(350);
    const png = (await page.screenshot({ path: `${out}/battle-${id}.png` })).toString('base64');
    const seen = await page.evaluate(async (png) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [img.width, img.height];
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const heads = [...document.querySelectorAll('.battle-drum span')].map((el) => el.getBoundingClientRect());
      // Teal and yellow: whichever of the two a point is nearer to in hue, if it has any colour at all.
      const hue = ([r, g, b]: number[]) => {
        const [max, min] = [Math.max(r!, g!, b!), Math.min(r!, g!, b!)];
        if (max - min < 40) return null;
        const h = max === r ? (g! - b!) / (max - min) : max === g ? 2 + (b! - r!) / (max - min) : 4 + (r! - g!) / (max - min);
        return (h * 60 + 360) % 360;
      };
      return [172, 44].map((own, i) => {
        const { left, top, width, height } = heads[i]!;
        const [cx, cy] = [left + width / 2, top + height / 2];
        let [mine, all] = [0, 0];
        const { half, tall } = { half: innerWidth * 0.19, tall: innerWidth * 0.15 };
        for (let y = -1; y <= 1; y += 0.08) for (let x = -1; x <= 1; x += 0.08) {
          if (x * x + y * y > 1) continue;
          all++;
          const h = hue([...ctx.getImageData(cx + x * half, cy + y * tall, 1, 1).data]);
          if (h !== null && Math.abs(h - own) < 26) mine++;
        }
        return mine / all;
      });
    }, png);
    const worst = Math.min(...seen);
    console.log(`${id.padEnd(9)} low ${(seen[0]! * 100).toFixed(0)}% high ${(seen[1]! * 100).toFixed(0)}% clear`);
    if (worst < CLEAR) errors.push(`${id} leaves only ${(worst * 100).toFixed(0)}% of a drumhead in its own colour`);
  }
  await page.close();
}

// The two halves don't need each other.
await Promise.all([street(), battles()]);
await browser.close();
for (const e of new Set(errors)) console.error(e);
console.log(errors.length ? 'FAIL' : 'PASS');
process.exit(errors.length ? 1 : 0);

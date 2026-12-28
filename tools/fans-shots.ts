/**
 * The fans close up: pictures of a corner's crowd from where you perform (ADR-0023), from the street, and from behind a battle.
 * Usage:
 *   pnpm dev   (in another shell)
 *   pnpm fans-shots [outDir] [url]
 * Every battle on level 2 is won, so each corner has its whole crowd. Prints how many triangles the street people drew.
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices, type Page } from 'playwright';

const [out = 'docs/progress/fans', url = 'http://localhost:5173/?q=full&map=level-02'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const regulars = ['metal', 'rap', 'country', 'kpop', 'marching', 'jazz'].map((id) => `enc.level-02.${id}`);
const bosses = ['rook', 'cadence', 'echo'].map((id) => `enc.level-02.${id}`);
const all = [0, 1, 2].flatMap((t) => [...regulars, bosses[t]!].map((id) => (t ? `${id}@${t + 1}` : id)));
// For the battle, Deuce's last season is left to play.
const won = process.env.MODE === 'battle' ? all.filter((id) => id !== 'enc.level-02.metal@3') : all;
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
const screens = { phone: { ...phone, deviceScaleFactor: 2 }, desktop: { viewport: { width: 1280, height: 800 } } } as const;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--no-sandbox'],
});
const errors: string[] = [];

async function open(name: keyof typeof screens): Promise<Page> {
  const page = await (await browser.newContext(screens[name])).newPage();
  page.setDefaultTimeout(90000);
  page.on('console', (m) => process.env.LOG && console.log(m.text()));
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.addInitScript('window.__name = (f) => f');
  await page.addInitScript((won) => {
    localStorage.setItem('bb-save-v2', JSON.stringify({ games: [{ id: 'g', who: 'pocket', world: 'world.nyc.level-02', won, best: Object.fromEntries(won.map((w) => [w, 0.95])) }] }));
  }, won);
  await page.goto(url);
  await page.waitForFunction('window.__bb && window.__bbStats');
  await page.locator('.curtain.open').waitFor({ state: 'attached' });
  return page;
}

const stats = (page: Page) => page.evaluate('({ tris: window.__bbStats?.triangles, calls: window.__bbStats?.calls })');

async function run(name: keyof typeof screens) {
  const page = await open(name);
  const which = Number(process.env.CORNER ?? 0);
  // Beside the musician, then on with the set.
  if (process.env.MODE === 'battle') {
    await page.evaluate(`{ const { encounters, teleport } = window.__bb; const e = encounters.find((e) => /metal/.test(e.id)); teleport(e.at[0] + 2, e.at[1] + 2); }`);
    await page.locator('.battle-card .primary').click();
    await page.waitForSelector('.battle.playing');
    await page.waitForTimeout(Number(process.env.WAIT ?? 9000));
    await page.screenshot({ path: `${out}/${name}-battle.png` });
    console.log(name, 'battle', await stats(page));
    return page.close();
  }
  await page.evaluate(`{ const { encounters, teleport } = window.__bb; const e = encounters[${which}]; teleport(e.at[0] + 3.1, e.at[1] + 1); }`);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/${name}-street.png` });
  const perform = page.getByRole('button', { name: 'Street perform', exact: true });
  if (await perform.count()) {
    await perform.click();
    await page.waitForTimeout(Number(process.env.PWAIT ?? 14000));
    await page.screenshot({ path: `${out}/${name}-perform.png` });
    console.log(name, 'perform', await stats(page));
  } else console.log(name, 'no Street perform button');
  await page.close();
}

for (const name of (process.env.ONLY ?? 'phone,desktop').split(',') as (keyof typeof screens)[]) await run(name);
await browser.close();
if (errors.length) console.error(errors.join('\n'));

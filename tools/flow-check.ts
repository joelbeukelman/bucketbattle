/**
 * Onboarding check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm flow-check [phone|desktop|side] [outDir] [url]
 * A new player's whole way in, by tapping: home, make a character, play, pause, home, continue, change looks, delete. Fails on errors,
 * on progress that isn't kept, and on anything tappable that is too small or off the screen (U2). Saves a picture of every screen.
 */
import { chromium, devices, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';

const [only, out = 'docs/progress/flow', url = 'http://localhost:5173/?q=clean'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
const screens = { phone: { ...phone, deviceScaleFactor: 1 }, side: { ...phone, deviceScaleFactor: 1, viewport: { width: 844, height: 390 } }, desktop: { viewport: { width: 1280, height: 800 } } };
const errors: string[] = [];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(name: keyof typeof screens) {
  const page = await browser.newPage(screens[name]);
  page.setDefaultTimeout(40000);
  const fail = (what: string) => errors.push(`${name}: ${what}`);
  page.on('pageerror', (e) => fail(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && fail(`console: ${m.text()}`));
  const button = (label: string | RegExp) => page.getByRole('button', { name: label }).first();
  const lifted = () => page.waitForSelector('.curtain.open', { state: 'attached' });
  const shot = async (id: string, wait = 1500) => {
    await page.waitForTimeout(wait);
    await fits(page, id);
    await page.screenshot({ path: `${out}/${name}-${id}.png` });
  };
  /** Every control is at least 44 px and inside the screen, unless its own list scrolls. */
  const fits = async (p: Page, id: string) => {
    const bad = await p.evaluate(() => {
      const [w, h] = [innerWidth, innerHeight];
      return [...document.querySelectorAll<HTMLElement>('button, input')].flatMap((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || el.closest('[inert], .hud.away') || getComputedStyle(el).visibility === 'hidden') return [];
        const label = el.getAttribute('aria-label') ?? el.textContent!.slice(0, 24);
        if (r.width < 43.5 || r.height < 43.5) return [`${label} is ${Math.round(r.width)}x${Math.round(r.height)}`];
        const scrolls = el.closest('.creator-body, .creator-tabs, .sheet, .home-panel, .pause');
        return !scrolls && (r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1) ? [`${label} is off the screen`] : [];
      });
    });
    for (const b of bad) fail(`${id}: ${b}`);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail(`${id}: scrolls sideways`);
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('bb-save-v2') ?? '{}'));

  await page.goto(url);
  await lifted();
  await shot('home');

  await button('Create a character').click();
  await shot('outfit', 1800);
  const tabs = ['Outfit', 'Body', 'Face', 'Hair', 'Extras'];
  for (const tab of tabs) {
    await page.getByRole('tab', { name: tab }).click();
    if (tab === 'Hair') await button('Afro').click();
    if (tab === 'Outfit') {
      await button('Skater').click();
      await button('Candy').click();
      await button('Shoes').click();
      await button('Hi-tops').click();
      await shot('swap', 1800);
      await button('Top').click();
      await button('Flannel').click();
    }
    if (tab === 'Body') await button('Lanky').click();
    if (tab === 'Face') await button('Big ears').click();
    if (tab === 'Extras') await button('Earrings').click();
    await shot(tab.toLowerCase(), 1800);
  }
  await page.getByRole('tab', { name: 'Hair' }).click();
  await button('Coral').click();
  await page.getByLabel('Name').fill('Maple');
  // A half-made character survives closing the page.
  await page.reload();
  await lifted();
  await button('Finish your character').click();
  if ((await page.getByLabel('Name').inputValue()) !== 'Maple') fail('the draft was lost');
  await page.getByLabel('Name').fill('  ');
  if (await page.locator('.creator-done .primary').isEnabled()) fail('a character without a name can start');
  await page.getByLabel('Name').fill('Maple');
  await button('Start playing').click();
  await page.waitForFunction(() => (window as any).__bb);
  await lifted();
  await shot('street', 1500);
  const made = await saved();
  if (made.characters?.[0]?.look.top.kind !== 'flannel-open' || made.characters[0].look.shoes.kind !== 'hi-tops') fail('the swapped pieces were not saved');
  if (made.characters?.[0]?.look.name !== 'Maple' || made.characters[0].look.hair.color !== '#e5573f' || made.draft) fail(`the character was not saved: ${JSON.stringify(made).slice(0, 200)}`);

  // Walk, pause, go home, come back to the same spot.
  await page.evaluate(() => (window as any).__bb.teleport((window as any).__bb.spawn[0] + 4, (window as any).__bb.spawn[1]));
  await page.waitForTimeout(600);
  await button('Pause').click();
  await shot('pause', 700);
  const spot = await page.evaluate(() => (window as any).__bb.player());
  await button('Home screen').click();
  await button(/^Continue/).waitFor();
  await lifted();
  await shot('home-again');
  await button(/^Continue/).click();
  await page.waitForSelector('.hud-pause');
  await lifted();
  const back = await page.evaluate(() => (window as any).__bb.player());
  if (Math.hypot(back.x - spot.x, back.z - spot.z) > 0.1) fail(`came back somewhere else: ${JSON.stringify([spot, back])}`);

  // Change looks from inside the game.
  await button('Pause').click();
  await button('Your look and drums').click();
  await page.getByRole('tab', { name: 'Extras' }).click();
  await lifted();
  await button('Beanie').click();
  await button('Back to the game').click();
  await page.waitForSelector('.hud-pause');
  await lifted();
  if ((await saved()).characters[0].look.hat.kind !== 'beanie') fail('the new hat was not saved');

  // Pausing a battle holds it; leaving goes back to the street.
  await page.evaluate(() => {
    const { encounters, teleport } = (window as any).__bb;
    teleport(encounters[0].at[0] + 2, encounters[0].at[1] + 2);
  });
  // Slow software frames would stretch the camera moves.
  await page.addStyleTag({ content: '.battle-stage { width: 40% !important; height: 40% !important; }' });
  await page.locator('.battle-card .primary').click();
  await page.waitForSelector('.battle.playing');
  await page.waitForTimeout(400);
  await button('Pause').click();
  await page.waitForTimeout(300);
  const clock = () => page.evaluate(() => (window as any).__bbBattle.now() as number);
  const held = await clock();
  await shot('pause-battle', 900);
  if (Math.abs((await clock()) - held) > 0.05) fail('the battle ran on while paused');
  await button('Leave the battle').click();
  await page.waitForSelector('.battle', { state: 'detached' });

  await button('Pause').click();
  await button('Home screen').click();
  await button('New game').waitFor();
  await lifted();
  await button('New game').click();
  await shot('who');
  await page.locator('.home .round').first().click();
  await button(/^Saved games/).click();
  await shot('games');
  await button(/^Delete/).click();
  await button('Delete for good').click();
  if ((await saved()).games.length) fail('the game was not deleted');
  await page.close();
}

await Promise.all((Object.keys(screens) as (keyof typeof screens)[]).filter((s) => !only || only === s).map((s) => run(s).catch((e) => errors.push(`${s}: ${e.message}`))));
await browser.close();
if (errors.length) {
  console.error(`FLOW CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`FLOW CHECK PASSED, pictures in ${out}`);

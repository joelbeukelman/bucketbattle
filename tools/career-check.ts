/**
 * Stars and fans check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm career-check [phone|desktop|side] [outDir] [url]
 * Wins, loses, practises, replays and changes gear, deciding battles through the dev hook instead of playing them. Fails when a star, a
 * fan, a tip or a prize isn't counted or kept, and on buttons that are too small or off the screen. Saves a picture of every step.
 */
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const [only, out = 'docs/progress/career', base = 'http://localhost:5173/?q=clean'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
const screens = { phone: { ...phone, deviceScaleFactor: 1 }, side: { ...phone, deviceScaleFactor: 1, viewport: { width: 844, height: 390 } }, desktop: { viewport: { width: 1280, height: 800 } } };
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// All six every season, and a boss of its own (ADR-0020).
const regulars = ['metal', 'rap', 'country', 'kpop', 'marching', 'jazz'].map((id) => `enc.level-02.${id}`);
const bosses = ['rook', 'cadence', 'echo'].map((id) => `enc.level-02.${id}`);
const seasons = (n: number) => Array.from({ length: n }, (_, t) => [...regulars, bosses[t]!].map((id) => (t ? `${id}@${t + 1}` : id))).flat();

async function run(name: keyof typeof screens) {
  const page = await browser.newPage(screens[name]);
  page.setDefaultTimeout(25000);
  const fail = (what: string) => errors.push(`${name}: ${what}`);
  page.on('pageerror', (e) => fail(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && fail(`console: ${m.text()}`));
  const button = (label: string | RegExp) => page.getByRole('button', { name: label }).first();
  const lifted = () => page.locator('.curtain.open').waitFor({ state: 'attached' });
  const saved = async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('bb-save-v2') ?? '{}'))).games[0];
  const small = () => page.addStyleTag({ content: '.battle-stage { width: 40% !important; height: 40% !important; }' });
  const shot = async (id: string, wait = 400) => {
    await page.waitForTimeout(wait);
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button')].flatMap((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || el.closest('[inert], .hud.away') || getComputedStyle(el).visibility === 'hidden' || el.classList.contains('battle-drum')) return [];
        const label = el.getAttribute('aria-label') ?? el.textContent!.slice(0, 24);
        if (r.width < 43.5 || r.height < 43.5) return [`${label} is ${Math.round(r.width)}x${Math.round(r.height)}`];
        return !el.closest('.creator-body, .creator-tabs, .home-panel, .pause') && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) ? [`${label} is off the screen`] : [];
      }),
    );
    for (const b of bad) fail(`${id}: ${b}`);
    await page.screenshot({ path: `${out}/${name}-${id}.png` });
  };
  /** Accept what the card offers, and let the battle end with this score. */
  const fight = async (score: number, press: string | RegExp = 'Battle') => {
    await page.locator('.battle-actions').getByRole('button', { name: press, exact: true }).click();
    await page.locator('.battle.playing').waitFor();
    await page.evaluate((s) => (window as any).__bbBattle.end(s), score);
    await page.locator('.battle.done .battle-card').waitFor();
    await page.waitForTimeout(3200);
  };
  const text = () => page.locator('.battle-card').innerText();
  const says = async (what: string) => (await text()).includes(what) || fail(`expected "${what}" in: ${(await text()).replace(/\n+/g, ' / ')}`);
  const near = (i: number) => page.evaluate((n) => {
    const { encounters, teleport } = (window as any).__bb;
    teleport(encounters[n].at[0] + 2, encounters[n].at[1] + 2);
  }, i);

  // A first game: lose, practise the round that went wrong, then win a little better each time.
  await page.goto(`${base}&map=level-01`);
  await page.waitForFunction(() => (window as any).__bb);
  await lifted();
  await small();
  await near(0);
  await page.locator('.battle-card').waitFor();
  await fight(0.4);
  await says('wins this time');
  await shot('lost');
  await fight(0.7, 'Practise slowly');
  await says('You’ve got it');
  await shot('practised');
  if ((await saved()).won.length) fail('practice counted as a win');
  await fight(0.7, 'Try the battle again');
  await says('Two stars at 80%');
  await says('20 fans');
  await says('15 tips');
  await says('You won bubblegum drums');
  await shot('one-star');
  await button('Use now').click();
  await fight(0.96, 'Play again');
  await says('+40');
  await says('You won a bucket hat');
  await shot('three-stars');
  await fight(0.81, 'Play again');
  await says('Your best is 96%');
  await says('60 fans');
  await says('45 tips');
  const g = await saved();
  if (g.best['enc.level-01.busker'] !== 0.96 || g.gear.paint !== 'bubblegum') fail(`not saved: ${JSON.stringify([g.best, g.gear])}`);
  await shot('no-better');

  // Far along: earlier battles, a locked boss, the pause menu, and gear.
  const id = g.id;
  await page.evaluate(([id, won]) => {
    const s = JSON.parse(localStorage.getItem('bb-save-v2')!);
    delete s.games[0].purse;
    Object.assign(s.games[0], { id, world: 'world.nyc.level-02', at: null, won: [...s.games[0].won, ...won], best: Object.fromEntries([...s.games[0].won, ...won].map((w: string, i: number) => [w, [0.97, 0.84, 0.7][i % 3]])) });
    // The page writes its own copy on the way out.
    (window as any).__next = JSON.stringify(s);
    addEventListener('pagehide', () => localStorage.setItem('bb-save-v2', (window as any).__next));
  }, [id, seasons(2)] as const);
  await page.goto(`${base}&map=level-02`);
  await page.waitForFunction(() => (window as any).__bb);
  await lifted();
  await small();
  await shot('street', 1500);
  // A save from before there were tips: every star in it must have been paid for, 15 each.
  const stars = Object.values<number>((await saved()).best).reduce((n, s) => n + (s >= 0.92 ? 3 : s >= 0.8 ? 2 : 1), 0);
  const chip = await page.locator('.hud-status').getAttribute('aria-label');
  if (!chip?.endsWith(` ${stars * 15} tips`)) fail(`${stars} stars should pay ${stars * 15} tips: ${chip}`);
  const dot = await page.evaluate(() => (window as any).__bb.encounters.findIndex((e: any) => e.label === 'Echo'));
  await near(dot);
  await page.locator('.hud-prompt.locked').waitFor();
  await shot('boss-prompt', 1500);
  // Season 3: Deuce plays any of his three seasons again.
  await near(await page.evaluate(() => (window as any).__bb.encounters.findIndex((e: any) => e.label === 'Deuce')));
  await page.locator('.hud-battle').click();
  await page.locator('.battle-songs').waitFor();
  await shot('songs');
  await button('Season 2').click();
  await fight(0.99);
  await shot('replayed');
  await page.locator('.battle-actions').getByRole('button', { name: 'Back to the street' }).click();
  await page.locator('.battle').waitFor({ state: 'detached' });
  await button('Pause').click();
  await shot('pause');
  await button('Your look and drums').click();
  await page.getByRole('tab', { name: 'Drums' }).click();
  await lifted();
  await button(/^Gold/).click();
  await shot('drums', 1500);
  await page.getByRole('tab', { name: 'Extras' }).click();
  await button('Bucket hat').click();
  await shot('hats', 2500);
  await button('Back to the game').click();
  await page.locator('.hud-pause').waitFor();
  await lifted();
  const after = await saved();
  if (after.gear.sticks !== 'gold') fail('the sticks were not saved');
  await page.evaluate(() => (window as any).__bb.teleport((window as any).__bb.spawn[0], (window as any).__bb.spawn[1]));
  await shot('dressed', 1500);
  await page.close();
}

await Promise.all((Object.keys(screens) as (keyof typeof screens)[]).filter((s) => !only || only === s).map((s) => run(s).catch((e) => errors.push(`${s}: ${e.message}`))));
await browser.close();
if (errors.length) {
  console.error(`CAREER CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`CAREER CHECK PASSED, pictures in ${out}`);

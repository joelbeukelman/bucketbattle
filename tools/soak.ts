/**
 * Soak test (see .claude/skills/quality-bar). Usage:
 *   pnpm dev   (in another shell)
 *   pnpm soak [rounds=5] [url]
 * Repeats the same tour (every encounter, starting and leaving its battle, sound toggle, change of view, walking, zoom, map open/close),
 * then goes home and back a few times, and fails on
 * page/console errors, a non-finite player position, a blown render budget, or GPU/JS
 * memory that keeps growing after the first (warm-up) round.
 */
import { chromium } from 'playwright';

const rounds = Number(process.argv[2] ?? 5);
if (!Number.isInteger(rounds) || rounds < 3) throw new Error('rounds must be an integer ≥ 3 (one is warm-up)');
const url = process.argv[3] ?? 'http://localhost:5173/?q=full&map=level-01'; // pinned: the heaviest tier, and no tier change mid-run

// ARCHITECTURE §7
const BUDGET = { calls: 150, triangles: 300_000, heapMB: 300 };
const HEAP_GROWTH_MB = 5;

const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// Phone-sized: the real budget, and fast enough in software rendering.
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
await page.goto(url);
await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats, null, { timeout: 60000 });
const cdp = await page.context().newCDPSession(page);

const stops: [number, number][] = await page.evaluate(() => [
  (window as any).__bb.spawn,
  ...(window as any).__bb.encounters.map((e: any) => e.at),
]);

const samples: { calls: number; triangles: number; geometries: number; textures: number; heapMB: number }[] = [];
for (let r = 0; r < rounds; r++) {
  let calls = 0;
  let triangles = 0;
  const peak = (s: { calls: number; triangles: number }) => {
    calls = Math.max(calls, s.calls);
    triangles = Math.max(triangles, s.triangles);
  };
  for (const [i, [x, z]] of stops.entries()) {
    await page.evaluate(([px, pz]) => (window as any).__bb.teleport(px, pz), [x + 1.5, z + 1.5] as const);
    if (i > 0) {
      // Walking up to someone flies into the battle: side by side, first person, and out again. Locked bosses stay on the street.
      await page.waitForSelector('.battle, .hud-prompt.locked');
      if (await page.locator('.battle').count()) {
        await page.locator('.battle-card .primary').click();
        await page.waitForSelector('.battle.playing');
        await page.waitForTimeout(1100); // stats for first person
        peak(await page.evaluate(() => (window as any).__bbStats));
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Leave the battle' }).click();
        await page.waitForSelector('.battle', { state: 'detached' });
      }
      await page.locator('.hud-pause').click();
      for (let n = 0; n < 2; n++) await page.getByRole('button', { name: /^Turn sound/ }).click();
      await page.getByRole('button', { name: 'Resume' }).click();
    }
    // Through all three views, so walking, zooming and battles are tried from each.
    await page.keyboard.press('v');
    const key = 'wasd'[i % 4]!;
    await page.keyboard.down(key);
    await page.waitForTimeout(500);
    await page.keyboard.up(key);
    await page.mouse.move(195, 420);
    await page.mouse.wheel(0, i % 2 ? -1200 : 1200);
    await page.keyboard.press('m');
    await page.waitForTimeout(150);
    await page.keyboard.press('m');
    await page.waitForTimeout(1100); // stats refresh once per second
    const s = await page.evaluate(() => ({ ...(window as any).__bbStats, p: (window as any).__bb.player() }));
    if (![s.p.x, s.p.z, s.p.heading].every(Number.isFinite)) errors.push(`round ${r}: player position is not finite`);
    peak(s);
  }
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const mem = await page.evaluate(() => (window as any).__bbStats);
  const sample = { calls, triangles, geometries: mem.geometries, textures: mem.textures, heapMB: +(usedSize / 1e6).toFixed(1) };
  samples.push(sample);
  console.log(`round ${r}${r === 0 ? ' (warm-up)' : ''}`, JSON.stringify(sample));
}

// Home and back into the game: each builds a whole 3D scene and must give all of it back.
// Locators, not waitForSelector: that keeps a handle on the old button, and with it the whole old page.
const trips: number[] = [];
for (let i = 0; i < 5; i++) {
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Home screen' }).click();
  await page.getByRole('button', { name: /^Continue/ }).waitFor();
  await page.locator('.curtain.open').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.locator('.hud-pause').waitFor({ state: 'attached' });
  await page.locator('.curtain.open').waitFor({ state: 'attached' });
  await page.waitForTimeout(700); // the old scene is let go half a second later
  await cdp.send('HeapProfiler.collectGarbage');
  trips.push(+((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6).toFixed(1));
}
console.log('home and back, heap MB', JSON.stringify(trips));
if (trips.at(-1)! - trips[1]! > HEAP_GROWTH_MB) errors.push(`JS heap grew ${trips[1]} → ${trips.at(-1)} MB going home and back`);
await browser.close();

const first = samples[1]!;
const last = samples.at(-1)!;
for (const k of ['geometries', 'textures'] as const) {
  if (last[k] > first[k]) errors.push(`${k} grew ${first[k]} → ${last[k]} over identical rounds (leak?)`);
}
if (last.heapMB - first.heapMB > HEAP_GROWTH_MB) errors.push(`JS heap grew ${first.heapMB} → ${last.heapMB} MB`);
for (const k of ['calls', 'triangles', 'heapMB'] as const) {
  const peak = Math.max(...samples.map((s) => s[k]));
  if (peak > BUDGET[k]) errors.push(`${k} ${peak} over budget ${BUDGET[k]}`);
}

if (errors.length) {
  console.error(`SOAK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log('SOAK PASSED');

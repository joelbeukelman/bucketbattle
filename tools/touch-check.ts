/**
 * Walking and looking check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm touch-check [outDir] [url]
 * On a phone-sized touch screen, in all three views: a tap that wobbles walks there, so does one on a building or the sky, a held finger
 * steers and stops, the camera comes round behind you by itself, and two fingers look without walking. Fails on any that don't.
 */
import { chromium, devices, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';

const [out = 'docs/progress/touch', url = 'http://localhost:5173/?q=clean&map=level-02'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(view: 'city' | 'bird' | 'eyes') {
  const page: Page = await browser.newPage({ ...phone, deviceScaleFactor: 0.5 });
  page.setDefaultTimeout(30000);
  const check = (ok: boolean, what: string) => (console.log(`${ok ? 'ok  ' : 'FAIL'} ${view}: ${what}`), ok || errors.push(`${view}: ${what}`));
  page.on('pageerror', (e) => errors.push(`${view}: page error: ${e.message}`));
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: [number, number][]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  const state = () => page.evaluate(() => {
    const { live, player } = (window as any).__bb;
    return { ...player(), yaw: live.cameraYaw, focus: { ...live.focus }, walking: live.walking } as { x: number; z: number; heading: number; yaw: number; focus: { x: number; z: number }; walking: boolean };
  });
  type At = { x: number; z: number };
  const far = (a: At, b: At) => Math.hypot(a.x - b.x, a.z - b.z);
  /** The game moves at most 0.05 s a frame, however slowly this machine draws, so wait in frames: 20 are at least a third of a second. */
  const frames = (n: number) => page.evaluate(`new Promise((done) => { let n = ${n}; (function next() { n-- > 0 ? requestAnimationFrame(next) : done(); })(); })`);
  /** A real thumb: it lands, slips a dozen pixels and lifts. */
  const tap = async (x: number, y: number) => {
    // Without waiting in between, or a slow frame here would turn it into a long press.
    await Promise.all([send('touchStart', [x, y]), send('touchMove', [x + 9, y + 11]), send('touchEnd')]);
  };

  await page.goto(url);
  await page.waitForFunction(() => !!(window as any).__bb);
  /** Out in the road, facing along it, with room on every side. */
  const road = () => page.evaluate(() => {
    const { teleport, spawn, live } = (window as any).__bb;
    teleport(spawn[0], spawn[1] + 9);
    live.player.heading = Math.PI / 2;
    live.cameraYaw = live.player.heading + Math.PI;
  });
  await road();
  await page.evaluate((v) => (window as any).__bb.view(v), view);
  await page.waitForTimeout(1500);
  await frames(4);

  let a = await state();
  await tap(250, view === 'eyes' ? 480 : 330);
  await frames(8);
  await page.screenshot({ path: `${out}/${view}-walking.png` });
  await frames(20);
  let b = await state();
  check(far(a, b) > 1.5, `a wobbling tap walks (${far(a, b).toFixed(1)} m)`);

  // High up the screen: a wall or the sky on the street, a roof in the city.
  a = b;
  await tap(120, 190);
  await frames(25);
  b = await state();
  check(far(a, b) > 1.5, `a tap up high walks too (${far(a, b).toFixed(1)} m)`);
  await road();
  await frames(6);

  a = await state();
  await send('touchStart', [195, 420]);
  await send('touchMove', [330, 420]);
  await frames(25);
  b = await state();
  await page.screenshot({ path: `${out}/${view}-steering.png` });
  await send('touchEnd');
  await frames(4);
  const c = await state();
  check(far(a, b) > 1.5, `a held finger steers (${far(a, b).toFixed(1)} m)`);
  check(!c.walking, 'letting go stops you');
  if (view !== 'city') check(Math.abs(b.yaw - a.yaw) > 0.3, `the camera came round by itself (${(b.yaw - a.yaw).toFixed(2)} rad)`);

  a = await state();
  await send('touchStart', [120, 420], [260, 420]);
  for (let i = 1; i <= 6; i++) await send('touchMove', [120 - i * 12, 420], [260 - i * 12, 420]);
  await send('touchEnd');
  await frames(8);
  b = await state();
  await page.screenshot({ path: `${out}/${view}-looking.png` });
  check(far(a, b) < 0.05, 'two fingers walk nowhere');
  check(view === 'city' ? far(a.focus, b.focus) > 2 : Math.abs(b.yaw - a.yaw) > 0.2, view === 'city' ? `two fingers slide the city (${far(a.focus, b.focus).toFixed(1)} m)` : `two fingers look round (${(b.yaw - a.yaw).toFixed(2)} rad)`);
  await page.close();
}

await Promise.all([run('city'), run('bird'), run('eyes')]);
await browser.close();
if (errors.length) {
  console.error(`TOUCH CHECK FAILED\n${errors.join('\n')}`);
  process.exit(1);
}
console.log(`TOUCH CHECK PASSED, pictures in ${out}`);

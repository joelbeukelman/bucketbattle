/**
 * Budget sweep. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm sweep [url]
 *   VIEW=bird|eyes pnpm sweep   (down on the street, looking across the whole map)
 * Plays a save with every battle won, so all the crowds and lights are out (ADR-0009). Zooms all the way out, visits a grid of spots and fails if any view is over the render budget. The soak test stays
 * near the musicians, so it never sees the heaviest views. Takes about a minute; run one level per process.
 */
import { chromium } from 'playwright';

const view = process.env.VIEW ?? 'city';
const url = process.argv[2] ?? 'http://localhost:5173/?q=full&map=level-02';
const BUDGET = { calls: 150, triangles: 300_000 }; // ARCHITECTURE §7

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 600, height: 400 } }); // Landscape sees more of the map than a phone.
await page.addInitScript(() => {
  const ids = ['01.busker', ...['marching', 'metal', 'rap', 'country', 'kpop', 'jazz'].map((id) => `02.${id}`)].map((id) => `enc.level-${id}`);
  localStorage.setItem('bb-progress-v1', JSON.stringify({ won: [1, 2, 3, 4, 5].flatMap((t) => ids.map((id) => (t > 1 ? `${id}@${t}` : id))) }));
});
await page.goto(url);
await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats, null, { timeout: 60000 });
await page.mouse.move(100, 200);
await page.mouse.wheel(0, 3000);
await page.evaluate((v) => (window as any).__bb.view(v), view);
await page.waitForTimeout(4000);

const views: { at: string; calls: number; triangles: number }[] = [];
for (const x of [20, 75, 115, 150, 190, 225])
  for (const z of [15, 60, 95, 125]) {
    await page.evaluate(([px, pz]) => {
      const bb = (window as any).__bb;
      bb.teleport(px, pz);
      // Towards the middle of the map: the most to see.
      bb.live.cameraYaw = Math.atan2(px - 120, pz - 70);
    }, [x, z] as const);
    await page.waitForTimeout(1700); // stats refresh once per second
    const { calls, triangles } = await page.evaluate(() => (window as any).__bbStats);
    views.push({ at: `${x},${z}`, calls, triangles });
  }
await browser.close();

for (const k of ['triangles', 'calls'] as const) {
  const worst = views.reduce((a, b) => (b[k] > a[k] ? b : a));
  const over = worst[k] > BUDGET[k];
  console.log(`${view}: ${over ? 'OVER' : 'ok'}  ${k} ${worst[k]} of ${BUDGET[k]} at ${worst.at}`);
  if (over) process.exitCode = 1;
}

/**
 * Pictures of the library of extras in the studio (ADR-0017, ADR-0018): everyone in rows, then single kinds walking, a few frames apart.
 * Usage:
 *   pnpm studio   (in another shell)
 *   pnpm extras-shots [outDir] [studioUrl] [kinds, comma separated]
 * `BUILD=hero|map|simple` picks how they are drawn (Close up, Street, Far off); hero by default. `FRAMES=4` takes that many frames,
 * `TURN=300` turns the view first.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [out = 'docs/progress/extras', base = 'http://localhost:5174/', kinds = 'jogger,listener,teen-fan,office-worker,elder-listener'] = process.argv.slice(2);
const build = ({ hero: 'Close up', map: 'Street', simple: 'Far off' } as const)[(process.env.BUILD ?? 'hero') as 'hero'];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const errors: string[] = [];

async function shoot(item: string, frames: number) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}#extras${item ? `-${item}` : ''}`);
  await page.locator('canvas').first().waitFor();
  await page.locator('.seg[aria-label="Drawn"] button', { hasText: build }).click();
  // The bodies are built in a worker: give it time.
  await page.waitForTimeout(item ? 9000 : 20000);
  const canvas = page.locator('canvas').first();
  // `TURN=300` drags the view round that many pixels first, to see them from the side.
  if (process.env.TURN) {
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + Number(process.env.TURN), box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(1500);
  }
  for (let f = 0; f < frames; f++) {
    await canvas.screenshot({ path: `${out}/${item || 'all'}-${process.env.BUILD ?? 'hero'}${frames > 1 ? `-${f}` : ''}.png` });
    if (f < frames - 1) await page.waitForTimeout(170);
  }
  await page.close();
}

if (!process.env.SKIP_ALL) await shoot('', 1);
for (const k of kinds.split(',').filter(Boolean)) await shoot(k, Number(process.env.FRAMES ?? 1));
await browser.close();
if (errors.length) console.error(errors.join('\n'));

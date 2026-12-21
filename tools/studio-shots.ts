/**
 * Screenshot the studio for visual review.
 * Usage: pnpm studio   (other shell), then  pnpm studio:shots [name…]
 *   no names: hub, switcher, playtest, every map (plan + 3D), every environment, every character
 *   names: only pages whose link contains one of them, e.g. `rap`, `maps`, `dusk`
 * Writes docs/progress/studio/<page>[-<view>][-phone].png. Add PHONE=1 for 390×844.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.env.STUDIO_URL ?? 'http://localhost:5174';
const out = process.env.OUT ?? 'docs/progress/studio';
const phone = !!process.env.PHONE;
const only = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1 });
page.on('pageerror', (e) => console.error('page error:', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
await page.goto(url);
await page.waitForSelector('.hub');

// Every page is reachable from the hub, so its links are the list.
const links = await page.$$eval('.hub a', (as) => [...new Set(as.map((a) => a.getAttribute('href')!.slice(1)))]);
const pages = ['hub', ...links.filter((l) => /-/.test(l))].filter((p) => !only.length || only.some((o) => p.includes(o)));
const shot = (name: string) => page.screenshot({ path: `${out}/${name}${phone ? '-phone' : ''}.png` });

for (const name of pages) {
  await page.evaluate((h) => void (location.hash = h), name);
  await page.waitForTimeout(3000);
  await shot(name);
  if (name === 'hub') {
    await page.keyboard.press('.');
    await page.waitForTimeout(1200);
    await shot('switcher');
    await page.keyboard.press('Escape');
  } else if (name.startsWith('maps-')) {
    await page.getByRole('button', { name: '3D', exact: true }).click();
    await page.waitForTimeout(2500);
    await shot(`${name}-3d`);
  } else if (name.startsWith('characters-')) {
    await page.getByRole('button', { name: 'Both', exact: true }).click();
    await page.waitForTimeout(900);
    await page.locator('.canvas-wrap').screenshot({ path: `${out}/${name}-both${phone ? '-phone' : ''}.png` });
    await page.getByRole('button', { name: 'Battle', exact: true }).click();
  }
}
await browser.close();
console.log(`${pages.length} pages saved to ${out}`);

/**
 * Battle check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm battle-check [url]
 * Walks up to the first musician, accepts, and wins by touching the 3D drumheads on the beat, on a phone-sized screen.
 * Fails on errors, a tap that misses its drum, or a camera move that never arrives. Takes about a minute.
 */
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173/?q=clean&map=level-01';
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.setDefaultTimeout(30000);
page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
// Count open audio, to see that leaving a battle really ends it.
await page.addInitScript(() => {
  const all: AudioContext[] = [];
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(o?: AudioContextOptions) {
      super(o);
      all.push(this);
    }
  };
  (window as any).__openAudio = () => all.filter((c) => c.state !== 'closed').length;
});
await page.goto(url);
await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats);
// Shrink the drawing (not the page): slow software frames would stretch the camera moves and make every tap late.
await page.addStyleTag({ content: '.battle-stage { width: 25% !important; height: 25% !important; }' });

await page.evaluate(() => {
  const { encounters, teleport } = (window as any).__bb;
  teleport(encounters[0].at[0] + 2, encounters[0].at[1] + 2);
});
await page.locator('.battle-card .primary').click();
await page.waitForSelector('.battle.playing');

// Walk away mid-battle: the drums stop at once, and A asks them again.
const open = () => page.evaluate(() => (window as any).__openAudio() as number);
const during = await open();
await page.locator('.battle-leave').click();
await page.waitForSelector('.battle.leaving');
await page.waitForTimeout(150);
if ((await open()) !== during - 1) errors.push(`drums still open after leaving (${during} → ${await open()})`);
await page.waitForSelector('.battle', { state: 'detached' });
await page.locator('.hud-btn-a').click();
await page.locator('.battle-card .primary').click();
await page.waitForSelector('.battle.playing');

// Software rendering is too slow to send touches from outside in time, so the page taps itself, at the drumheads' screen positions.
// A real touch carries the time it happened, however late the page gets to it; these do too.
await page.evaluate(() => {
  const { plan, now } = (window as any).__bbBattle;
  const heads = [...document.querySelectorAll('.battle-drum span')].map((el) => el.getBoundingClientRect());
  const spot = { low: heads[0]!, high: heads[1]! } as Record<string, DOMRect>;
  for (const round of plan.rounds)
    for (const note of round.notes) {
      const { x, y, width, height } = spot[note.pad]!;
      const at = { clientX: x + width / 2, clientY: y + height / 2 };
      const wait = (round.reply + note.time - now()) * 1000;
      const stamp = performance.now() + wait;
      setTimeout(() => {
        const tap = new PointerEvent('pointerdown', { ...at, bubbles: true, pointerType: 'touch' });
        Object.defineProperty(tap, 'timeStamp', { value: stamp });
        document.elementFromPoint(at.clientX, at.clientY)!.dispatchEvent(tap);
      }, wait);
    }
});
await page.waitForSelector('.battle.done', { timeout: 60000 });
const result = await page.locator('.battle-card h2').textContent();
const rounds = (await page.locator('.battle-rounds li').allTextContents()).join(' ');
if (result?.startsWith('You beat')) {
  await page.locator('.battle-card .primary').click();
  await page.waitForSelector('.battle', { state: 'detached' });
  await page.waitForSelector('.hud:not(.away)');
} else errors.push(`expected a win, got "${result}" (${rounds})`);
await browser.close();

if (errors.length) {
  console.error(`BATTLE CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`BATTLE CHECK PASSED: ${result} (${rounds})`);

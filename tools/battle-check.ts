/**
 * Battle check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm battle-check [name][@tier] [url] [ms]
 * `ms` puts every tap that much late (below zero, early), as on a phone that sounds late: it should still win.
 * Walks up to a musician of level 2 (Deuce, who has the shortest battle, unless you name someone else), accepts, and wins by touching the 3D drumheads on the beat, on a phone-sized screen.
 * Fails on errors, a tap that misses its drum, a camera move that never arrives, or a band that doesn't play. Takes about a minute.
 */
import { chromium } from 'playwright';

const [who = '', tier = 1] = (process.argv[2] ?? 'Deuce').split('@').map((x, i) => (i ? Number(x) : x)) as [string, number?];
const url = process.argv[3] ?? `http://localhost:5173/?q=clean&map=level-0${who === 'Gallon' ? 1 : 2}`;
const lag = Number(process.argv[4] ?? 0) / 1000;
const errors: string[] = [];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.setDefaultTimeout(30000);
page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
// Bosses only play once the season's six are beaten, and each season has its own boss (ADR-0020).
const regulars = ['metal', 'rap', 'country', 'kpop', 'marching', 'jazz'].map((id) => `enc.level-02.${id}`);
const bossOf = { 1: 'Rook', 2: 'Cadence', 3: 'Echo' } as Record<number, string>;
const bossId = { Rook: 'enc.level-02.rook', Cadence: 'enc.level-02.cadence', Echo: 'enc.level-02.echo' } as Record<string, string>;
const at = (t: number) => (t > 1 ? `@${t}` : '');
const before = Array.from({ length: tier - 1 }, (_, i) => [...regulars, bossId[bossOf[i + 1]!]!].map((id) => id + at(i + 1))).flat();
await page.addInitScript((won) => localStorage.setItem('bb-progress-v1', JSON.stringify({ won })), [...before, ...(who === bossOf[tier] ? regulars.map((id) => id + at(tier)) : [])]);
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
  // Band notes are the only sounds with a set end.
  const stop = AudioBufferSourceNode.prototype.stop;
  (window as any).__bandNotes = 0;
  AudioBufferSourceNode.prototype.stop = function (when?: number) {
    (window as any).__bandNotes++;
    stop.call(this, when);
  };
  (window as any).__openAudio = () => all.filter((c) => c.state !== 'closed').length;
});
await page.goto(url);
await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats);
// Shrink the drawing (not the page): slow software frames would stretch the camera moves and make every tap late.
await page.addStyleTag({ content: '.battle-stage { width: 25% !important; height: 25% !important; }' });

await page.evaluate((who) => {
  const { encounters, teleport } = (window as any).__bb;
  const { at } = encounters.find((e: any) => e.label === who);
  teleport(at[0] + 2, at[1] + 2);
}, who);
await page.locator('.battle-card .primary').click();
await page.waitForSelector('.battle.playing');

// Walk away mid-battle: the drums stop at once, and Battle asks them again.
const open = () => page.evaluate(() => (window as any).__openAudio() as number);
await page.locator('.hud-pause').click();
const during = await open(); // now, because the first button press opens the menu's own sound, which stays
await page.getByRole('button', { name: 'Leave the battle' }).click();
await page.waitForSelector('.battle.leaving');
await page.waitForTimeout(150);
if ((await open()) !== during - 1) errors.push(`drums still open after leaving (${during} → ${await open()})`);
await page.waitForSelector('.battle', { state: 'detached' });
await page.locator('.hud-battle').click();
await page.locator('.battle-card .primary').click();
await page.waitForSelector('.battle.playing');

// Software rendering is too slow to send touches from outside in time, so the page taps itself, at the drumheads' screen positions.
// A real touch carries the time it happened, however late the page gets to it; these do too.
await page.evaluate((lag) => {
  const { plan, now } = (window as any).__bbBattle;
  const heads = [...document.querySelectorAll('.battle-drum span')].map((el) => el.getBoundingClientRect());
  const spot = { low: heads[0]!, high: heads[1]! } as Record<string, DOMRect>;
  for (const round of plan.rounds)
    for (const note of round.notes) {
      const { x, y, width, height } = spot[note.pad]!;
      const at = { clientX: x + width / 2, clientY: y + height / 2 };
      const wait = (round.reply + note.time + lag - now()) * 1000;
      const stamp = performance.now() + wait;
      setTimeout(() => {
        const tap = new PointerEvent('pointerdown', { ...at, bubbles: true, pointerType: 'touch' });
        Object.defineProperty(tap, 'timeStamp', { value: stamp });
        document.elementFromPoint(at.clientX, at.clientY)!.dispatchEvent(tap);
      }, wait);
    }
}, lag);
await page.waitForSelector('.battle.done', { timeout: 150000 });
const band = await page.evaluate(() => (window as any).__bandNotes as number);
if (!band) errors.push('the band never played');
const result = await page.locator('.battle-card h2').textContent();
const rounds = (await page.locator('.battle-rounds li').allTextContents()).join(' ');
if (result?.startsWith('You beat')) {
  await page.locator('.battle-card .primary').click();
  await page.waitForSelector('.battle', { state: 'detached' });
  await page.waitForSelector('.hud:not(.away)');
  // Beating the season's boss opens the next season: the same three, new battles.
  if (who === bossOf[tier] && tier < 3) await page.waitForFunction((end) => (window as any).__bb.encounters.filter((e: any) => !e.retired).every((e: any) => e.id.endsWith(end)), at(tier + 1), { timeout: 5000 }).catch(() => errors.push(`beating ${who} did not open the next season`));
} else errors.push(`expected a win, got "${result}" (${rounds})`);
await browser.close();

if (errors.length) {
  console.error(`BATTLE CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`BATTLE CHECK PASSED: ${result} (${rounds}), ${band} notes from the band`);

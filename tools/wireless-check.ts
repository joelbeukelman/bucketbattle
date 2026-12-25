/**
 * Wireless headphones check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm wireless-check [url] [delay in ms] [setup|battle|off]
 * Plays as someone who hears everything that much late: sets the headphones up from the pause menu, then wins a battle by tapping when the
 * notes reach their ears, by the sound card's own clock and not the game's. Also: the note lane passes when a note is heard, your own drum makes
 * no sound, the setting survives a reload, and off means off. `setup` does only the first half and `battle` only the second, so they can run at the same time.
 * `off` plays that battle without the mode, to see what it is for: the lane runs far ahead of the sound, and your own drum answers late.
 */
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:5173/';
const late = Number(process.argv[3] ?? 280) / 1000;
const part = process.argv[4];
const off = part === 'off';
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
// Every drum is a recording and the metronome is a tone of its own pitch. So this sees what is played, and when.
await page.addInitScript(() => {
  const w = window as any;
  w.__tones = new Map<BaseAudioContext, number[]>();
  w.__played = 0;
  const pitch = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function (value, at) {
    (this as any).__from ??= value;
    return pitch.call(this, value, at);
  };
  const tone = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (at = 0) {
    if ([1700, 1250].includes((this.frequency as any).__from)) w.__tones.set(this.context, [...(w.__tones.get(this.context) ?? []), at]);
    tone.call(this, at);
  };
  const buffer = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args: any[]) {
    w.__played++;
    (buffer as any).apply(this, args);
  };
  /** The metronome that is on now. */
  w.__metronome = () => [...w.__tones].reverse().find(([ctx, at]: any) => ctx.state === 'running' && at.length >= 4);
  /** Presses at `at` seconds on that sound card's clock. Returns by a promise how many sounds it made. A real touch carries the time it happened; so do these. */
  w.__press = (ctx: AudioContext, at: number, spot: () => { el: Element; x: number; y: number } | null) =>
    new Promise<number>((done) => {
      const wait = (at - ctx.currentTime) * 1000;
      const stamp = performance.now() + wait;
      setTimeout(() => {
        const to = spot();
        if (!to) return done(0);
        const tap = new PointerEvent('pointerdown', { clientX: to.x, clientY: to.y, bubbles: true, pointerType: 'touch' });
        Object.defineProperty(tap, 'timeStamp', { value: stamp });
        const before = w.__played;
        to.el.dispatchEvent(tap);
        done(w.__played - before);
      }, wait);
    });
});
const open = async () => {
  await page.goto(`${base}?q=clean&map=level-02`);
  await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats);
  await page.addStyleTag({ content: '.battle-stage { width: 25% !important; height: 25% !important; }' });
};
await open();

if (part === 'battle') await page.evaluate((delay) => localStorage.setItem('bb-wireless', JSON.stringify({ on: true, delay })), late);
if (part === 'battle') await open();
if (!part || part === 'setup') {
  await page.locator('.hud-pause').click();
  await page.getByRole('button', { name: 'Wireless headphones: off' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForFunction(() => (window as any).__metronome());
  // Not a machine: a little early, a little late.
  await page.evaluate((late) => {
    const w = window as any;
    const [ctx, clicks] = w.__metronome();
    clicks.slice(2, 12).forEach((at: number, i: number) => w.__press(ctx, at + late + [0.012, -0.02, 0.004, 0.022, -0.015][i % 5]!, () => {
      const el = document.querySelector('.phones-pad');
      return el && { el, x: 0, y: 0 };
    }));
  }, late);
  await page.getByRole('button', { name: 'Turn off' }).waitFor({ timeout: 30000 });
  const said = await page.locator('.phones p').textContent();
  const measured = Number(/([\d.]+) seconds/.exec(said ?? '')?.[1]);
  console.log(`measured ${measured} s for ${late} s`);
  if (!(Math.abs(measured - late) <= 0.02)) errors.push(`measured ${measured} s instead of ${late} s`);
  await page.getByRole('button', { name: 'Turn off' }).click();
  await page.getByRole('button', { name: /^Turn on/ }).click();
  // It belongs to the device: a new visit still has it.
  await open();
  await page.locator('.hud-pause').click();
  if (!(await page.getByRole('button', { name: 'Wireless headphones: on' }).count())) errors.push('forgotten after a reload');
  await page.getByRole('button', { name: 'Resume' }).click();
}

if (part === 'setup') await end('the setup');
await page.evaluate(() => {
  const { encounters, teleport } = (window as any).__bb;
  const { at } = encounters.find((e: any) => e.label === 'Deuce');
  teleport(at[0] + 2, at[1] + 2);
});
await page.locator('.battle-card .primary').click();
await page.waitForSelector('.battle.playing');
await page.waitForFunction(() => (window as any).__metronome());
const { ahead, sounds } = await page.evaluate(async (late) => {
  const w = window as any;
  const { plan, now } = w.__bbBattle;
  const [ctx, clicks] = w.__metronome();
  // The first click is the first beat. It is queued 6 ms on, to come out together with the band.
  const start = clicks[0] - 0.006 - plan.rounds[0].start;
  const heads = [...document.querySelectorAll('.battle-drum span')].map((el) => el.getBoundingClientRect());
  const spot: Record<string, DOMRect> = { low: heads[0]!, high: heads[1]! };
  const all: Promise<number>[] = [];
  for (const round of plan.rounds)
    for (const note of round.notes)
      all.push(w.__press(ctx, start + 0.006 + round.reply + note.time + late, () => {
        const { x, y, width, height } = spot[note.pad]!;
        const [cx, cy] = [x + width / 2, y + height / 2];
        const el = document.elementFromPoint(cx, cy);
        return el && { el, x: cx, y: cy };
      }));
  // How far the lane is from what is in your ears.
  const offs: number[] = [];
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 100));
    offs.push(now() - (ctx.currentTime - start - 0.006 - late));
  }
  offs.sort((a, b) => a - b);
  return { ahead: offs[10]!, sounds: await Promise.all(all) };
}, late);
console.log(`the lane runs ${(ahead * 1000).toFixed(0)} ms ahead of what is heard; ${sounds.filter(Boolean).length} of ${sounds.length} taps made a sound`);
await page.waitForSelector('.battle.done', { timeout: 60000 });
const result = await page.locator('.battle-card h2').textContent();
const rounds = (await page.locator('.battle-rounds li').allTextContents()).join(' ');
if (off) {
  if (ahead < late / 2) errors.push('the lane was in time without the mode');
  if (!sounds.some(Boolean)) errors.push('your own drum is silent without the mode');
} else {
  if (!result?.startsWith('You beat')) errors.push(`expected a win, got "${result}" (${rounds})`);
  if (Math.abs(ahead) > 0.03) errors.push('the lane is not where the sound is');
  if (sounds.some(Boolean)) errors.push('your own drum still sounds');
}
await end(`${result} (${rounds})`);

async function end(what: string): Promise<never> {
  await browser.close();
  if (errors.length) {
    console.error(`WIRELESS CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
    process.exit(1);
  }
  console.log(`WIRELESS CHECK PASSED: ${what}`);
  process.exit(0);
}

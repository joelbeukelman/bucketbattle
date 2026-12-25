/**
 * Wireless headphones check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm wireless-check [url] [delay in ms] [setup|battle|off|rooms]
 * Plays as someone who hears everything that much late: sets the headphones up from the pause menu, then wins a battle by tapping when the
 * notes reach their ears, by the sound card's own clock and not the game's. Also: the note lane passes when a note is heard, your own drum makes
 * no sound, the setting survives a reload, and off means off. `setup` does only the first half and `battle` only the second, so they can run at the same time.
 * `rooms` goes into the four side stops where something moves by itself or answers you, and measures how far each thing you see is from the
 * moment you hear it: Heel & Toe's "Show me", Second Wind's call, Spin Cycle's drums and the band room's band.
 * `off` plays that battle without the mode, to see what it is for: the lane runs far ahead of the sound, and your own drum answers late.
 */
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:5173/';
const late = Number(process.argv[3] ?? 280) / 1000;
const part = process.argv[4];
const off = part === 'off';
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
page.setDefaultTimeout(30000);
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

const known = part === 'battle' || part === 'rooms';
if (known) await page.evaluate((delay) => localStorage.setItem('bb-wireless', JSON.stringify({ on: true, delay })), late);
if (known) await open();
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
if (!part || part === 'rooms') await rooms();
if (part === 'rooms') await end('what you see is what you hear in four rooms');
// Back out on the street.
if (!part) await open();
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

/** Seen and heard, in every room where that takes some doing. */
async function rooms() {
  // Everything a room plays goes through `thing`: note when it reaches your ears.
  const listen = (root: string, late: number) =>
    page.evaluate(`import('${root}').then(({ audio }) => {
      const thing = audio.thing.bind(audio);
      window.__heard = [];
      audio.thing = (sound, wait = 0, pitch = 0) => (audio.steady && window.__heard.push({ sound, at: performance.now() / 1000 + wait + ${late} }), thing(sound, wait, pitch));
    })`);
  const root = `/@fs${fileURLToPath(new URL('../packages/play/src/sound.ts', import.meta.url))}`;
  type Heard = { sound: string; at: number; note?: string };
  /** How far each move is from the nearest sound that goes with it. */
  const judge = (room: string, seen: Heard[], heard: Heard[], least: number, close = 0.06) => {
    const offs = seen.map((s) => heard.filter((h) => h.sound === s.sound).map((h) => h.at - s.at).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 9);
    const sorted = offs.map(Math.abs).sort((a, b) => a - b);
    const middle = sorted[sorted.length >> 1] ?? 9;
    console.log(`${room}: ${seen.length} seen, heard ${(middle * 1000).toFixed(0)} ms off, at worst ${((sorted.at(-1) ?? 9) * 1000).toFixed(0)}`);
    // Which ones, so a stray can be explained.
    seen.forEach((s, i) => Math.abs(offs[i]!) > 0.1 && console.log(`  ${s.sound || 'move'} ${i + 1} of ${seen.length}: ${(offs[i]! * 1000).toFixed(0)} ms${s.note ?? ''}`));
    if (seen.length < least) errors.push(`${room}: only ${seen.length} moves seen`);
    // One slow frame of this machine is no fault; most of them being off is.
    if (middle > close || (sorted[Math.floor(sorted.length * 0.8)] ?? 9) > close * 2) errors.push(`${room}: heard ${(middle * 1000).toFixed(0)} ms from when it is seen`);
  };
  const go = async (kind: string) => {
    await open();
    await listen(root, late);
    await page.evaluate((kind) => {
      const { places, teleport } = (window as any).__bb;
      const { at } = places.find((p: any) => p.kind === kind);
      teleport(at[0], at[1]);
    }, kind);
    await page.getByRole('button', { name: 'Go in' }).click();
    await page.locator('.shop-peg[style*="left"]').first().waitFor();
    await page.waitForFunction(() => !document.querySelector('.visit-dark.on'));
    // Hardly any picture to draw: this measures the game, not how slowly this machine paints.
    await page.evaluate(() => document.querySelectorAll('canvas').forEach((c) => {
      const box = c.parentElement!.parentElement!;
      box.style.cssText += ';width:12% !important;height:12% !important';
    }));
    await page.waitForTimeout(700);
    const frame = await page.evaluate(async () => {
      const from = performance.now();
      for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame);
      return (performance.now() - from) / 20;
    });
    console.log(`${kind}: ${frame.toFixed(0)} ms a frame`);
    // The door and the walk in are not what this is about.
    await page.evaluate(() => void ((window as any).__heard = []));
  };
  const heard = () => page.evaluate(() => (window as any).__heard as Heard[]);
  /** Watches the page: `count` says how many have been shown so far. */
  const watch = (count: string) => page.evaluate(`(() => {
    window.__seen = [];
    let was = 0;
    new MutationObserver(() => {
      const n = ${count};
      if (n > was) window.__seen.push({ sound: '', at: performance.now() / 1000 });
      was = n;
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  })()`);
  const seen = () => page.evaluate(() => (window as any).__seen as Heard[]);

  await go('shoe-repair');
  await watch(`[...document.querySelectorAll('.feet li')].findIndex((li) => li.classList.contains('next')) + 1`);
  await page.getByRole('button', { name: 'Show me' }).click();
  await page.getByRole('button', { name: 'Watch…' }).waitFor();
  await page.getByRole('button', { name: 'Show me' }).waitFor();
  // Which foot doesn't matter here, only when.
  judge('Heel & Toe', (await seen()).slice(-8), (await heard()).map(({ at }) => ({ sound: '', at })), 8);

  await go('thrift-shop');
  await watch(`document.querySelectorAll('.strokes.call em.got').length`);
  await page.getByRole('button', { name: 'Play one' }).click();
  await page.locator('.stop-bar.yours').waitFor();
  judge('Second Wind', await seen(), (await heard()).filter((h) => h.sound === 'zip').map(({ at }) => ({ sound: '', at })), 3);
  const teeth = (await heard()).filter((h) => h.sound === 'tooth').length;
  if (teeth < 20) errors.push(`Second Wind: only ${teeth} teeth of the zip heard`);

  // Made-up fingers can't be held on to.
  const hands = () => page.evaluate(() => void (Element.prototype.setPointerCapture = () => {}));

  await go('laundromat');
  await hands();
  await page.getByRole('button', { name: 'Switch it on' }).click();
  const turning = await page.evaluate(async () => {
    const w = window as any;
    const from = performance.now() / 1000;
    const seen: Heard[] = [];
    let was: Record<string, number> = {};
    let kicked = 0;
    const born: Record<string, number> = {};
    while (performance.now() / 1000 - from < 13) {
      await new Promise(requestAnimationFrame);
      const at = performance.now() / 1000;
      const now: Record<string, number> = { washer: w.__bbSpin.lead() };
      for (const [id, d] of Object.entries<any>(w.__bbSpin.drums())) now[id] = d.phase;
      for (const [sound, n] of Object.entries(now)) if (Math.floor(n) > Math.floor(was[sound] ?? n)) seen.push({ sound, at, note: `, ${(at - from).toFixed(2)} s in, kicked at ${kicked ? (kicked - from).toFixed(2) : '-'}, first seen ${(at - (born[sound] ??= at)).toFixed(2)} s before` });
      for (const sound of Object.keys(now)) born[sound] ??= at;
      was = now;
      // One kick, wherever it is: what is already on its way to your ears can't be called back, so give it a moment.
      if (!kicked && at - from > 6) {
        kicked = at;
        const el = document.querySelectorAll('.shop-peg')[1]!;
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      }
    }
    // Nothing from before it was switched on, nor what was still on its way at the end.
    return seen.filter((s) => s.at > from + 1.5 && Math.abs(s.at - kicked - 0.4) > 0.6);
  });
  judge('Spin Cycle', turning, await heard(), 8);
  const dryer = (await heard()).filter((h) => h.sound === 'dryer').map((h) => h.at);
  if (dryer.some((at, i) => i && at - dryer[i - 1]! < 0.5)) errors.push('Spin Cycle: a drum thumps twice');

  await go('band-room');
  await hands();
  const beats = await page.evaluate(async () => {
    const beats: number[] = [];
    let next = performance.now() + 300;
    for (let n = 0; n < 16; n++) {
      await new Promise((r) => setTimeout(r, next - performance.now()));
      const el = document.querySelectorAll('.shop-peg')[n % 3]!;
      const e = new PointerEvent('pointerdown', { bubbles: true });
      Object.defineProperty(e, 'timeStamp', { value: next });
      beats.push(next / 1000);
      el.dispatchEvent(e);
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      // A hand: a little early, a little late.
      next += 480 + [12, -15, 6, -8, 10][n % 5]!;
    }
    await new Promise((r) => setTimeout(r, 1500));
    return beats;
  });
  const band = (await heard()).filter((h) => h.sound === 'toot').map(({ at }) => ({ sound: '', at }));
  // It takes two beats to know how fast you go.
  judge('Band room', beats.slice(3).map((at) => ({ sound: '', at })), band, 13);
  if (band.some((b) => b.at > beats.at(-1)! + 0.8)) errors.push('Band room: the band plays on after you stop');
}

async function end(what: string): Promise<never> {
  await browser.close();
  if (errors.length) {
    console.error(`WIRELESS CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
    process.exit(1);
  }
  console.log(`WIRELESS CHECK PASSED: ${what}`);
  process.exit(0);
}

/**
 * Drum shop check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm shop-check [outDir] [url] [buy|records|corner|stops|look] [kinds]
 * buy, on a phone: finds the shop on the big map, taps it, walks there and in, tries colours, buys a pair and takes it, is refused one
 * that is too dear and the one with a story, leaves, and fails unless the save holds the pair, its colours and the tips spent.
 * records, on a phone: goes into the record shop at the start of level 2, hears a record without buying it, buys it, and fails unless it plays
 * on the radio outside, is a station on the dial, stays in the save, and leaves the sticks alone.
 * corner, on a phone: goes into the corner store, fills the bar, swaps one thing, leaves it on, and fails unless it pays once, the radio is off
 * inside and back on outside, and the beat is still there next time.
 * stops, on a phone: goes in at every other side stop's door, slips once, does what is asked, and fails unless it pays once and is saved.
 * look, in every shop on every kind of screen with the safe areas simulated: fails when a control or a pair is outside, small, covered or
 * across the fold of an open Duo. Saves pictures, twice as sharp with SCALE=2. Takes about three minutes. With WIRELESS=280 it is all played through wireless headphones that are that many ms late.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium, devices, type Page } from 'playwright';
import type { StopDef } from '../packages/schema/src/stop';
import { chopsOf } from '../packages/play/src/places/board';
import { LINES, neonShop } from '../packages/play/src/places/sets/neon-shop';

const [out = 'docs/progress/shop', url = 'http://localhost:5173/?q=clean&map=level-02', only, names] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
const TIPS = 200;

async function open(options: object, before?: () => void): Promise<Page> {
  const page = await (await browser.newContext({ ...options, deviceScaleFactor: Number(process.env.SCALE ?? 1) })).newPage();
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  if (process.env.WIRELESS) await page.addInitScript(`localStorage.setItem('bb-wireless', '{"on":true,"delay":${Number(process.env.WIRELESS) / 1000}}')`);
  await page.addInitScript('window.__name = (f) => f');
  await page.addInitScript((earned) => {
    if (!localStorage.getItem('bb-save-v2')) localStorage.setItem('bb-save-v2', JSON.stringify({ games: [{ id: 'g', who: 'pocket', world: 'world.nyc.level-02', purse: { earned } }] }));
  }, TIPS);
  if (before) await page.addInitScript(before);
  await page.goto(url);
  await page.waitForFunction('window.__bb && window.__bbStats');
  await page.locator('.curtain.open').waitFor({ state: 'attached' });
  return page;
}
const inside = async (page: Page) => {
  await page.locator('.shop-peg[style*="left"]').first().waitFor();
  await page.waitForFunction(`!document.querySelector('.visit-dark.on')`);
  await page.waitForTimeout(700);
};
const peg = (page: Page, name: string) => page.locator(`.shop-peg[aria-label^="${name},"]`);

async function buy() {
  const page = await open(phone);
  const door = `window.__bb.places.find((p) => p.kind === 'drum-shop')`;
  // A little way up the street, so the walk is short.
  await page.evaluate(`window.__bb.teleport(${door}.at[0], ${door}.at[1] - 9)`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/street.png` });
  await page.getByRole('button', { name: 'Map', exact: true }).tap();
  await page.locator('.hud-fullmap canvas').first().waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/map.png` });
  const [x, y] = (await page.evaluate(`window.__bbMap(${door}.id)`)) as [number, number];
  await page.touchscreen.tap(x, y);
  await page.locator('.hud-fullmap').waitFor({ state: 'detached' });
  await inside(page);
  if (await page.locator('.battle').count()) errors.push('Click stopped you on the way to the door');
  await page.screenshot({ path: `${out}/inside.png` });

  await peg(page, 'Little Dragon').tap();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/picked.png` });
  await page.getByRole('button', { name: 'Ink', exact: true }).tap();
  await page.getByRole('button', { name: 'Buy for 150 tips' }).tap();
  await page.getByRole('button', { name: 'In your hands' }).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/bought.png` });
  if (!(await page.locator('.shop-tips').textContent())!.includes(String(TIPS - 150))) errors.push('the tips on screen did not go down');

  await peg(page, 'Constant C-1').tap();
  if (await page.getByRole('button', { name: '70 tips short' }).isEnabled()) errors.push('a pair that is too dear can be bought');
  await peg(page, 'The Tuesday Sticks').tap();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tuesday.png` });
  if (await page.locator('.shop-actions .primary').count()) errors.push('the Tuesday Sticks can be had');

  await page.getByRole('button', { name: 'Pause' }).tap();
  await page.getByText('Drum shop').first().waitFor();
  await page.getByRole('button', { name: 'Resume' }).tap();
  await page.getByRole('button', { name: 'Leave', exact: true }).tap();
  await page.locator('.shop').waitFor({ state: 'detached' });
  await page.waitForFunction('!window.__bb.game().visiting');
  await page.locator('.hud-prompt').waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/outside.png` });
  const g = (await page.evaluate(`JSON.parse(localStorage.getItem('bb-save-v2')).games[0]`)) as { gear: { sticks: string }; purse: { earned: number; spent: number; sticks: Record<string, { color: string }> } };
  if (g.gear.sticks !== 'dragon' || g.purse.spent !== 150 || g.purse.earned !== TIPS || g.purse.sticks.dragon?.color !== 'ink' || Object.keys(g.purse.sticks).length !== 1) errors.push(`saved ${JSON.stringify([g.gear, g.purse])}`);
  // In again by the button, and it is still yours.
  await page.getByRole('button', { name: 'Go in' }).tap();
  await inside(page);
  await page.locator('.shop-peg[aria-label="Little Dragon, yours"]').waitFor();
  await page.close();
}

async function records() {
  const page = await open(phone, () => {
    const Real = window.Audio;
    window.Audio = function () {
      return ((window as any).__radio = new Real());
    } as any;
  });
  const expectPlaying = async (want: string | null, when: string) => {
    const now = `(() => { const a = window.__radio; return a && !a.paused ? decodeURIComponent(a.src).split('/').pop().replace(/(-[ab])\\b.*/, '$1') : null; })()`;
    let got: unknown;
    for (let i = 0; i < 40 && (got = await page.evaluate(now)) !== want; i++) await page.waitForTimeout(100);
    if (got !== want) errors.push(`${when}: expected ${want ?? 'silence'}, got ${got ?? 'silence'}`);
  };
  const door = `window.__bb.places.find((p) => p.kind === 'record-shop')`;
  await page.evaluate(`window.__bb.teleport(${door}.at[0], ${door}.at[1])`);
  await page.getByRole('button', { name: 'Go in' }).waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/records-street.png` });
  await page.getByRole('button', { name: 'Go in' }).tap();
  await inside(page);
  await expectPlaying('bucket-line-a', 'inside, before picking');
  await page.screenshot({ path: `${out}/records-inside.png` });
  await peg(page, 'Subway Echo').tap();
  await expectPlaying('subway-echo-a', 'trying a record');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/records-picked.png` });
  // Leaving without paying: your own station again.
  await page.getByRole('button', { name: 'Leave', exact: true }).tap();
  await page.locator('.shop').waitFor({ state: 'detached' });
  await expectPlaying('bucket-line-a', 'outside without the record');
  await page.waitForFunction('!window.__bb.game().visiting');
  await page.getByRole('button', { name: 'Go in' }).tap();
  await inside(page);
  await peg(page, 'Subway Echo').tap();
  await page.getByRole('button', { name: 'Buy for 20 tips' }).tap();
  await page.getByRole('button', { name: 'On your radio' }).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/records-bought.png` });
  await peg(page, 'Golden Hour').tap();
  await expectPlaying('golden-hour-a', 'trying another');
  await page.getByRole('button', { name: 'Leave', exact: true }).tap();
  await page.locator('.shop').waitFor({ state: 'detached' });
  await page.waitForFunction('!window.__bb.game().visiting');
  await expectPlaying('subway-echo-a', 'outside with the record');
  await page.locator('.radio-pill').tap();
  await page.locator('.radio-set').waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/records-radio.png` });
  const heard: (string | null)[] = [];
  for (let i = 0; i < 5; i++) {
    heard.push(await page.locator('.radio-face strong').textContent());
    await page.getByRole('button', { name: 'Next station' }).tap();
  }
  if (heard.join() !== 'Subway Echo,Open Hydrant,Streetlights On,Bucket Line,Stoop Stroll') errors.push(`stations on the dial: ${heard.join(', ')}`);
  const g = (await page.evaluate(`JSON.parse(localStorage.getItem('bb-save-v2')).games[0]`)) as { purse: { spent: number; records: string[]; sticks: object } };
  if (g.purse.spent !== 20 || g.purse.records.join() !== 'subway-echo' || Object.keys(g.purse.sticks).length) errors.push(`saved ${JSON.stringify(g.purse)}`);
  await page.close();
}

async function corner() {
  const page = await open(phone, () => {
    const Real = window.Audio;
    window.Audio = function () {
      return ((window as any).__radio = new Real());
    } as any;
  });
  const door = `window.__bb.places.find((p) => p.kind === 'corner-store')`;
  const radio = async (on: boolean, when: string) => {
    const ok = `!!window.__radio && window.__radio.paused === ${!on}`;
    for (let i = 0; i < 40 && !(await page.evaluate(ok)); i++) await page.waitForTimeout(100);
    if (!(await page.evaluate(ok))) errors.push(`${when}: the radio should be ${on ? 'on' : 'off'}`);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('bb-save-v2')).games[0].purse`) as Promise<{ earned: number; spent: number; stops: Record<string, string[]> }>;
  const goIn = async () => {
    await page.getByRole('button', { name: 'Go in' }).tap();
    await inside(page);
  };
  await page.evaluate(`window.__bb.teleport(${door}.at[0], ${door}.at[1])`);
  await page.getByRole('button', { name: 'Go in' }).waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/corner-street.png` });
  await goIn();
  await radio(false, 'inside');
  await page.screenshot({ path: `${out}/corner-inside.png` });
  if (await page.locator('.shop-actions .primary').count()) errors.push('an empty bar can be left on');
  for (const name of ['Fridge door', 'Can of beans', 'Counter bell']) await peg(page, name).tap();
  await page.getByRole('button', { name: 'Gap 3, Counter bell' }).tap();
  await peg(page, 'Cash register').tap();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/corner-full.png` });
  await page.getByRole('button', { name: 'Leave it on' }).tap();
  await page.getByRole('button', { name: 'Playing' }).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/corner-left.png` });
  if ((await page.locator('.shop-tips').textContent()) !== String(TIPS + 10)) errors.push('leaving the beat on did not pay 10 tips');
  await page.getByRole('button', { name: 'Leave', exact: true }).tap();
  await page.locator('.shop').waitFor({ state: 'detached' });
  await page.waitForFunction('!window.__bb.game().visiting');
  await radio(true, 'back outside');
  // Another beat another day pays nothing.
  await goIn();
  await page.getByRole('button', { name: 'Gap 1, Fridge door' }).tap();
  await peg(page, 'Paper bag').tap();
  await page.getByRole('button', { name: 'Leave this one on' }).tap();
  await page.getByRole('button', { name: 'Playing' }).waitFor();
  await page.waitForTimeout(300);
  const p = await saved();
  if (p.earned !== TIPS + 10 || p.spent || p.stops['corner-store']?.join() !== 'bag,can,register') errors.push(`saved ${JSON.stringify(p)}`);
  await page.close();
}

type Insets = [top: number, right: number, bottom: number, left: number];
const SCREENS: Record<string, [w: number, h: number, insets: Insets]> = {
  iphone: [402, 874, [62, 0, 34, 0]],
  'iphone-side': [874, 402, [0, 62, 21, 62]],
  se: [375, 667, [20, 0, 0, 0]],
  'duo-closed': [466, 678, [0, 0, 21, 0]],
  'duo-closed-side': [678, 466, [0, 0, 21, 0]],
  'duo-open': [669, 951, [0, 0, 21, 0]],
  'duo-open-side': [951, 669, [0, 0, 21, 0]],
  ipad: [834, 1210, [24, 0, 20, 0]],
  'ipad-side': [1210, 834, [24, 0, 20, 0]],
  desktop: [1440, 900, [0, 0, 0, 0]],
};
async function look(kind: string, pick: string, prefix: string, least: number) {
  const page = await open({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
  await page.evaluate(`window.__bb.game().visit(window.__bb.places.find((p) => p.kind === '${kind}').id)`);
  await inside(page);
  await peg(page, pick).tap();
  const cdp = await page.context().newCDPSession(page);
  for (const [device, [width, height, [top, right, bottom, left]]] of Object.entries(SCREENS)) {
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as any, { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } } as any);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/${prefix}-${device}.png` });
    const found = await page.evaluate(
      ({ top, right, bottom, left, folds, least }) => {
        const [w, h] = [innerWidth, innerHeight];
        const all = [...document.querySelectorAll('.shop :is(button:not([hidden]), .shop-tips, .shop-card)')].map((el) => ({ el, name: el.getAttribute('aria-label') ?? el.textContent!, r: el.getBoundingClientRect() }));
        const wrong = all.length < least ? [`only ${all.length} things on screen`] : [];
        all.forEach(({ el, name, r }, i) => {
          if (el.tagName === 'BUTTON' && Math.min(r.width, r.height) < 43.9) wrong.push(`${name} is ${r.width.toFixed(0)} by ${r.height.toFixed(0)}`);
          if (r.left < left - 0.5 || r.top < top - 0.5 || r.right > w - right + 0.5 || r.bottom > h - bottom + 0.5) wrong.push(`${name} is outside the safe area (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
          if (folds && (w > h ? r.left < w / 2 && r.right > w / 2 : r.top < h / 2 && r.bottom > h / 2)) wrong.push(`${name} lies across the fold`);
          for (const o of all.slice(0, i)) if (!o.el.contains(el) && !el.contains(o.el) && r.left < o.r.right - 1.5 && o.r.left < r.right - 1.5 && r.top < o.r.bottom - 1.5 && o.r.top < r.bottom - 1.5) wrong.push(`${name} is on top of ${o.name}`);
        });
        return wrong;
      },
      { top, right, bottom, left, folds: device.startsWith('duo-open'), least },
    );
    errors.push(...found.map((f) => `${kind}, ${device}: ${f}`));
  }
  console.log(kind, JSON.stringify(await page.evaluate('window.__bbStats')));
  await page.close();
}

/** The side stops on this map, or only the ones named: `shop-check out url look laundromat,barbershop`. */
const stops: StopDef[] = JSON.parse(readFileSync('assets/data/stops.json', 'utf8'));
const stopOf = (kind: string) => stops.find((s) => s.id === kind)!;
const level = JSON.parse(readFileSync(`assets/data/worlds/${new URL(url).searchParams.get('map')}.json`, 'utf8'));
const kinds: string[] = (names?.split(',') ?? level.places.map((p: { kind: string }) => p.kind)).filter((kind: string) => stopOf(kind));

/** Taps things in time, whatever speed this machine draws at: each tap carries the moment it was meant for. */
const drum = (page: Page, taps: [name: string, at: number][], on?: '.shop-wall') =>
  page.evaluate(([taps, up]) => {
    const now = performance.now();
    for (const [name, at] of taps) {
      const e = new PointerEvent('pointerdown', { bubbles: true });
      Object.defineProperty(e, 'timeStamp', { value: now + at * 1000 });
      const el = document.querySelector(`.shop-peg[aria-label^="${name},"]`)!;
      el.dispatchEvent(e);
      // In a room you drag in, a tap is a finger down and up again.
      if (up) el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    }
  }, [taps, on] as const);

/** On the page, and when. */
type Point = [x: number, y: number, at: number];
/** A finger along these points, each at its own moment. `lift` it at the end, or go `on` with one that is still down. */
const swipe = (page: Page, points: Point[], lift = true, on = false) =>
  page.evaluate(({ points, lift, on }) => {
    const [wall, now] = [document.querySelector('.shop-wall')!, performance.now()];
    points.forEach(([clientX, clientY, at], i) => {
      const e = new PointerEvent(i || on ? 'pointermove' : 'pointerdown', { bubbles: true, clientX, clientY });
      Object.defineProperty(e, 'timeStamp', { value: now + at * 1000 });
      (i || on ? wall : (document.elementFromPoint(clientX, clientY)?.closest('.shop-peg') ?? wall)).dispatchEvent(e);
    });
    if (lift) wall.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  }, { points, lift, on });
const middles = async (page: Page, names: string[]) => Promise.all(names.map(async (n): Promise<[number, number]> => {
  const b = (await peg(page, n).boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2];
}));

/** Goes in at a side stop's door, does what is asked, and is paid once. */
async function visit(kind: string) {
  const stop = stopOf(kind);
  const name = (id: string) => stop.things.find((t) => t.id === id)!.name;
  const step = 30 / stop.bpm;
  const page = await open(phone);
  const door = `window.__bb.places.find((p) => p.kind === '${kind}')`;
  await page.evaluate(`window.__bb.teleport(${door}.at[0], ${door}.at[1])`);
  await page.getByRole('button', { name: 'Go in' }).waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${kind}-street.png` });
  await page.getByRole('button', { name: 'Go in' }).tap();
  await inside(page);
  await page.screenshot({ path: `${out}/${kind}-inside.png` });
  const says = async (line: string, when: string) => {
    const card = page.locator('.shop-card > p').first();
    for (let i = 0; i < 60 && (await card.textContent()) !== line; i++) await page.waitForTimeout(100);
    if ((await card.textContent()) !== line) errors.push(`${kind}, ${when}: says ${await card.textContent()}`);
  };
  await says(stop.says.hello, 'coming in');
  if (stop.play === 'film' || stop.play === 'chop') {
    const names = ['Roll the film', 'Next reel', 'Roll it again', 'Start chopping', 'Next one', 'Again'];
    const start = page.getByRole('button', { name: new RegExp(`^(${names.join('|')})$`) });
    const parts = stop.play === 'film' ? stop.reels.map((r) => r.cues.map(([at, id]) => ({ at, name: name(id) }))) : stop.courses.map((c) => chopsOf(c, stop.across).map((x) => ({ at: x.at, name: stop.things[x.who]!.name })));
    // Badly the first time, then every part of it, each tap a bit off.
    for (const [n, cues] of [parts[0]!, ...parts].entries()) {
      await start.tap();
      await page.waitForTimeout(200);
      const from = await page.evaluate(() => (window as unknown as { __bbRun: { when: (s: number) => number } }).__bbRun.when(performance.now() / 1000));
      const taps = drum(page, cues.filter((_, i) => n || i % 2).map((c, i) => [c.name, c.at * step - from + (i % 3) * 0.05 - 0.05]));
      // In the middle of things: just before the third.
      if (n === 1) {
        await page.waitForTimeout(Math.max(0, (cues[2]!.at * step - from) * 1000 - 500));
        await page.screenshot({ path: `${out}/${kind}-going.png` });
      }
      await taps;
      await start.or(page.getByRole('button', { name: 'Once more' })).waitFor({ timeout: 60_000 });
      if (!n) await says(stop.says.oops!, 'after missing half');
    }
  } else if (stop.play === 'trim') {
    await page.getByRole('button', { name: stop.cuts[1]!.name }).tap();
    await page.getByRole('button', { name: 'Sit them up' }).tap();
    await page.waitForTimeout(1300);
    // A lurch first.
    await drum(page, [[name('comb'), 0], [name('comb'), 0.4], [name('comb'), 1.3]], '.shop-wall');
    await says(stop.says.oops!, 'after a lurch');
    // Then by hand: down across the head, back up, and on. The head is under the middle tool.
    const [mid] = await middles(page, [name('scissors')]);
    const box = (await page.locator('.shop-wall').boundingBox())!;
    const [top, low] = [mid![1] + (box.y + box.height - mid![1]) * 0.28, mid![1] + (box.y + box.height - mid![1]) * 0.72];
    const strokes = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => [0, 1, 2, 3, 4, 5, 6, 7].map((k): Point => [mid![0] - 40 + i * 16, k < 5 ? a + ((b - a) * k) / 4 : b + ((a - b) * (k - 4)) / 4, i * 0.5 + k * 0.05])).flat();
    await page.waitForTimeout(2400);
    await swipe(page, strokes(4, top, low));
    await page.waitForTimeout(500);
    await swipe(page, strokes(3, low, top));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${kind}-going.png` });
    await page.waitForTimeout(2600);
    for (let i = 0; i < 3; i++) await page.keyboard.press('2', { delay: 60 }), await page.waitForTimeout(500);
    await page.waitForTimeout(2300);
    await drum(page, [[name('spray'), 0], [name('spray'), 0.5], [name('spray'), 1]], '.shop-wall');
  } else if (stop.play === 'lock') {
    await page.getByRole('button', { name: 'Switch it on' }).tap();
    await page.waitForTimeout(1500);
    const [a] = await middles(page, [name('dryer')]);
    await page.screenshot({ path: `${out}/${kind}-going.png` });
    // Push it to where it should be, once; the rest is kicks on the thump.
    await swipe(page, [[a![0], a![1], 0], [a![0] + 12, a![1], 0.05], [a![0] + 30, a![1], 0.1]]);
    await page.evaluate(() => {
      type Spin = { lead: () => number; drums: () => Record<string, { rate: number; phase: number; per: number }> };
      const dev = window as unknown as { __bbSpin?: Spin };
      const pegs = [...document.querySelectorAll('.shop-peg')];
      let turn = Math.floor(dev.__bbSpin!.lead());
      const timer = setInterval(() => {
        if (!dev.__bbSpin) return clearInterval(timer);
        const now = Math.floor(dev.__bbSpin.lead());
        if (now === turn) return;
        turn = now;
        Object.values(dev.__bbSpin.drums()).forEach((d, i) => {
          if (Math.abs(d.rate - 1) < 0.004) return;
          pegs[i + 1]!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          pegs[i + 1]!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        });
      }, 8);
    });
    await page.getByRole('button', { name: 'Once more' }).waitFor({ timeout: 60_000 });
  } else if (stop.play === 'quiet') {
    for (const t of stop.things.slice(0, stop.things.length - stop.leave)) await peg(page, t.name).tap();
    await says(stop.says.full, 'with enough taken out');
    await page.screenshot({ path: `${out}/${kind}-going.png` });
    await page.getByRole('button', { name: 'Leave it on' }).tap();
  } else if (stop.play === 'march') {
    // Badly first: not on the board. Then well enough, and then nobody is stopped.
    for (const good of [false, true]) {
      await page.getByRole('button', { name: good ? 'Play again' : 'Play' }).tap();
      await page.evaluate(
        ({ names, goal, good }) => {
          const w = window as any;
          const tick = () => {
            const s = w.__bbMarch;
            if (!s || s.on !== 'play') return;
            requestAnimationFrame(tick);
            const [t, now] = [s.now(), performance.now()];
            s.course.visitors.forEach((v: { at: number; lane: number }, i: number) => {
              if (s.march.met[i] || v.at > t + 0.02 || v.at < t - 0.12 || !good || s.march.score >= goal + 60) return;
              const e = new PointerEvent('pointerdown', { bubbles: true });
              // The moment it landed, whatever this machine draws at.
              Object.defineProperty(e, 'timeStamp', { value: now + (v.at - t) * 1000 });
              document.querySelector(`.shop-peg[aria-label^="${names[v.lane]},"]`)!.dispatchEvent(e);
            });
          };
          tick();
        },
        { names: stop.things.map((t) => t.name), goal: stop.goal, good },
      );
      await says(stop.says.going, 'playing');
      if (good) {
        await page.waitForFunction('window.__bbMarch.march.score > 90');
        await page.screenshot({ path: `${out}/${kind}-going.png` });
      }
      await page.waitForFunction(`window.__bbMarch.on === 'over'`);
      await says(good ? stop.says.full : stop.says.oops!, 'game over');
    }
  } else if (stop.play === 'steps') {
    /** Once and once more round, `pace` steps a tap. */
    const dance = (feet: string, pace: number) => drum(page, [...(feet + feet)].map((f, n) => [name(stop.things[f === 'L' ? 0 : 1]!.id), n * step * pace]));
    await drum(page, [[name('right'), 0], [name('right'), step]]);
    await says(stop.says.oops!, 'after the wrong foot');
    for (const [r, { feet }] of stop.rounds.entries()) {
      if (r === 1) {
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${out}/${kind}-going.png` });
      }
      await dance(feet, 1.04);
      await page.waitForTimeout(200);
    }
    await says(stop.says.after, 'with the last step learned');
    // The faster one on a keyboard, a hand to each shoe.
    await page.evaluate(
      ({ feet, step }) => {
        const now = performance.now();
        [...feet].forEach((f, n) => {
          const e = new KeyboardEvent('keydown', { key: f === 'L' ? 'f' : 'j', bubbles: true });
          Object.defineProperty(e, 'timeStamp', { value: now + n * step * 1000 });
          window.dispatchEvent(e);
        });
      },
      { feet: stop.rounds.at(-1)!.feet.repeat(2), step: 30 / (stop.bpm + stop.faster) },
    );
  } else if (stop.play === 'layer') {
    for (const [i, t] of stop.things.entries()) for (let n = 0; n < 3 + i; n++) {
      await peg(page, t.name).tap();
      await page.waitForTimeout(170 + ((n * 230 + i * 90) % 400));
    }
    await says(stop.says.full, 'with every ink on');
    await page.getByRole('button', { name: 'Undo' }).tap();
    await page.screenshot({ path: `${out}/${kind}-going.png` });
    await page.getByRole('button', { name: 'Print it' }).tap();
  } else if (stop.play === 'conduct') {
    const at = await middles(page, stop.things.map((t) => t.name));
    await drum(page, [[name('drum'), 0], [name('triangle'), 0.4]], '.shop-wall');
    await says(stop.says.oops!, 'after the wrong beat');
    let [beat, pace] = [0, 0.5];
    /** One long line through the beats, round and round. */
    const wave = async (n: number, by: number) => {
      const points: Point[] = [];
      let t = 0;
      for (let i = 0; i < n; i++, beat++) {
        const [a, b] = [at[(beat + 2) % 3]!, at[beat % 3]!];
        for (let k = 1; k <= 8; k++) points.push([a[0] + ((b[0] - a[0]) * k) / 8, a[1] + ((b[1] - a[1]) * k) / 8, (t += pace / 8)]);
        pace *= by;
      }
      await swipe(page, points);
    };
    await wave(10, 1);
    await says(stop.says.going, 'after three even bars');
    await page.screenshot({ path: `${out}/${kind}-going.png` });
    await wave(16, 0.955);
    await says(stop.says.full, 'after pushing them on');
    await wave(18, 1.05);
  } else if (stop.play === 'trace') {
    for (const [n, t] of stop.things.slice(0, stop.least).entries()) {
      await peg(page, t.name).tap();
      await page.waitForFunction(`document.querySelectorAll('.shop-peg:not([hidden])').length === 1`);
      await page.waitForTimeout(1500);
      const { points } = LINES[t.id]!;
      const box = (await peg(page, t.name).boundingBox())!;
      // From the sign's own metres to the page: its button is one cell.
      const [plan, size] = [neonShop.plan!(390, 480), 1.08];
      const at = points.map(([x, y]): [number, number] => [box.x + box.width * (0.5 + (x * size) / plan.cell[0]), box.y + box.height * (0.5 - ((y - 0.27) * size) / plan.cell[1])]);
      if (n === 1) for (let i = 1; i < at.length; i++) await page.touchscreen.tap(...at[i]!);
      else if (n === 2) for (let i = 0; i < LINES[t.id]!.bends.length; i++) await page.keyboard.press('3');
      else {
        const line = at.slice(1).flatMap(([x, y], i) => Array.from({ length: 10 }, (_, k): Point => [at[i]![0] + ((x - at[i]![0]) * (k + 1)) / 10, at[i]![1] + ((y - at[i]![1]) * (k + 1)) / 10, (i + (k + 1) / 10) * 0.15]));
        const half = Math.floor(line.length * 0.6);
        await swipe(page, line.slice(0, half));
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${out}/${kind}-going.png` });
        await swipe(page, line.slice(half - 1));
      }
      await page.waitForFunction(`document.querySelectorAll('.shop-peg:not([hidden])').length === ${stop.things.length}`);
    }
    await says(stop.says.full, 'with three lit');
    await page.getByRole('button', { name: 'Leave them on' }).tap();
  } else if (stop.play === 'scratch') {
    await page.getByRole('button', { name: 'Play one' }).tap();
    const yours = page.locator('.stop-bar.yours');
    for (const [r, call] of stop.calls.entries()) {
      await yours.waitFor();
      if (!r) {
        await drum(page, [[name('zip'), 0], [name('zip'), step * 3.5], [name('zip'), step * 4]], '.shop-wall');
        await says(stop.says.oops!, 'after a slip');
        await yours.waitFor({ state: 'detached' }).catch(() => {});
        await yours.waitFor();
      }
      await page.waitForTimeout(600);
      if (r === 1) await page.screenshot({ path: `${out}/${kind}-going.png` });
      const box = (await peg(page, name('zip')).boundingBox())!;
      const [x, high, low] = [box.x + box.width / 2, box.y + box.height * 0.35, box.y + box.height * 0.68];
      // By taps the last time, by hand before that: down, up, down, a hand that rests at each end.
      if (r === stop.calls.length - 1) await drum(page, call.map((n) => [name('zip'), n * step * 1.05]), '.shop-wall');
      else await swipe(page, [[x, high, 0], ...call.flatMap((n, i) => Array.from({ length: 6 }, (_, k): Point => [x, i % 2 ? low + ((high - low) * k) / 5 : high + ((low - high) * k) / 5, 0.05 + n * step + k * 0.02]))]);
      await yours.waitFor({ state: 'detached' });
    }
  } else if (stop.play === 'drip') {
    let order = stop.things.map((t) => t.id);
    for (const [r, want] of stop.wants.entries())
      for (const [i, id] of want.entries()) {
        const from = order.indexOf(id);
        if (from === i) continue;
        const [a, b] = await middles(page, [name(order[from]!), name(order[i]!)]);
        // Dragged the first time, tapped the second.
        if (r) for (const p of [a!, b!]) await page.touchscreen.tap(...p);
        else {
          await swipe(page, Array.from({ length: 7 }, (_, k): Point => [a![0] + ((b![0] - a![0]) * k) / 7, a![1] + ((b![1] - a![1]) * k) / 7, k * 0.03]), false);
          await page.waitForTimeout(300);
          await page.screenshot({ path: `${out}/${kind}-going.png` });
          await swipe(page, [[...b!, 0]], true, true);
        }
        order = order.map((o, n) => (n === i ? id : n === from ? order[i]! : o));
        await page.waitForTimeout(150);
      }
    await says(stop.says.full, 'with both of hers found');
    await page.keyboard.press('1');
    await page.keyboard.press('4');
    await page.getByRole('button', { name: 'Leave it on' }).tap();
  } else {
    // Any three things will do, or four.
    for (const t of stop.things.slice(0, stop.gaps.length)) await peg(page, t.name).tap();
    await says(stop.says.full, 'with every gap filled');
    await page.screenshot({ path: `${out}/${kind}-going.png` });
    await page.getByRole('button', { name: 'Leave it on' }).tap();
  }
  if (stop.play !== 'march') await says(stop.says.after, 'at the end');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${kind}-done.png` });
  const purse = (await page.evaluate(`JSON.parse(localStorage.getItem('bb-save-v2')).games[0].purse`)) as { earned: number; stops: Record<string, string[]> };
  if (purse.earned !== TIPS + stop.tips || !purse.stops[kind]) errors.push(`${kind}: saved ${JSON.stringify(purse)}`);
  if (stop.play === 'march' && !(Number(purse.stops[kind]?.[0]) >= stop.goal)) errors.push(`${kind}: saved ${purse.stops[kind]} on the board`);
  if (stop.play === 'steps' && purse.stops[kind]?.[1] !== String(stop.bpm + stop.faster)) errors.push(`${kind}: saved ${purse.stops[kind]} as the fastest`);
  await page.getByRole('button', { name: 'Leave', exact: true }).tap();
  await page.waitForFunction('!window.__bb.game().visiting');
  await page.close();
}

const wants = (part: string) => !only || only === part;
// Two at a time: each draws the whole city in software.
await Promise.all([
  (async () => {
    if (wants('buy')) await buy();
    if (wants('look') && !names) await look('drum-shop', 'Constant C-1', 'screen', 25);
    if (wants('corner') && kinds.includes('corner-store')) await corner();
    if (wants('stops')) for (const kind of kinds) if (kind !== 'corner-store') await visit(kind);
  })(),
  (async () => {
    if (wants('records')) await records();
    if (wants('look') && !names) await look('record-shop', 'Golden Hour', 'records', 10);
    if (wants('look')) for (const kind of kinds) await look(kind, stopOf(kind).things.at(-1)!.name, kind, 6);
  })(),
]);
await browser.close();
if (errors.length) {
  console.error(`SHOP CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`SHOP CHECK PASSED, pictures in ${out}`);

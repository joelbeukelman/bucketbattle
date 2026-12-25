/**
 * Drum shop check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm shop-check [outDir] [url] [buy|records|corner|look]
 * buy, on a phone: finds the shop on the big map, taps it, walks there and in, tries colours, buys a pair and takes it, is refused one
 * that is too dear and the one with a story, leaves, and fails unless the save holds the pair, its colours and the tips spent.
 * records, on a phone: goes into the record shop at the start of level 2, hears a record without buying it, buys it, and fails unless it plays
 * on the radio outside, is a station on the dial, stays in the save, and leaves the sticks alone.
 * corner, on a phone: goes into the corner store, fills the bar, swaps one thing, leaves it on, and fails unless it pays once, the radio is off
 * inside and back on outside, and the beat is still there next time.
 * look, in every shop on every kind of screen with the safe areas simulated: fails when a control or a pair is outside, small, covered or
 * across the fold of an open Duo. Saves pictures. Takes about three minutes.
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices, type Page } from 'playwright';

const [out = 'docs/progress/shop', url = 'http://localhost:5173/?q=clean&map=level-02', only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
const TIPS = 200;

async function open(options: object, before?: () => void): Promise<Page> {
  const page = await (await browser.newContext({ ...options, deviceScaleFactor: 1 })).newPage();
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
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
  await page.locator('.hud-fullmap canvas').waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/map.png` });
  const [x, y] = (await page.evaluate(`window.__bbMap([${door}.at[0] - 7, ${door}.at[1]])`)) as [number, number];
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
        const all = [...document.querySelectorAll('.shop :is(button, .shop-tips, .shop-card)')].map((el) => ({ el, name: el.getAttribute('aria-label') ?? el.textContent!, r: el.getBoundingClientRect() }));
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

const wants = (part: string) => !only || only === part;
// Two at a time: each draws the whole city in software.
await Promise.all([
  (async () => {
    if (wants('buy')) await buy();
    if (wants('look')) await look('drum-shop', 'Constant C-1', 'screen', 25);
    if (wants('corner')) await corner();
  })(),
  (async () => {
    if (wants('records')) await records();
    if (wants('look')) await look('record-shop', 'Golden Hour', 'records', 10);
    if (wants('look')) await look('corner-store', 'Can of beans', 'corner', 12);
  })(),
]);
await browser.close();
if (errors.length) {
  console.error(`SHOP CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`SHOP CHECK PASSED, pictures in ${out}`);

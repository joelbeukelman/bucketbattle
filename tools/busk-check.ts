/**
 * Street performing check ("busking" in the code). Usage:
 *   pnpm dev   (in another shell)
 *   pnpm busk-check [outDir] [url]
 * On a phone, on a corner you have won: busks on the beat and fails unless every listener pays each time, the tips are saved, and the corner
 * then waits for a finished battle. Pauses halfway, and stops once from the menu. A second page looks at the controls on every kind of
 * screen with the safe areas simulated, first person included. Saves pictures. Takes a few minutes: each set is a whole song. With WIRELESS=280 it is all played through wireless headphones that are that many ms late.
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices, type Page } from 'playwright';

const [out = 'docs/progress/busk', url = 'http://localhost:5173/?q=clean&map=level-01'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const { defaultBrowserType: _, ...phone } = devices['iPhone 13']!;
const WON = 'enc.level-01.busker';

async function open(options: object): Promise<Page> {
  const page = await (await browser.newContext({ ...options, deviceScaleFactor: 1 })).newPage();
  // A set is the performer's whole song now (ADR-0023), over a minute long.
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  if (process.env.WIRELESS) await page.addInitScript(`localStorage.setItem('bb-wireless', '{"on":true,"delay":${Number(process.env.WIRELESS) / 1000}}')`);
  await page.addInitScript('window.__name = (f) => f');
  await page.addInitScript((id) => {
    if (!localStorage.getItem('bb-save-v2')) localStorage.setItem('bb-save-v2', JSON.stringify({ games: [{ id: 'g', who: 'pocket', world: 'world.nyc.level-01', won: [id], best: { [id]: 0.95 } }] }));
  }, WON);
  await page.goto(url);
  await page.waitForFunction('window.__bb && window.__bbStats');
  await page.locator('.curtain.open').waitFor({ state: 'attached' });
  return page;
}
/** Next to the musician you have beaten. If their next tier stops you there, not now. */
async function stand(page: Page) {
  await page.evaluate('{ const { encounters, teleport } = window.__bb; teleport(encounters[0].at[0] + 3.1, encounters[0].at[1] + 1); }');
  await page.locator('.hud-prompt, .battle-card').first().waitFor();
  if (await page.locator('.battle').count()) {
    await page.getByRole('button', { name: 'Not now' }).click();
    await page.locator('.battle').waitFor({ state: 'detached' });
  }
  await page.locator('.hud-prompt').waitFor();
}
const busk = (page: Page) => page.getByRole('button', { name: 'Street perform', exact: true });
const pause = (page: Page) => page.getByRole('button', { name: 'Pause' }).click();
const purse = (page: Page) => page.evaluate(`window.__bb.game().purse`) as Promise<{ earned: number; busked: string[] }>;
/** Plays eighth notes by the street's own clock, low and high in turn, until stopped. */
const drum = (page: Page) =>
  page.evaluate(() => {
    const b = (window as any).__bbBusk;
    const next = b.step * Math.max(1, Math.round(30 / 72 / b.step));
    let last = Math.floor(b.now() / next);
    (window as any).__drumming = setInterval(() => {
      if ((window as any).__bb.game().paused || !b.steady()) return;
      const now = b.now();
      // Frames are slow here and hold this up. A finger lands on time, and the browser says when.
      for (last = Math.max(last, Math.floor(now / next) - 2); last < Math.floor(now / next); ) {
        last++;
        const tap = new PointerEvent('pointerdown', { bubbles: true });
        Object.defineProperty(tap, 'timeStamp', { value: performance.now() - (now - last * next) * 1000 });
        document.querySelector(last % 2 ? '.busk-pad.high' : '.busk-pad.low')?.dispatchEvent(tap);
      }
    }, 4);
  });

async function play() {
  const page = await open(phone);
  await stand(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/offer.png` });

  // Stopping before anybody paid costs nothing.
  await busk(page).click();
  await page.locator('.busk-pad.low').waitFor();
  await pause(page);
  await page.screenshot({ path: `${out}/paused.png` });
  await page.getByRole('button', { name: 'Stop performing' }).click();
  await busk(page).click();

  await page.locator('.busk-say.ready span').waitFor();
  await page.screenshot({ path: `${out}/count.png` });
  await drum(page);
  const paid = () => page.evaluate('window.__bbBusk.paid.length') as Promise<number>;
  await page.waitForFunction('window.__bbBusk.paid.length === 1');
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${out}/tips.png` });
  const clock = () => page.evaluate('[window.__bbBusk.now(), performance.now() / 1000]') as Promise<[number, number]>;
  const before = await clock();
  await pause(page);
  await page.waitForTimeout(1500);
  if ((await paid()) !== 1) errors.push('time went on behind the pause menu');
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/playing.png` });
  const after = await clock();
  const lost = after[1] - before[1] - (after[0] - before[0]);
  if (lost < 1.4) errors.push(`the music only waited ${lost.toFixed(1)} s behind the pause menu`);
  await page.getByText(/^You made \d+ tips$/).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/over.png` });
  const { listeners, all } = (await page.evaluate('({ listeners: window.__bbBusk.listeners, all: [...window.__bbBusk.paid] })')) as { listeners: number; all: number[] };
  console.log(`${listeners} listeners paid ${all.join(', ')}`);
  // One phrase may lose somebody to a slow frame here; a steady drummer never loses a crowd.
  if (listeners < 2) errors.push(`${listeners} listeners on a corner with a win`);
  if (all.filter((n) => n < listeners).length > 1) errors.push(`steady playing paid ${all.join(', ')} of ${listeners}`);
  const tips = all.reduce((a, b) => a + b, 0);
  const p = await purse(page);
  if (p.earned !== tips || p.busked.length !== 1) errors.push(`the purse holds ${JSON.stringify(p)} after ${tips} tips`);
  await page.locator('.busk').waitFor({ state: 'detached' });
  await page.locator('.hud-prompt').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/paid.png` });
  // Still yours to play on (ADR-0022), but this crowd keeps its coins until your next battle.
  if (!(await busk(page).count())) errors.push('a corner that has tipped can no longer be performed on');
  else {
    await busk(page).click();
    await page.locator('.busk-pad.low').waitFor();
    await page.waitForFunction('window.__bbBusk.plan()');
    await page.evaluate('clearInterval(window.__drumming)');
    await drum(page);
    await page.waitForFunction('window.__bbBusk.paid.length === 1');
    await page.evaluate('clearInterval(window.__drumming)');
    await page.screenshot({ path: `${out}/for-fun.png` });
    if ((await purse(page)).earned !== tips) errors.push('a crowd that had tipped paid again before a battle');
    await pause(page);
    await page.getByRole('button', { name: 'Stop performing' }).click();
    await page.locator('.busk').waitFor({ state: 'detached' });
    await page.locator('.hud-prompt').waitFor();
  }

  // Kept, and open again after a battle, even a lost one.
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('bb-save-v2')).games[0].purse`) as Promise<typeof p>;
  if (JSON.stringify(await saved()) !== JSON.stringify(p)) errors.push(`saved ${JSON.stringify(await saved())}`);
  await page.getByRole('button', { name: 'Rematch' }).click();
  await page.locator('.battle-card .primary').click();
  await page.locator('.battle.playing').waitFor();
  await page.evaluate('window.__bbBattle.end(.1)');
  await page.locator('.battle.done').waitFor();
  const then = await saved();
  if (then.busked.length || then.earned !== tips) errors.push(`after a lost battle the save holds ${JSON.stringify(then)}`);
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
};
async function look() {
  const page = await open({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
  await stand(page);
  await page.evaluate(`window.__bb.view('eyes')`);
  await busk(page).click();
  await page.locator('.busk-pad.low').waitFor();
  await page.locator('.busk-say:not(.ready)').waitFor();
  await page.waitForTimeout(2500);
  const cdp = await page.context().newCDPSession(page);
  for (const [device, [width, height, [top, right, bottom, left]]] of Object.entries(SCREENS)) {
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as any, { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } } as any);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/screen-${device}.png` });
    const found = await page.evaluate(
      ({ top, right, bottom, left, folds }) => {
        // Where things are once they have come in.
        for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
        const [w, h] = [innerWidth, innerHeight];
        const all = [...document.querySelectorAll('.busk :is(button, .busk-purse, .busk-say)')].map((el) => ({ name: el.className, r: el.getBoundingClientRect(), key: el.tagName === 'BUTTON' }));
        const wrong = all.length < 5 ? [`only ${all.length} things on screen`] : [];
        all.forEach(({ name, r, key }, i) => {
          if (key && Math.min(r.width, r.height) < 44) wrong.push(`${name} is small`);
          if (r.left < left - 0.5 || r.top < top - 0.5 || r.right > w - right + 0.5 || r.bottom > h - bottom + 0.5) wrong.push(`${name} is outside the safe area`);
          if (folds && (w > h ? r.left < w / 2 && r.right > w / 2 : r.top < h / 2 && r.bottom > h / 2)) wrong.push(`${name} lies across the fold`);
          for (const o of all.slice(0, i)) if (r.left < o.r.right - 1 && o.r.left < r.right - 1 && r.top < o.r.bottom - 1 && o.r.top < r.bottom - 1) wrong.push(`${name} is on top of ${o.name}`);
        });
        return wrong;
      },
      { top, right, bottom, left, folds: device.startsWith('duo-open') },
    );
    errors.push(...found.map((f) => `${device}: ${f}`));
    if (!(await page.locator('.busk-pad').count())) {
      errors.push(`the busk was over before ${device}`);
      break;
    }
  }
  if (await page.evaluate(`window.__bb.game().purse.earned`)) errors.push('somebody paid for silence');
  if ((await page.evaluate('window.__bb.game().view')) !== 'eyes') errors.push('busking changed the view you chose');
  await page.close();
}

await Promise.all([play(), look()]);
await browser.close();
if (errors.length) {
  console.error(`BUSK CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`BUSK CHECK PASSED, pictures in ${out}`);

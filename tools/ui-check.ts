/**
 * Where the controls are, on every kind of screen. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm ui-check [outDir] [url] [home|street|phones|ask]
 * Home, the character creator, the street, the radio, the map, the pause menu and its wireless headphones, a rematch and the battle cards, with the camera, corners and home bar of each
 * device simulated: fails when a control is outside its safe area, smaller than 44 px, or on top of another one, and when a control or
 * a panel lies across the fold of an open iPhone Duo (always the middle of the long side).
 * Also taps a musician you have beaten: you walk over and are asked to battle. The iPhone Duo's sizes are not confirmed by Apple.
 */
import { chromium, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';

const [out = 'docs/progress/ui', base = 'http://localhost:5173/'] = process.argv.slice(2);
/** Only some of it: home, street, phones or ask. */
const only = process.argv[4];
mkdirSync(out, { recursive: true });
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
const errors: string[] = [];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(query: string) {
  const page = await (await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  await page.goto(`${base}?q=clean${query}`);
  const cdp = await page.context().newCDPSession(page);
  /** One screen at every size, live: that is also what unfolding a Duo does. */
  const everywhere = async (name: string, root: string) => {
    for (const [device, [width, height, [top, right, bottom, left]]] of Object.entries(SCREENS)) {
      await cdp.send('Emulation.setSafeAreaInsetsOverride' as any, { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } } as any);
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${out}/${name}-${device}.png` });
      const found = await page.evaluate(measure, { root, width, height, insets: [top, right, bottom, left], folds: device.startsWith('duo-open') });
      errors.push(...found.map((f) => `${name}, ${device}: ${f}`));
    }
  };
  return { page, everywhere };
}

function measure({ root, width, height, insets: [top, right, bottom, left], folds }: { root: string; width: number; height: number; insets: number[]; folds: boolean }) {
  const problems: string[] = [];
  const seen: { name: string; r: DOMRect; el: Element }[] = [];
  for (const el of document.querySelectorAll(`${root} :is(button, input, [role=tab])`)) {
    const r = el.getBoundingClientRect();
    if (!r.width || el.closest('[inert]') || getComputedStyle(el).visibility === 'hidden' || el.classList.contains('battle-drum')) continue;
    const name = el.getAttribute('aria-label') ?? el.textContent!.trim().slice(0, 24);
    if (Math.min(r.width, r.height) < 43.9) problems.push(`"${name}" is ${r.width.toFixed(0)} by ${r.height.toFixed(0)}`);
    // A list that scrolls may run past the edge, as long as it ends inside it.
    let box: Element | null = el.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflow)) box = box.parentElement;
    if (box && box.scrollHeight > box.clientHeight + 1) continue;
    if (r.left < left - 0.5 || r.top < top - 0.5 || r.right > width - right + 0.5 || r.bottom > height - bottom + 0.5) problems.push(`"${name}" is outside the safe area (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
    for (const o of seen) if (!o.el.contains(el) && r.left < o.r.right - 1 && o.r.left < r.right - 1 && r.top < o.r.bottom - 1 && o.r.top < r.bottom - 1) problems.push(`"${name}" is on top of "${o.name}"`);
    seen.push({ name, r, el });
  }
  if (folds) {
    const panels = [...document.querySelectorAll('.creator-panel, .sheet, .pause-card, .battle-card, .hud-prompt, .radio-face')].map((el) => ({ name: `.${el.classList[0]}`, r: el.getBoundingClientRect(), el }));
    for (const { name, r, el } of [...seen, ...panels]) {
      if (width > height ? r.left < width / 2 && r.right > width / 2 : r.top < height / 2 && r.bottom > height / 2) problems.push(`"${name}" lies across the fold (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
      if (name[0] === '.' && el.scrollHeight > el.clientHeight + 1) problems.push(`${name} has to be scrolled (${el.scrollHeight} in ${el.clientHeight})`);
    }
  }
  if (!seen.length) problems.push('no controls found');
  return problems;
}

async function home() {
  const { page, everywhere } = await open('');
  await page.locator('.curtain.open').waitFor({ state: 'attached' });
  await page.waitForTimeout(900);
  await everywhere('home', '.home');
  await page.getByRole('button', { name: 'Create a character' }).click();
  await page.locator('.creator-tabs').waitFor();
  await page.waitForTimeout(600);
  await everywhere('creator', '.home');
  await page.close();
}

async function street() {
  const { page, everywhere } = await open('&map=level-02');
  await page.waitForFunction('window.__bb && window.__bbStats');
  await everywhere('street', '.hud');
  await page.locator('.radio-pill').tap();
  await page.locator('.radio-set').waitFor();
  await everywhere('radio', '.radio-set');
  await page.keyboard.press('Escape');
  await page.locator('.radio-set').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Map', exact: true }).tap();
  await everywhere('map', '.hud-fullmap');
  await page.getByRole('button', { name: 'Close' }).tap();
  await page.getByRole('button', { name: 'Pause' }).tap();
  await everywhere('pause', '.pause');
  await page.getByRole('button', { name: 'First person' }).tap();
  if ((await page.evaluate('window.__bb.game().view')) !== 'eyes') errors.push('the pause menu did not change the view');
  await page.getByRole('button', { name: 'Pause' }).tap();
  await page.getByRole('button', { name: 'City', exact: true }).tap();
  await near(page, 2);
  await page.locator('.battle-card .primary').waitFor();
  await page.waitForTimeout(800);
  await everywhere('card', '.battle');
  // The note lane waits below the edge: nothing may scroll the game to it.
  const slid = await page.evaluate(() => {
    document.querySelector('.battle-deck')!.scrollIntoView();
    return document.querySelector('.battle')!.getBoundingClientRect().top;
  });
  if (slid) errors.push(`the whole screen can slide by ${slid} px`);
  await page.close();
}

/** Setting up wireless headphones, from the pause menu. */
async function phones() {
  const { page, everywhere } = await open('&map=level-02');
  await page.waitForFunction('window.__bb && window.__bbStats');
  await page.getByRole('button', { name: 'Pause' }).tap();
  await page.getByRole('button', { name: 'Wireless headphones: off' }).tap();
  await everywhere('phones', '.pause');
  await page.getByRole('button', { name: 'Start' }).tap();
  await page.locator('.phones-pad').waitFor();
  await everywhere('phones-tap', '.pause');
  // Nobody tapped: it gives up and says so.
  await page.getByRole('button', { name: 'Try again' }).waitFor();
  await page.getByRole('button', { name: 'Back' }).tap();
  await page.evaluate(`window.__bb.game().setWireless({ on: true, delay: 0.24 })`);
  await everywhere('phones-on', '.pause');
  await page.getByRole('button', { name: 'Turn off' }).tap();
  await page.getByRole('button', { name: 'Back' }).tap();
  await page.close();
}

/** Stand by the first musician, so many metres away. */
const near = (page: Page, away: number) => page.evaluate(`{ const { encounters, teleport } = window.__bb; const { at } = encounters.find((e) => e.label === 'Deuce'); teleport(at[0] + ${away}, at[1] + ${away}); }`);

/** Someone beaten doesn't stop you as you pass, but a tap on them does. */
async function ask() {
  const { page, everywhere } = await open('&map=level-02');
  await page.waitForFunction('window.__bb && window.__bbStats');
  await page.evaluate(`window.__bb.game().win(window.__bb.encounters.find((e) => e.label === 'Deuce').id, .9)`);
  const tapThem = async () => {
    const [x, y] = (await page.evaluate(`window.__bbScreen(window.__bb.encounters.find((e) => e.label === 'Deuce').at)`)) as [number, number];
    await page.touchscreen.tap(x, y);
  };
  await near(page, 1.5);
  await page.locator('.hud-battle').waitFor();
  await everywhere('rematch', '.hud');
  await page.setViewportSize({ width: 402, height: 874 });
  if (await page.locator('.battle').count()) errors.push('a beaten musician started a battle without being asked');
  await page.waitForTimeout(1500);
  await tapThem();
  await page.locator('.battle-card').waitFor().catch(() => errors.push('tapping a musician next to you did not ask them to battle'));
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.locator('.battle').waitFor({ state: 'detached' });
  await near(page, 7);
  await page.locator('.hud-prompt').waitFor({ state: 'detached' });
  await page.waitForTimeout(1500);
  await tapThem();
  await page.locator('.battle-card').waitFor().catch(() => errors.push('tapping a musician from afar did not walk over and ask them'));
  await page.locator('.battle-card .primary').click();
  await page.locator('.battle.playing').waitFor();
  await page.evaluate('window.__bbBattle.end(.97)');
  await page.locator('.battle.done .battle-card').waitFor();
  await page.waitForTimeout(3200);
  await everywhere('won', '.battle');
  await page.close();
}

const want = (part: string) => !only || only === part;
await Promise.all([want('home') && home(), want('phones') && phones(), (async () => (want('street') && (await street()), want('ask') && (await ask())))()]);
await browser.close();
if (errors.length) {
  console.error(`UI CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log(`UI CHECK PASSED, pictures in ${out}`);

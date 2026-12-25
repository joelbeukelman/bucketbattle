/**
 * Room check. Usage:
 *   pnpm studio   (in another shell)
 *   pnpm room-check [outDir] [url]
 * Opens every room in the studio and photographs it, then edits one by hand: words show at once, a new beat starts the room again, undo brings
 * the file back. Saves nothing.
 */
import { chromium, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'docs/progress/rooms';
const url = process.argv[3] ?? 'http://localhost:5174';
mkdirSync(out, { recursive: true });
const errors: string[] = [];
const check = (ok: unknown, what: string) => void (console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`), ok || errors.push(what));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function open(hash: string, viewport = { width: 1440, height: 900 }): Promise<Page> {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(`${hash}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${hash}: ${m.text()}`));
  await page.goto(`${url}/#${hash}`);
  return page;
}
/** The buttons are laid over the things once the room is drawn. */
const drawn = (page: Page) => page.waitForFunction(() => !!document.querySelector<HTMLElement>('.shop-peg')?.dataset.box);
const said = (page: Page) => page.locator('.shop-card > p').first().innerText();

async function look(ids: string[]) {
  const page = await open(`rooms-${ids[0]}`);
  for (const id of ids) {
    await page.evaluate((h) => void (location.hash = h), `rooms-${id}`);
    await page.waitForFunction((name) => document.querySelector('.picks [aria-current]')?.getAttribute('href') === `#rooms-${name}`, id);
    await drawn(page);
    await page.waitForTimeout(700);
    check((await page.locator('.shop-peg').count()) > 1, `${id} opens`);
    check(!(await page.locator('.problem').count()), `${id} can be saved as it is`);
    await page.screenshot({ path: `${out}/${id}.png` });
  }
  await page.close();
}

async function edit() {
  const page = await open('rooms-corner-store');
  await drawn(page);
  const hello = page.getByLabel('When you come in');
  const before = await hello.inputValue();
  check((await said(page)) === before, 'Nino says what the file says');
  // Letters and numbers are also keys that play things.
  await hello.fill('');
  await hello.pressSequentially('“Fads, 1 2 3!”');
  check((await hello.inputValue()) === '“Fads, 1 2 3!”' && (await said(page)) === '“Fads, 1 2 3!”', 'typing shows in the room at once, and plays nothing');
  await page.getByRole('button', { name: /^Cash register/ }).click();
  check(/What else/.test(await said(page)), 'something in a gap moves them on');
  await page.getByRole('button', { name: /step 2: nothing/ }).click();
  check(await page.getByRole('button', { name: /step 2: knock/ }).isVisible(), 'a click makes a rest a knock');
  await page.waitForFunction(() => document.querySelectorAll('.stop-bar .knock').length === 3);
  await drawn(page);
  check((await said(page)) === '“Fads, 1 2 3!”', 'a new beat starts the room again');
  for (const thing of ['Cash register', 'Counter bell', 'Ham slicer']) await page.getByRole('button', { name: new RegExp(`^${thing}`) }).click();
  await page.getByRole('button', { name: 'Leave it on' }).click();
  check((await page.locator('.shop-tips').innerText()).trim() === '10', 'it pays the tips');
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await drawn(page);
  check(/hums it/.test(await said(page)), 'leaving comes back in, with your beat still on');
  await page.getByRole('button', { name: 'Start over' }).click();
  await drawn(page);
  check((await said(page)) === '“Fads, 1 2 3!”', 'starting over forgets it');
  check(await page.getByRole('link', { name: /Send edit as pull request/ }).isVisible(), 'the edit can be sent');
  await page.getByRole('button', { name: 'Discard edits' }).click();
  await drawn(page);
  check((await hello.inputValue()) === before, 'discarding brings the file back');
  await page.close();
}

async function shop() {
  const page = await open('rooms-drum-shop');
  await drawn(page);
  await page.locator('.shop-peg').nth(1).click();
  await page.getByRole('button', { name: /^Buy for/ }).click();
  check(await page.getByRole('button', { name: 'In your hands' }).isVisible(), 'the drum shop sells you a pair');
  await page.close();
}

async function phone() {
  const page = await open('rooms-soup-window', { width: 390, height: 844 });
  await drawn(page);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing sticks out on a phone');
  const key = await page.locator('.steps button').first().boundingBox();
  check(key!.width >= 24, `steps are wide enough to tap (${Math.round(key!.width)} px)`);
  /** The card is all there, and every button on the wall is clear of it. */
  const clear = () => page.evaluate(() => {
    const card = document.querySelector('.shop-card')!.getBoundingClientRect();
    if (card.bottom > document.querySelector('.canvas-wrap')!.getBoundingClientRect().bottom) return false;
    return [...document.querySelectorAll('.shop-peg')].every((el) => el.getBoundingClientRect().bottom <= card.top + 2);
  });
  check(await clear(), 'the card fits over the controls and covers nothing you play');
  await page.screenshot({ path: `${out}/phone.png` });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForTimeout(900);
  check(await clear(), 'nor with the whole page');
  check(!(await page.locator('.panel-edit').isVisible()), 'playing puts the controls away');
  await page.screenshot({ path: `${out}/phone-play.png` });
  await page.close();
}

const first = await open('rooms');
const all = await first.$$eval('.picks a', (as) => as.map((a) => a.getAttribute('href')!.replace('#rooms-', '')));
await first.close();
check(all.length === 15, `${all.length} rooms`);
// By themselves first: they press things at the right moment.
await Promise.all([edit(), shop(), phone()]);
await Promise.all([0, 1, 2].map((k) => look(all.filter((_, i) => i % 3 === k))));
await browser.close();
if (errors.length) {
  console.error(`\n${errors.join('\n')}`);
  process.exit(1);
}
console.log('Rooms work.');

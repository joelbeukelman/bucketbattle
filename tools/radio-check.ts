/**
 * Radio check. Usage: pnpm dev (in another shell), then pnpm radio-check [folder for screenshots]
 * On a phone-sized screen: tunes the radio, turns it off and on, reloads, walks up to a musician, leaves the battle, pauses, and goes home and back.
 * Fails on errors, a radio that doesn't do as told, or one that plays over a battle. Takes about a minute.
 */
import { chromium } from 'playwright';

const shots = process.argv[2];
const errors: string[] = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.setDefaultTimeout(30000);
page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
await page.addInitScript(() => {
  const Real = window.Audio;
  window.Audio = function () {
    return ((window as any).__radio = new Real());
  } as any;
});
await page.goto('http://localhost:5173/?q=clean&map=level-02');
await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats);

/** The song file playing now, or null for silence. */
const playing = () =>
  page.evaluate(() => {
    const a = (window as any).__radio as HTMLAudioElement | undefined;
    return a && !a.paused ? decodeURIComponent(a.src).split('/').pop()!.replace(/(-[ab])\b.*/, '$1') : null;
  });
const expectPlaying = async (want: string | null, when: string) => {
  for (let i = 0; i < 40 && (await playing()) !== want; i++) await page.waitForTimeout(100);
  const got = await playing();
  if (got !== want) errors.push(`${when}: expected ${want ?? 'silence'}, got ${got ?? 'silence'}`);
};
const shot = async (name: string) => shots && (await page.screenshot({ path: `${shots}/${name}.png` }));

await expectPlaying(null, 'before any touch');
await page.locator('.radio-pill').tap();
await expectPlaying('bucket-line-a', 'after the first touch');
await page.waitForTimeout(300);
const set = (await page.locator('.radio-set').boundingBox())!;
if (set.x > 0 || set.y > 0 || set.width < 390 || set.height < 844) errors.push(`the radio does not fill a phone screen: ${JSON.stringify(set)}`);
await shot('radio-open');
await page.getByRole('button', { name: 'Next station' }).tap();
await expectPlaying('block-party-a', 'next station');
await page.waitForFunction(() => (window as any).__radio.duration > 0);
await page.evaluate(() => {
  const a = (window as any).__radio as HTMLAudioElement;
  a.currentTime = a.duration - 0.2;
});
await expectPlaying('block-party-b', 'when a song ends');
await page.getByRole('button', { name: 'Previous station' }).tap();
await page.getByRole('button', { name: 'Previous station' }).tap();
await expectPlaying('streetlights-on-a', 'round the end of the dial');
const dial = (await page.locator('.radio-dial').boundingBox())!;
await page.touchscreen.tap(dial.x + dial.width / 2, dial.y + dial.height / 2);
if (['streetlights-on-a', null].includes(await playing())) errors.push('touching the dial did not tune it');
await page.getByRole('button', { name: 'Turn off' }).tap();
await expectPlaying(null, 'turned off');
await shot('radio-off');
await page.reload();
await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats);
await page.locator('.radio-pill').tap();
await page.waitForTimeout(400);
await expectPlaying(null, 'still off after a reload');
await page.getByRole('button', { name: 'Turn on' }).tap();
await page.getByRole('button', { name: 'Close the radio' }).tap();
if (await page.locator('.radio-set').count()) errors.push('Close did not put the radio away');
await page.locator('.radio-pill').tap();
await page.waitForTimeout(400);
await page.touchscreen.tap(195, 780);
await page.waitForTimeout(200);
if (await page.locator('.radio-set').count()) errors.push('a tap beside the radio did not put it away');
await expectPlaying('bucket-line-a', 'turned on again');

await page.evaluate(() => {
  const { encounters, teleport } = (window as any).__bb;
  const { at } = encounters.find((e: any) => e.label === 'Deuce');
  teleport(at[0] + 2, at[1] + 2);
});
await page.waitForSelector('.battle');
await expectPlaying(null, 'in a battle');
await page.getByRole('button', { name: 'Not now' }).click();
await page.waitForSelector('.battle', { state: 'detached' });
await expectPlaying('bucket-line-a', 'back on the street');

// Pause holds it, home carries the same song on.
await page.getByRole('button', { name: 'Pause' }).click();
await expectPlaying(null, 'paused');
const before = await page.evaluate(() => (window as any).__radio.currentTime as number);
await page.getByRole('button', { name: 'Home screen' }).click();
await page.waitForSelector('.home');
await page.waitForSelector('.curtain.open', { state: 'attached' });
await expectPlaying('bucket-line-a', 'on the home screen');
if ((await page.evaluate(() => (window as any).__radio.currentTime as number)) < before) errors.push('going home started the song again');
await page.locator('.radio-pill').tap();
await page.getByRole('button', { name: 'Next station' }).tap();
await expectPlaying('block-party-a', 'next station at home');
await page.waitForTimeout(400);
await shot('radio-home');
await page.keyboard.press('Escape');
if (await page.locator('.radio-set').count()) errors.push('Escape did not put the radio away');
await page.getByRole('button', { name: /^Continue/ }).click();
await page.waitForSelector('.hud-pause');
await page.waitForSelector('.curtain.open', { state: 'attached' });
await expectPlaying('block-party-a', 'back in the game');
// Nothing in the corners of the street sits on anything else.
const clash = await page.evaluate(() => {
  const all = [...document.querySelectorAll('.hud-pause, .hud-chip, .hud-ring, .hud-sound, .hud-minimap, .radio-pill, .hud-view, .hud-btn')].map((el) => ({ name: el.className, r: el.getBoundingClientRect() })).filter((a) => a.r.width);
  return all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom).map((b) => `${a.name} is on top of ${b.name}`));
});
errors.push(...clash);
if (shots)
  for (const [width, height] of [[320, 568], [844, 390], [1280, 800]] as const) {
    await page.setViewportSize({ width, height });
    if (!(await page.locator('.radio-set').isVisible())) await page.locator('.radio-pill').click();
    await page.waitForTimeout(500);
    await shot(`radio-${width}`);
  }
// The studio's phone preview: a phone-sized frame in a big window. The open radio fills the frame, no more and no less.
if (await page.locator('.radio-set').count()) await page.keyboard.press('Escape');
await page.setViewportSize({ width: 1280, height: 900 });
await page.addStyleTag({ content: '.bb-game { position: absolute !important; left: 300px; top: 40px; width: 375px !important; height: 812px !important; border-radius: 40px; }' });
await page.waitForTimeout(500);
await page.locator('.radio-pill').click();
await page.waitForTimeout(500);
const [frame, inside] = [(await page.locator('.bb-game').boundingBox())!, (await page.locator('.radio-set').boundingBox())!];
if ((['x', 'y', 'width', 'height'] as const).some((k) => Math.abs(frame[k] - inside[k]) > 1)) errors.push(`the radio does not fill a phone frame: ${JSON.stringify({ frame, inside })}`);
await shot('radio-frame');
await page.mouse.click(1000, 400);
await page.waitForTimeout(200);
if (await page.locator('.radio-set').count()) errors.push('a click outside the phone frame did not put the radio away');
await browser.close();

if (errors.length) {
  console.error(`RADIO CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log('RADIO CHECK PASSED');

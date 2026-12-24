/**
 * Radio check. Usage: pnpm dev (in another shell), then pnpm radio-check [folder for screenshots]
 * On a phone-sized screen: tunes the radio, turns it off and on, reloads, walks up to a musician, and leaves the battle again.
 * Fails on errors, a radio that doesn't do as told, or one that plays over a battle. Takes about half a minute.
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
await page.locator('.radio-pill').tap();
await expectPlaying('bucket-line-a', 'turned on again');

await page.evaluate(() => {
  const { encounters, teleport } = (window as any).__bb;
  const { at } = encounters.find((e: any) => e.label === 'Deuce');
  teleport(at[0] + 2, at[1] + 2);
});
await page.waitForSelector('.battle');
await expectPlaying(null, 'in a battle');
await page.locator('.battle-leave').click();
await page.waitForSelector('.battle', { state: 'detached' });
await expectPlaying('bucket-line-a', 'back on the street');
if (shots)
  for (const [width, height] of [[320, 568], [844, 390], [1280, 800]] as const) {
    await page.setViewportSize({ width, height });
    if (!(await page.locator('.radio-set').isVisible())) await page.locator('.radio-pill').click();
    await page.waitForTimeout(500);
    await shot(`radio-${width}`);
  }
await browser.close();

if (errors.length) {
  console.error(`RADIO CHECK FAILED\n- ${[...new Set(errors)].join('\n- ')}`);
  process.exit(1);
}
console.log('RADIO CHECK PASSED');

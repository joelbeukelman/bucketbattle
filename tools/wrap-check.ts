/**
 * Where words wrap badly, on every kind of screen. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm wrap-check [outDir] [url]
 * Home, the creator, the street's prompts, the battle card, every bubble of a battle (count-in, their turn, the count-off, yours),
 * the result, the pause menu, the radio and the map, at the sizes ui-check uses. Fails when a title in the display face runs onto a
 * second line where it shouldn't, when text runs out of its box or off the screen, and when a short line of text leaves one word alone.
 * CHROME_PATH points at a Chromium of your own where Playwright's download isn't available.
 */
import { chromium, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';

const [out = 'docs/progress/wrap', base = 'http://localhost:5173/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
type Insets = [top: number, right: number, bottom: number, left: number];
const SCREENS: Record<string, [w: number, h: number, insets: Insets]> = {
  iphone: [402, 874, [62, 0, 34, 0]],
  'iphone-side': [874, 402, [0, 62, 21, 62]],
  se: [375, 667, [20, 0, 0, 0]],
  mini: [320, 568, [20, 0, 0, 0]],
  'duo-closed-side': [678, 466, [0, 0, 21, 0]],
  'duo-open': [669, 951, [0, 0, 21, 0]],
  ipad: [834, 1210, [24, 0, 20, 0]],
  'ipad-side': [1210, 834, [24, 0, 20, 0]],
  desktop: [1440, 900, [0, 0, 0, 0]],
};
const problems: string[] = [];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/** Titles that may take two lines in a box made for them. */
const ALLOWED = ['.battle-card h2', '.home h1', '.prize b'];

function measure({ root, allowed }: { root: string; allowed: string[] }) {
  const found: string[] = [];
  const W = innerWidth;
  for (const el of document.querySelectorAll<HTMLElement>(`${root} :is(h1, h2, h3, p, small, strong, b, button, label, li, .hud-chip, .battle-call, .battle-hint, .busk-say)`)) {
    if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
    if (el.closest('[inert], [aria-hidden=true]') || getComputedStyle(el).visibility === 'hidden') continue;
    const text = el.textContent!.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const name = `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${text.slice(0, 40)}"`;
    const s = getComputedStyle(el);
    // Lines, from the text's own boxes.
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1);
    const tops = [...new Set(rects.map((r) => Math.round(r.top / 4)))];
    const lines = tops.length;
    const r = el.getBoundingClientRect();
    if (s.whiteSpace === 'nowrap' && el.scrollWidth > el.clientWidth + 1) found.push(`${name} is cut off (${el.scrollWidth} in ${el.clientWidth})`);
    if (rects.some((q) => q.right > W + 0.5 || q.left < -0.5)) found.push(`${name} runs off the screen`);
    const display = /Bucket Cut/i.test(s.fontFamily);
    const breaks = el.querySelectorAll('br').length;
    // Lines that are meant: a block inside (a chip's second line), or pictures beside the words.
    const meant = [...el.children].some((c) => getComputedStyle(c).display.startsWith('block') || getComputedStyle(c).display === 'grid' || c.matches('svg, [role=img]') || c.querySelector('svg'));
    if (display && !meant && lines > 1 + breaks && !allowed.some((a) => el.matches(a))) found.push(`${name} wraps onto ${lines} lines in the display face (${Math.round(r.width)} px wide)`);
    // One word alone on the last line of a short text reads as a mistake.
    if (!display && lines === 2 && text.split(' ').length > 3 && el.children.length === 0) {
      const last = rects.filter((q) => Math.round(q.top / 4) === tops.at(-1));
      const width = last.reduce((sum, q) => sum + q.width, 0);
      if (width < r.width * 0.18 && !/\s/.test(text.slice(-Math.ceil(text.length * 0.2)))) found.push(`${name} leaves one word on its last line`);
    }
  }
  return found;
}

async function open(query: string) {
  const page = await (await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  await page.goto(`${base}?q=clean${query}`);
  const cdp = await page.context().newCDPSession(page);
  const everywhere = async (scene: string, root: string, still = false) => {
    for (const [device, [width, height, [top, right, bottom, left]]] of Object.entries(SCREENS)) {
      await cdp.send('Emulation.setSafeAreaInsetsOverride' as any, { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } } as any);
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(still ? 120 : 300);
      await page.screenshot({ path: `${out}/${scene}-${device}.png` });
      const found = await page.evaluate(measure, { root, allowed: ALLOWED });
      problems.push(...found.map((f) => `${scene}, ${device}: ${f}`));
    }
    await page.setViewportSize({ width: 402, height: 874 });
  };
  return { page, everywhere };
}

const near = (page: Page, who: string, away: number) => page.evaluate(`{ const { encounters, teleport } = window.__bb; const { at } = encounters.find((e) => e.label === '${who}'); teleport(at[0] + ${away}, at[1] + ${away}); }`);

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
  await page.getByRole('button', { name: 'Pause' }).tap();
  await everywhere('pause', '.pause');
  await page.getByRole('button', { name: 'Resume' }).tap().catch(() => page.keyboard.press('Escape'));
  // A boss, still locked: the longest prompt there is.
  const who = (await page.evaluate(`window.__bb.encounters.at(-1).label`)) as string;
  await near(page, who, 1.5);
  await page.locator('.hud-prompt').waitFor({ timeout: 8000 }).catch(() => problems.push(`no prompt by ${who}`));
  await page.waitForTimeout(500);
  await everywhere('prompt-boss', '.hud');
  await page.close();
}

/** Someone beaten, asking for a rematch. */
async function rematch() {
  const { page, everywhere } = await open('&map=level-02');
  await page.waitForFunction('window.__bb && window.__bbStats');
  await page.evaluate(`window.__bb.game().win(window.__bb.encounters.find((e) => e.label === 'Deuce').id, .9)`);
  await near(page, 'Deuce', 1.5);
  await page.locator('.hud-battle').waitFor();
  await page.waitForTimeout(500);
  await everywhere('prompt-rematch', '.hud');
  await page.close();
}

/** A battle, held still at each of its bubbles. */
async function battle() {
  const { page, everywhere } = await open('&map=level-02');
  await page.waitForFunction('window.__bb && window.__bbStats');
  // Camera moves arrive at once.
  await page.evaluate('window.__bb.cut.skip = true');
  await near(page, 'Deuce', 2);
  await page.locator('.battle-card .primary').waitFor();
  await page.waitForTimeout(800);
  await everywhere('card', '.battle');
  await page.locator('.battle-card .primary').click();
  await page.locator('.battle.playing').waitFor();
  // The pause menu holds the clock still; hide it to see the bubble under it.
  await page.addStyleTag({ content: '.pause { display: none !important; }' });
  const seen = new Set<string>();
  for (const part of ['count', 'call', 'ready', 'reply', 'count']) {
    const at = seen.has(part) ? 'later' : 'first';
    const there = await page.locator(`.battle-call.${part}`).waitFor({ timeout: 90000 }).then(() => true, () => false);
    if (!there) {
      problems.push(`battle: never saw the ${part} bubble`);
      break;
    }
    await page.evaluate(`window.__bb.game().setPaused(true)`);
    await page.waitForTimeout(200);
    await everywhere(`bubble-${part}-${at}`, '.battle-say', true);
    await page.evaluate(`window.__bb.game().setPaused(false)`);
    seen.add(part);
  }
  await page.evaluate('window.__bbBattle.end(.97)');
  await page.locator('.battle.done .battle-card').waitFor();
  await page.waitForTimeout(3200);
  await everywhere('won', '.battle');
  await page.close();
}

await Promise.all([home(), (async () => (await street(), await rematch()))(), battle()]);
await browser.close();
const unique = [...new Set(problems)];
if (unique.length) {
  console.error(`WRAP CHECK FAILED (${unique.length})\n- ${unique.join('\n- ')}`);
  process.exit(1);
}
console.log(`WRAP CHECK PASSED, pictures in ${out}`);

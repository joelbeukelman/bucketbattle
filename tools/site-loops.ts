/**
 * Records a drummer's battle from the player's seat, frame by frame, for the landing page (apps/site).
 * Usage: pnpm dev (in another shell), then  pnpm site-loops <Name> [frames=84] [width=1600] [height=900] [level=2]
 * Time is stepped by hand (requestAnimationFrame, performance.now and the audio clock), so slow software
 * rendering still gives a smooth 30 fps sequence. Encode with tools/site-loop-encode.sh.
 * SCALE=3 with frames=0 saves only a sharp still (still@3x.png), for the cast avatars (tools/site-faces.sh).
 * CHROME_PATH points at a Chromium of your own where Playwright's download isn't available.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [who = 'Casey', frames = '0', W = '1600', H = '900', level = '2'] = process.argv.slice(2);
const out = `docs/progress/site-loops/${who}`; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const scale = +(process.env.SCALE ?? 1);
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: scale, hasTouch: true });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.addInitScript(() => {
  const realNow = performance.now.bind(performance); let manual = false, vt = 0; const q = [];
  performance.now = () => (manual ? vt : realNow());
  const realRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { if (manual) { q.push(cb); return q.length; } return realRaf(cb); };
  const desc = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime'); let a0 = new WeakMap(), v0 = 0;
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { configurable: true, get() { const r = desc.get.call(this); if (!manual) return r; if (!a0.has(this)) a0.set(this, r); return a0.get(this) + (vt - v0) / 1000; } });
  (window as any).__step = (dt) => { if (!manual) { manual = true; vt = realNow(); v0 = vt; } vt += dt; const cbs = q.splice(0); for (const cb of cbs) cb(vt); return cbs.length; };
});
// The two bosses open after enough wins; the drummer being recorded must not count as won, or the card changes.
const own = ({ Rudy: 'marching', Dot: 'jazz' } as Record<string, string>)[who];
const others = ['marching', 'metal', 'rap', 'country', 'kpop', 'jazz'].filter((id) => id !== own).map((id) => `enc.level-02.${id}`);
if (who === 'Dot' || who === 'Rudy') await page.addInitScript((won) => localStorage.setItem('bb-progress-v1', JSON.stringify({ won })), others);
await page.goto(`http://127.0.0.1:5173/?q=full&map=level-0${level}`);
await page.waitForFunction(() => (window as any).__bb && (window as any).__bbStats);
await page.waitForTimeout(3000);
await page.evaluate((who) => { const { encounters, teleport } = (window as any).__bb; const e = encounters.find((e) => e.label === who); teleport(e.at[0] + 2, e.at[1] + 2); }, who);
await page.waitForTimeout(3000);
await page.evaluate(() => { (window as any).__bb.cut.skip = true; });
await page.locator('.battle-card .primary').click();
await page.waitForSelector('.battle.playing');
await page.addStyleTag({ content: '.battle-card,.battle-top,.battle-say,.battle-deck,.battle-hint,.hud,.battle-call{visibility:hidden !important}' });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/${scale > 1 ? `still@${scale}x` : 'still'}.png` });
const n = +frames;
if (n) {
  for (let i = 0; i < n; i++) {
    const k = await page.evaluate(() => (window as any).__step(1000 / 30));
    if (i < 1) console.log('callbacks', k);
    await page.screenshot({ path: `${out}/f${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90 });
  }
}
await browser.close();
console.log('done', who);

/**
 * Draw the iOS app's icon and launch screen from the bucket in the wordmark (packages/play/src/home/Wordmark.tsx).
 * Usage: pnpm ios:art
 */
import { chromium } from 'playwright';

const assets = 'apps/game/ios/App/App/Assets.xcassets';
const outline = 'M4 22C2 -6 58 -6 56 22L50 79L11 80Z';
const bucket = `
  <path d="${outline}" fill="#f6f3ec" stroke="#f6f3ec" stroke-width="13" stroke-linejoin="round"/>
  <path d="M2 17L58 15L50 79L11 80Z" fill="#1d1d22" stroke="#1d1d22" stroke-width="5" stroke-linejoin="round" transform="translate(1 2)"/>
  <path d="M6 22C4 -4 56 -4 54 22" fill="none" stroke="#1d1d22" stroke-width="5"/>
  <path d="M2 17L58 15L50 79L11 80Z" fill="#e63946"/>
  <path d="M2 17L58 15L57 28L4 30Z" fill="#ff8088"/>
  <path d="M11 20L49 19L48 25L12 26Z" fill="#7d1320"/>
  <path d="M34 29L57 28L50 79L36 80Z" fill="#b8202f"/>`;

/** The bucket, `tall` of the way up a square of one colour. */
const square = (background: string, tall: number) => {
  const box = 96 / tall;
  return `<body style="margin:0"><svg style="display:block" width="100vw" height="100vh" viewBox="${30 - box / 2} ${39 - box / 2} ${box} ${box}">
    <rect x="-9999" y="-9999" width="19999" height="19999" fill="${background}"/><g transform="rotate(-4 30 40)">${bucket}</g></svg></body>`;
};

const browser = await chromium.launch();
const draw = async (path: string, size: number, html: string) => {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(html);
  await page.screenshot({ path });
  await page.close();
  console.log(path);
};
await draw(`${assets}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, square('#2fc6b8', 0.72));
// The launch image fills the screen, so its sides are cut off on a phone: keep the bucket small.
for (const name of ['', '-1', '-2']) await draw(`${assets}/Splash.imageset/splash-2732x2732${name}.png`, 2732, square('#ece6d8', 0.16));
await browser.close();

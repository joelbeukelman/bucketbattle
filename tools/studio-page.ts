/** A bare browser page with apps/studio/src/characters/turnaround.ts loaded, for tools that draw characters. */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export async function studioPage() {
  // Vite belongs to the studio; borrow it rather than adding a second bundler.
  const { build } = (await import(pathToFileURL(createRequire(`${process.cwd()}/apps/studio/package.json`).resolve('vite/package.json').replace('package.json', 'dist/node/index.js')).href)) as { build: (o: object) => Promise<unknown> };
  const bundle = await build({
    configFile: false,
    root: 'apps/studio',
    logLevel: 'error',
    build: { write: false, minify: false, lib: { entry: `${process.cwd()}/apps/studio/src/characters/turnaround.ts`, formats: ['iife'], name: 'turnaround' } },
  });
  const code = (Array.isArray(bundle) ? bundle[0]! : (bundle as { output: { code: string }[] })).output[0] as { code: string };

  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.addScriptTag({ content: code.code });
  return { browser, page };
}

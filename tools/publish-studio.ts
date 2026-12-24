/**
 * Build the studio and turn it into an Artifact-ready page:
 *   apps/studio/dist/artifact.html  (page fragment: title, styles, root, module script)
 *   apps/studio/dist/assets/*       (JS, CSS, concept images, published alongside)
 * Usage: pnpm studio:publish, then publish artifact.html with the files under dist/assets.
 */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

execSync('pnpm --filter @bb/studio build', { stdio: 'inherit' });
const dist = 'apps/studio/dist';
const html = readFileSync(`${dist}/index.html`, 'utf8');
const tags = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="\.\/assets\/[^"]+"[^>]*>(?:<\/script>)?/g)].map((m) => m[0]);
const fonts = html.match(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>/)?.[0] ?? '';
const page = [
  '<title>Bucket Battle Studio</title>',
  '<meta name="claude:search" content="Studio for Bucket Battle, a 3D game about street musicians who battle by call and response. Edit the seven characters, every pair of drumsticks, the city maps and the light and camera environments, play and change the drum lessons each character teaches, and playtest the current game flow with unsaved edits, with three street views and a radio of ten music stations to walk to. A prompt box asks Claude to change a lesson. Edits stay in the browser; Copy JSON hands them back to the repo.">',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  fonts,
  ...tags,
  '<style>html,body,#root{height:100%}</style>',
  '<div id="root"></div>',
].join('\n');
writeFileSync(`${dist}/artifact.html`, page + '\n');
const assets = readdirSync(`${dist}/assets`).map((f) => `assets/${f}`);
writeFileSync(`${dist}/artifact-files.json`, JSON.stringify(assets, null, 2));
console.log(`artifact.html + ${assets.length} assets ready in ${dist}`);

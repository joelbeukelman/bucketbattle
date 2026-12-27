# Bucket Battle: 8 logo explorations

Eight directions for the logotype and the app icon, each on a brand sheet, made on December 27, 2026 for a pick. **Nothing here replaces the live logo or icon** (`docs/brand/` on PR 59, `packages/play/src/home/Wordmark.tsx`, the iOS app's icon).

![All eight](contact-sheet.png)

| # | Direction | Idea | Icon |
|---|---|---|---|
| 1 | Paper craft | Today's cut-card wordmark on a teal card, crossed sticks, paper grain. The safest step. | The kit bucket mid-hit on the app's sky |
| 2 | Chunky candy | Inflated cream letters, plum outline, glossy bucket drum as the U | Bap's face over a bucket drum |
| 3 | Gloss hero | Glossy yellow over glossy teal, a real bucket drum as the U, sticks and sparkles | The bucket drum and sticks alone |
| 4 | Stencil tag | Sprayed through a stencil on a brick-red patch, bucket stuck on top | BB sprayed on brick with the bucket sticker |
| 5 | Low vs high | Teal (low drum) against orange (high drum), split by a jagged cut | The LOW and HIGH pads, with sticks |
| 6 | Corner badge | A round seal: bucket, crossed sticks, the name and "They play. You answer." | The seal without words |
| 7 | Sound burst | Cream letters on a loud yellow burst, sound rings off the bucket | Casey's face in the burst |
| 8 | Mascot pop | Pocket behind a glossy teal BUCKET, BATTLE on a red plate | Pocket's face, sticks crossed |

Each folder has `logotype.svg` / `logotype.png` (transparent), `app-icon.svg` / `app-icon-1024.png` (square, unrounded: Apple rounds it) and `brand-sheet.png` (logotype on its colour, on light, on dark and in greyscale; the icon at 1024 and at true sizes; a home-screen mock-up; the palette).

## How they were made

- Process from the logo-design skill Joel linked (github.com/kaankiziltug/logo-design-skill, MIT, read in a scratch folder; none of its scripts were run and nothing of it is vendored here): one idea per direction, tested small, greyscale and on light and dark.
- Fidelity from Joel's references (chunky, dimensional mobile-game title logos): outline, extrusion, gradient face, top highlight, gloss.
- Source content from the brand kit: the game's cut letters and tilts (`Wordmark.tsx`), Bucket Cut, the palette and the bucket.
- **This breaks two brand-book rules on purpose** (the logo is flat cut card; don't make it 3D): those are what's being explored. Direction 1 keeps them.

## Known limits

- **Character art is soft.** Icons 2, 7 and 8 and lockup 8 use the existing renders in `art/` (cut from `docs/progress/2026-12-26-soft/`, background keyed out), about 400 px per head, so they blur at 1024. A chosen direction needs fresh close-up renders from the game.
- The SVGs with characters embed those PNGs; the rest are pure vectors but use gradients, masks and filters (fine for screens; a final mark needs a flat one-colour drawing).
- Not checked for trademark clearance.

## Rebuild

```
npm i opentype.js @resvg/resvg-js   # in a scratch folder
NODE_PATH=<scratch>/node_modules ARCHIVO=<path to Archivo ttf> node docs/brand/directions/build.mjs
```

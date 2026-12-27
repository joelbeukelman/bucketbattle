# Bucket Battle: logo explorations, round 2

Joel's note on round one: too conservative; be more divergent in the type and the icon art, go higher fidelity, render the drums at higher fidelity, and don't tie them so closely to the game's own items. Keep the crossed sticks and the seal. **Nothing here replaces the live logo or icon.**

![All eight](contact-sheet.png)

| # | Direction | Type | Icon |
|---|---|---|---|
| 1 | Neon night | Pacifico script + Bungee, as neon tubes on brick | Black bucket lit pink and teal in a neon ring |
| 2 | Wildstyle | Sedgwick Ave Display handstyle, 3D, drips, arrow | Sticker-bombed black bucket in front of a sprayed BB |
| 3 | Varsity | Graduate slab, BUCKET arched over BATTLE | Navy striped bucket on a chenille B |
| 4 | Chrome | Russo One italic in mirror chrome, sparkles | Polished metal bucket on a pink-to-purple glow |
| 5 | Sign painter | Kaushan Script brush lettering + Bungee on a ribbon | White paint bucket with a label |
| 6 | Impact | Anton ultra-condensed, speed lines, misprint, halftone | Low hero angle on a yellow bucket, impact burst |
| 7 | Gold seal | Graduate on a medallion and ribbon (the seal Joel liked) | The medallion alone |
| 8 | Crest | Bungee Inline, stacked under the drum (the crossed sticks Joel liked) | Teal drum with crossed sticks under a spotlight |

Each folder: `logotype.svg` / `logotype.png`, `app-icon.svg` / `app-icon-1024.png` (square, unrounded), `brand-sheet.png`.

## How

- **Drums:** ray-traced by `render/drum.py` (numpy, no GPU): an upturned five-gallon bucket with lip, hoops, recessed base and bail handle, wood sticks, studio key and rim lights, soft shadows and ambient occlusion. Scenes in `drums/*.json`, renders in `drums/*.png`. `python3 -I render/drum.py drums/neon.json out.png`.
- **Type:** eight different families, all SIL Open Font License from the Google Fonts project (licences in `fonts/OFL-*.txt`), turned into outlines so the SVGs carry no font. A chosen direction would get its own drawn letters.
- **Process:** the logo-design skill Joel linked, as in round one; references were Joel's four game logos and the top iOS game icon patterns.

## Limits

- The icons and the drum in lockups 7 and 8 embed the rendered drum as a PNG; the logotypes otherwise are vectors with gradients and filters.
- No characters this round: the studio's sign-in card expired before it was answered, so there are no new character renders.
- Not checked for trademark clearance.

## Rebuild

```
npm i opentype.js @resvg/resvg-js   # in a scratch folder
NODE_PATH=<scratch>/node_modules ARCHIVO=<Archivo ttf> node docs/brand/directions/round-2/build.mjs
```

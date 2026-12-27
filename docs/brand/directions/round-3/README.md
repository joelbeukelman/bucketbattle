# Bucket Battle: logo explorations, round 3

Joel's note on round two: "I like the simplicity of 1 but the content of 7 and 8." So every direction here keeps Neon night's simplicity (a dark ground, Bucket in script and BATTLE in block, two or three colours) and builds on Gold seal (the medallion, the ribbon) and Crest (the crossed sticks and the drum). **Nothing here replaces the live logo or icon.**

![All eight](contact-sheet.png)

| # | Direction | Mix |
|---|---|---|
| 1 | Neon seal | The seal as a teal neon ring with "They play, you answer", pink crossed sticks, the rendered bucket, neon wordmark |
| 2 | Neon crest | The crest render lit by pink and teal neon, over the neon wordmark |
| 3 | Line seal | Seal and crossed sticks as one-colour ivory line art on deep teal, flat type |
| 4 | Gold line | One gold ring, gold crossed sticks, a rendered gold bucket on black, gold type |
| 5 | Neon ribbon | Gold seal in neon: gold ring, pink sticks, BATTLE on a teal ribbon, Bucket in script on top |
| 6 | BB monogram | Pink script B and teal block B in a neon ring with gold crossed sticks |
| 7 | Simple seal | Gold seal stripped back: one gold ring, the orange bucket, wooden sticks |
| 8 | Crest, neon type | Crest's teal drum and wooden sticks over the neon wordmark, in a pink ring |

Each folder: `logotype.svg` / `.png`, `app-icon.svg` / `app-icon-1024.png` (square, unrounded), `brand-sheet.png`. Drums are rendered by `../round-2/render/drum.py` (scenes in `drums/*.json`). Type: Pacifico, Bungee and Graduate (SIL OFL, licences in `../round-2/fonts/`).

Rebuild: `NODE_PATH=<scratch>/node_modules ARCHIVO=<Archivo ttf> node docs/brand/directions/round-3/build.mjs`

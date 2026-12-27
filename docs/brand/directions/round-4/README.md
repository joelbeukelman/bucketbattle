# Bucket Battle: logo explorations, round 4

Joel's notes on round three: work in the original colours and styles, "the type isn't working", "I want slab serifs not scripts", "something modern or urban". So every direction here goes back to the brand kit (cut-paper letters with a paper edge and an ink drop, the kit's yellow, orange, teal and coral, the red bucket standing in for the U, deep teal, cream, ink, brick, the warm app-icon sky) and sets the name in a modern or urban slab serif, one face per direction. The seal, crest, crossed sticks and Neon night's calm from rounds two and three come along. **Nothing here replaces the live logo or icon.**

![All eight](contact-sheet.png)

| # | Direction | Slab | Mix |
|---|---|---|---|
| 1 | Cut slab | Alfa Slab One | The original colour wordmark re-cut in a slab; icon is the kit's bucket and sky with crossed sticks |
| 2 | Slab seal | Roboto Slab Black | Seal in deep teal and cream, crossed sticks, rendered red bucket; cream wordmark beside it |
| 3 | Slab crest | Bitter Black | Red bucket drum with crossed sticks over the colour wordmark; icon on the kit's sky |
| 4 | Stencil | Stardos Stencil | The kit's cream one-colour logo as a spray stencil on brick |
| 5 | Label tape | Space Mono Bold | Each word on a strip of yellow or teal tape, on ink |
| 6 | Block print | Zilla Slab Highlight | Every letter in its own kit-coloured block with the paper edge and tilt |
| 7 | Night slab | Podkova ExtraBold | Neon night's calm: yellow BUCKET, teal BATTLE, soft glow on ink |
| 8 | Badge | Rokkitt Black | Cream team shield, crossed sticks, coral tagline band |

Each folder: `logotype.svg` / `.png`, `app-icon.svg` / `app-icon-1024.png` (square, unrounded), `brand-sheet.png`. Drums (`drums/redcrest`, `drums/redtop`) are rendered by `../round-2/render/drum.py`. Fonts in `fonts/` with their licences (SIL OFL; Roboto Slab is Apache 2.0). Roboto Slab, Bitter, Podkova and Rokkitt are static instances at their heaviest weight, made from the variable fonts with fontTools.

Rebuild: `NODE_PATH=<scratch>/node_modules ARCHIVO=<Archivo ttf> node docs/brand/directions/round-4/build.mjs`

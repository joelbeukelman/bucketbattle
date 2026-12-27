# Bucket Battle: logo explorations, round 5

Joel picked drum render 03 (the red kit bucket from above, wooden sticks crossed over the head) as the base for the app icon, and asked for a few icon options plus stacked type in a slab serif with a subtle 3D. **Nothing here replaces the live logo or icon.**

## App icons

![Icons](icons-sheet.png)

Six 1024 × 1024 squares, unrounded (Apple rounds them), in `icons/`: Sunset, Overhead, Teal ring, Night, Cream, Yellow tilted. Each is the game's own kit bucket and starter sticks, path-traced (`../../drums/render.py`, views `i01` to `i05`), then placed on its background with its contact shadow by `icons.py`. `icons/drum-cutout.png` is the transparent drum used in the lockups.

## Stacked lockups

![Lockups](lockups-sheet.png)

BUCKET over BATTLE, both lines set to the same width, in six modern slab serifs, each with a thin outline, a shallow side wall, a soft highlight and shadow:

| # | Style | Face |
|---|---|---|
| 1 | Cream slab | Alfa Slab One, cream on a red side wall |
| 2 | Ink slab | Roboto Slab Black, near-black on teal (cream version for dark grounds) |
| 3 | Sunset slab | Bitter Black, yellow to orange |
| 4 | Teal slab | Podkova ExtraBold, the level's teal |
| 5 | Red slab | Rokkitt Black, bucket red |
| 6 | Two-tone slab | Zilla Slab Bold, coral BUCKET over cream BATTLE |

Each folder: `type.svg` / `type.png` (type alone, outlined), `lockup-vertical.png` (drum over type), `lockup-horizontal.png` (drum beside type), transparent backgrounds. Fonts in `fonts/` with their licences (SIL OFL; Roboto Slab is Apache 2.0).

Rebuild: `python3 -I icons.py <drum renders dir> icons`, then `NODE_PATH=<scratch>/node_modules ARCHIVO=<Archivo ttf> node docs/brand/directions/round-5/lockups.mjs docs/brand/directions/round-5/icons`

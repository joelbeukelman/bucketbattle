# Bucket Battle: drum renders

High-resolution views of the game's own bucket drums, made for the logo and app-icon explorations (`../directions/`). Nothing here changes the game.

**From the game's models** (`renders/`, 2048 px; the lineup is 3072 × 1152):

| # | View | Model |
|---|---|---|
| 01 | Player's pair, studio light | First-person kit bucket (`packages/play/src/battle/Kit.tsx`), level teal and yellow |
| 02 | Kit bucket in red, soft clay light | Same profile, brand red |
| 03 | Icon view, crossed sticks, warm icon sky | Kit bucket + the plain starter sticks |
| 04 | Busker's bucket stack, as in game (faceted) | `buildInstrument` in `packages/characters` |
| 05 | Player's stack, studio light | Same, in the level's teal and yellow |
| 06 | Double bucket on stands | The metal drummer's rig, in brand red |
| 07 | Every paint in the shop | Level teal, yellow, brand red, Bubblegum, Electric, Gold |
| 08 | As played: 16 facets, close up | Kit bucket exactly as the game builds it |

**Remixes** (`remixes/`, 1536 px): the kit bucket's profile with other finishes, proportions and colours, after Joel's note that they needn't be literal: chrome, black lacquer with a white head, tall soft clay, orange jelly plastic, gold trophy, squat two-tone, neon rim, a three-bucket stack, frosted glass.

Each view has a finished PNG and a `-cutout.png` with a transparent background for compositing.

How: `export-drums.ts` writes the game's own geometry to PLY (run from `packages/play`, see its header). `render.py` rebuilds the kit bucket as a smooth lathe from the same profile, loads the rest as exported, and path-traces with Mitsuba 3 (`pip install mitsuba`); `sheet.py` makes the contact sheets. Lighting follows Joel's two references: soft matte clay on pale blue, and a glossy product shot on dark.

Rebuild: `python3 -I render.py <models dir> <out dir> [view ...]` (set `PREVIEW=1` for quick quarter-size tests).

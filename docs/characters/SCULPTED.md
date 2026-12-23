# Sculpted characters (trial, one character)

A second way to build the battle version of a character, measured off the concept art instead of drawn by eye.
Only Bap (`01-rap`) uses it. **Status: waiting for the user to pick a direction before any other character changes.**

Turn it on with `"form": "sculpted"` in the character JSON (the default is `classic`). Code: `packages/characters/src/parts/sculpted.ts`.
The street version still uses the classic builder, so it only picks up Bap's new colours.

## Check it against the art
With `pnpm studio` running: `OUT=<folder> pnpm turnaround 01-rap`. It stacks the art, the model from the same four views, and the two
outlines on top of each other (grey: both, red: art only, blue: model only), and prints the overlap.
`POSES=1` adds a sheet of poses; `DEF=<file.json>` tries a variant without touching the data; `WIDTHS=1` prints widths.
A character needs its figure positions in `tools/turnaround-sheets.ts` first.

| Outline overlap | Front | 3/4 | Side | Back |
|---|---|---|---|---|
| Before | 85% | 82% | 77% | 83% |
| Now | 90% | 88% | 87% | 89% |

9,969 → 10,275 triangles (limit 15,000), still 6 draw calls. Overlap only judges the outline; faces, folds and colour are judged by eye.

## What was wrong
1. **Head**: a rounded box straight above the body. In the art it is a wedge, wide at the brow and small at the chin, set forward on a thin neck.
2. **Face**: eyes, lids, brows, nose and ears were simple shapes set on the surface. In the art the lids are cut across big eyes, under one heavy brow line.
3. **Shoulders and arms**: tubes hung beside the body. In the art the shoulders slope and run into the sleeves in one line, and the volume is all at the cuffs.
4. **Hoodie**: a box. In the art it is narrow at the neck, wide at the hem.
5. **Hands**: short and stubby. In the art they are long, thin and curled.
6. **Legs and shoes**: legs too thick and shoes stacked from layers. The joke is thin legs in huge shoes.
7. **Colour**: washed out next to the art.

## Proportions (shares of standing height)
Chin 0.77, shoulders 0.71, hips 0.40, knees 0.26. Head 0.20 tall without the cap. Hands 0.10. Shoes 0.23 long, 0.11 wide.
Neck and legs are about 0.03 across. These came from one character; measure each one's own art before reusing them.

## Still short of the art
- The chain is duller, with less defined links. Hoodie folds are softer. Shoe side panels are simpler.
- Arms and hands hang slightly closer to the body.
- The art has cooler, more directional light. That is lighting, not modelling, and would touch every scene.
- With arms straight up, a small ball shows at the shoulder.
- A heel dips slightly under the ground in the walk pose; the battle version doesn't walk in the game.

## Applying it to the rest
Only Bap's clothes exist in this form: hoodie, shorts, tube socks, chunky sneakers, backwards cap, twists, chain. Every other outfit part needs
its own sculpted version. Pocket has no concept art to measure.

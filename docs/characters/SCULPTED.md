# Sculpted characters

How the battle version of each musician is built: measured off the concept art instead of drawn by eye.
**Decided 2026-12-23: match the art** (option A; the pushed-further option B was dropped). All seven musicians and Pocket use it.
Characters made in the creator take Pocket's measurements. Saved ones are brought up to date when the game opens (`refit` in `packages/play/src/saves.ts`), so changing Pocket's `measured` changes them too.

- Turn it on with `"form": "sculpted"` in the character JSON.
- `measured` holds the proportions, as shares of standing height (feet to the top of the skull, no hat). Each field is explained in
  `packages/schema/src/character.ts`; the defaults are Bap's. The `body` sliders multiply on top.
- `street` holds body sliders for the street version alone, which still uses the classic builder.
- Code, in `packages/characters/src/parts/`: `sculpted.ts` (head, face, hands, Bap's clothes), `sculpted-wear.ts` (tops, hats, hair,
  trinkets), `sculpted-legs.ts` (trousers, shorts, socks, laced shoes). Kinds nobody in the band wears borrow the classic part.

## Check it against the art
`OUT=<folder> pnpm turnaround [id]`. It stacks the art, the model from the same views, and the two outlines on top of each other
(grey: both, red: art only, blue: model only), and prints the overlap.
`POSES=1` adds a sheet of poses; `DEF=<file.json>` tries a variant without touching the data; `WIDTHS=1` prints widths.
Where each figure stands on its sheet is in `tools/turnaround-sheets.ts`.

Overlap per view, in the order they stand on the sheet:

| | Before | Now | Triangles (limit 15,000 then; see ADR-0019 for the rounder look) |
|---|---|---|---|
| Gallon | 84% 78% 82% 81% | 87% 87% 87% 86% | 9,145 → 8,427 |
| Bap | 85% 82% 77% 83% | 89% 88% 87% 89% | 9,969 → 10,275 |
| Deuce | 74% 75% 80% | 75% 88% 83% | 12,245 → 11,421 |
| Casey | 69% 73% 73% 73% | 75% 81% 80% 81% | 13,568 → 8,381 |
| Dot | 75% 75% 79% 75% | 87% 83% 89% 86% | 8,493 → 8,997 |
| Rudy | 77% 75% 69% 73% | 83% 83% 70% 77% | 7,887 → 7,483 |
| Click | 74% 79% 75% 59% | 78% 86% 80% 76% | 9,759 → 10,477 |
| Pocket | 64% 70% 65% 68% (measurements only) | 87% 84% 88% 86% | 7,236 → 8,110 |

Overlap only judges the outline; faces, folds and colour are judged by eye. The sheets also disagree with themselves:
Gallon's front view has no beanie, Click's headband comes and goes, and Dot's side view grows a cap brim. No model can match every view.

## Measuring a new character
1. Find the ground line and the top of the skull (under the hat) on the clearest front view; that is the height everything is a share of.
2. Read off chin, shoulders, hips, knees, ankles, wrists, eye line, mouth and shoe size. Put them in `measured`.
3. Add the figure positions to the sheet layout, run the tool, and correct by the red and blue.
4. Look at `POSES=1`, then at a real battle: the playing expression adds its own frown, so keep `scowl` low.

## What the art does that the first models didn't
1. **Head**: a wedge set forward on a thin neck, not a box straight above the body.
2. **Face**: lids cut across big eyes, under one heavy brow line. Chin width, eye size and nose differ a lot from one to the next.
3. **Shoulders and arms**: shoulders slope into the sleeves in one line, and the volume is all at the cuffs.
4. **Hands**: long and curled, backs turned forward.
5. **Legs and shoes**: thin legs in huge shoes. Trousers bunch at the knee or on the shoe.
6. **Colour**: deeper than what we had.

## Still short of the art
- Patches, prints and shoe panels are simpler than drawn. Knit, denim and felt have no surface texture yet.
- Ears are rounder than the tall flat ones on Deuce, Casey and Rudy. Rudy's lips are full, like Casey's.
- The art has cooler, more directional light. That is lighting, not modelling, and would touch every scene.
- With arms straight up, a small ball shows at the shoulder.

## Pocket
Measured from the user's turnaround (2026-12-24). Pocket's own pieces, in `sculpted-wear.ts` and `sculpted-legs.ts`: the round afro cut clear of the face,
star tee, turned-up shorts, day pack, headphones facing out and a pencil behind each ear. The pack, shorts and shoe colouring only apply to `role: player`,
so Click's bag and Dot's shorts keep their look.
- `measured` gained `footHeight`, `heel`, `armsOut`, `forehead` and `browGap`; the defaults leave the band as it was.
- Players can wear anything together, so their chain and dreads have fewer sides than the band's. That keeps the heaviest outfit under 15,000.
- The drawing shows one pencil at a time; the model has two, because they are the first pair of sticks.
- `ear`, `smirk`, `handTurn` and `curl` came later the same way. With `armsOut` over 0.05 the arm slopes out in one line, and the sheet shows the game's own hanging arms.
- The hi-tops have a heel counter that sweeps to the sole, an ankle patch and eyelets (`panels` in `sculpted-legs.ts`).
- Neck, shoes, eyes, brows, nose and jaw (`body` in the schema; sliders in the studio, `presets.ts` for players) multiply these measurements in `sculptedDims`.
- Still short: the padded roll round the ankle of the shoes.

## Mouths

- **Everyone has full lips in battle** (user's pick of three concepts, 2026-12-24): a shaded upper lip with a dip in the middle, a lower one that catches the light, teeth and a tongue behind them. The street version keeps a line, because lips don't show at that size.
- The mouth is one surface with a fixed set of facets (`parts/lips.ts`). `setFace` gives it a curve and how far it is open, and it is redrawn in place inside the merged mesh, so it costs no extra draw call.
- The deadpan is a mild frown; the full one is kept for a wince. An open mouth loses the frown and stops short of the chin, and the upper lip lifts where the chin is close (Click).
- `face.lips` (0.6 to 1.4) sets how full they are, `face.mouth` the resting curve.

## Eyes, brows and nose (2026-12-26, ADR-0019)
Pupils fill 80% of the eye (irises 76%), with two catchlights on the same side in both eyes. A lash line runs along the lid's edge and
flicks out at the corner. Brows are soft arches, full by the nose and pointed at the temple. The nose has a round rosy ball at the tip and
two round wings over a narrower bridge.

## Eyelids

The moving upper lid hangs from the resting lid's edge (`hangLid`) and closes downwards; the lower one rises from the bottom of the eye and `setFace` narrows it to the eye's width there. From back to front: white, iris, pupil, lids, brow. Keep at least 0.02 of the eye's radius between them, or they flicker.

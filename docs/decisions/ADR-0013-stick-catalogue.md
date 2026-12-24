# ADR-0013: Drumsticks as data, drawn at three sizes

Status: accepted (2026-12-24)

## Context
The drum shop (ADR-0012) has 18 pairs to sell, and the user wants them seen in battles, on the street and in the creator. The prototype drew
each pair with up to four materials and up to 5,700 triangles a stick. Level 2 has almost no draw calls to spare, and a dressed player has almost
no triangles to spare.

## Decision
- **One catalogue, `assets/data/sticks.json`** (`StickDef` in `packages/schema`): every pair with its price, line, colours, what Tune will sound
  like and what Show will leave in the air. `from` says how you get it: `start`, `fans`, `shop`, `story` or `draft`. Only shop pairs have a price, and there
  is no field that could touch timing or scoring. A `story` pair can't be owned or held: that keeps the Tuesday Sticks locked.
- **A pair on a character is `StickLook`**: a shape and its colours. Characters need nothing from the catalogue, so the studio can draw them too.
- **Three versions of each shape** (`packages/characters/src/sticks`): up close (at most 1,100 triangles a stick), in a character's hands in a battle
  (at most 130) and on the street (at most 48, drawn longer and thicker, or it would be a pixel wide). The two light ones come from one short table
  of outline and colours.
- **Slim, like real ones** (user's review). A plain stick is 26 times as long as it is wide (a real 5A is 28), with a small acorn tip, a long shoulder and a
  maker's print. The novelties keep their idea on a stick you could really play with. The wild part belongs in what they do when played.
- **Never an extra draw call.** Up close, how rough, metallic or lit a facet is sits in the geometry, so wood, steel and neon share one material. In a
  character's hands the sticks are merged into the body.
- **On the street the player carries both sticks in the right hand.** The left keeps the stance the player chose.
- **Colours are free, for plain wood too.** The choice is saved in `purse.sticks`.
- **Pairs are polished in the studio** (`#sticks`): names, prices, colours, thickness and the plan for Tune and Show. A new pair starts as a copy with
  `from: "draft"`, which the game ignores, so nothing half-done can be bought. A new shape still needs code.
- **Sticks may not hide the drums.** `pnpm stick-check` puts every pair in hand and fails if less than 85% of a drumhead keeps its own colour.

## Alternatives
- One model per pair, scaled down: 2 to 6 thousand triangles for something 20 pixels long. Rejected.
- Neon's glass tube: see-through needs a second draw. Left out.

## Consequences
- The player may now use up to 2,750 triangles on the street (ADR-0008 said 2,650), only with the heaviest outfit there is.
- A new pair is an entry in the catalogue, a shape, and a row in the light table. Tests check the limits, and `pnpm stick-sheet` draws them all.
- The band keeps its own plain sticks.

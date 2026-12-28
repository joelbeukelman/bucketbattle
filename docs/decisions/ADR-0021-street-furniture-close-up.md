# ADR-0021: Street furniture close up, and recorded footsteps and sticks
Status: built 2026-12-28 on `claude/polish-city-props`, awaiting the user's look and listen, on a phone too.

User, 2026-12-28: "all of the map elements, like cars, trees, and other city elements. I want another round of fidelity, polish, and detail
to match the characters. Additionally some of the other noises, like the transition stick noises and the walking noise: can we improve and
find higher-fidelity sounds for that?"

## Props
- **Soft shading for every street prop and tree** (`PropKit.soft`, `softenNormals` in `scene/props.ts`), the same rule as the characters
  (ADR-0019): a corner takes the normal of the faces meeting there unless they fold by more than 50°. The street props, trees, roof kit and the
  corners' poles lose `flatShading`. Boxes keep their corners; posts, poles, bins and lumps of leaves turn round. Rooms (RoomKit) are unchanged.
- **Close-up builds** (`scene/fine-props.ts`) for the pieces seen most: cars (glasshouse with windows and pillars, wheels with rims in dark
  arches, bumpers, lights, grille, plates, mirrors, door lines and handles; the taxi's sign and checks), street lamps (cast foot, collars,
  curved arm, rounded head), signals (hoods over the lenses, one lit), hydrants, litter bins, newspaper boxes, benches (curled iron ends),
  planters, and trees (a clumped canopy of soft lumps, a trunk that flares and forks, the pit's iron frame). Edges are cut off (`rbox`,
  `rcyl`, from the rooms' `cut-shapes.ts`) so they read as rounded.
- **Only near the camera** (`scene/street-detail.tsx`). Level 2 was at the triangle budget zoomed out, so the close-up builds can't go
  everywhere. Each block's props are still one mesh; a block swaps to its close-up build when it is at least 16 pixels a metre on screen (back
  below 12), nearest first, and so does each tree. The extra triangles are held to an allowance (36k full, 24k mood, 10k clean) and never
  more than the last frame left under 300k (`frameStats` in `Stats.tsx`). A block's close-up build is made the first time it is wanted,
  off the frame. Far off, nothing changed but the shading.
- Small parts (windows, lights, plates, rims, handles) are `quiet`: they skip the shadow pass (`build().casts`).
- Cost: the close-up builds are 1.5 to 4 times the far ones (a car about 600 triangles, a tree about 700); all of level 2 close up would
  be about 62k more, which the allowance never allows. Soft normals add about 0.15 s to building the props at load on a desktop.

## Sounds
- **Footsteps** are recordings now (Kenney's Impact Sounds, CC0): five takes on hard ground (pavement, road, courts) and five on soft
  ground (parks and gardens: `groundAt` in `packages/world`), in turn, a little louder or softer and higher or lower each step. The old
  noise burst plays until they load.
- **The curtain between places** (`play('go')`) is a drummer's count-in on real sticks (VCSL claves: two hardwood sticks, CC0), quicker
  and louder, then the bucket as the drumhead covers the screen, with a stick on its rim for the crack. The recordings load on the first
  touch of the page.
- `packages/battle/src/foley.ts` plays both; the files are in `samples/` with their sources in its README. They load on the street, not in a
  battle, so the samples test keeps them apart from the drum and band budget (under 200 kB; they are 155 kB).

## Not done
- Fire escapes, awnings, shop windows, the garden and park pieces have soft shading only, no close-up build yet.
- Nobody has looked or listened on a phone. Frame rate and the triangle count on a real phone are unmeasured; `pnpm sweep` and `pnpm soak`
  need a browser and were not run here.

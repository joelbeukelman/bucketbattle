# Visual Principles — the "visual constitution"

Every visual choice should trace to a principle here or a reference in
`docs/references/README.md`. Principles marked **[provisional]** are still
hypotheses waiting for a reference.

Format for each principle: **rule** — why — how to check it.

## World
- **W1 Readable streets at a glance.** Dark, low-saturation asphalt; light raised
  block pads and curbs; lane dashes in pale yellow. Value contrast, not hue, separates
  street from block. (REF-001, REF-002) — check: grayscale screenshot still reads.
- **W2 Musicians pop from the background.** The environment stays muted with
  sparing accents. Musicians and their stage spot carry saturated color plus a
  marker (light pool or icon) at map zoom. (REF-002, REF-003) — check: squint
  test on a phone-size screenshot finds every musician.
  In the city everyone (and their instruments) is drawn at 2× scale; the player is a younger, shorter kid, so they stand just under a
  musician's height. (User decision 2026-12-21; the 1.6× was for the grey-box player, which was modelled taller)
- **W3 Themed blocks split into lots, no visible repetition.** Each block is a
  raised island with one dominant theme (school, shops, houses, court, park…)
  that holds several **lots**, each with its own building or feature
  (REF-006/007). Open blocks (courts, skate parks, gardens, plazas) break up the
  built ones and serve as stages (REF-002/007). Variation comes from a seed:
  color, signage, props. — check: no two adjacent blocks share a theme +
  color variant; each block has ≥ 2 distinct lots.
- **W4 Mood lighting.** Warm low key light, long soft shadows, cool fill;
  emissive windows, neon and signs as accents with mild bloom. Rain/dusk is the
  signature mood; clear daylight (REF-003) is a supported variant. (REF-001, REF-002)
- **W5 Isometric-style fixed camera.** High angle (about 30–35° above the ground),
  looking along a diagonal, narrow-FOV perspective (≈ 20–25°) so the scene
  feels miniature, with pinch to zoom between a close view (REF-001) and an
  overview (REF-002). The player can't rotate it freely in v1. (REF-001, REF-002)
  Two more views, picked with a button (user, 2026-12-24): **bird's-eye**, just above and behind the player, and **first person**. The city view stays the default.
  Down there the haze comes closer, a skyline stands past the edge of the map, the miniature blur is off, and buildings show all four sides.
  Battles are the exception: side by side, then first person, always reached by one unbroken camera move (ADR-0007, user decision 2026-12-22).
- **W6 Flat-shaded low-poly, no busy textures.** World surfaces are colored
  through palettes and vertex colors; painted detail only for graphic
  elements (checker trim, lane lines, signs, murals). Facades may use **one shared
  low-res trim sheet** for windows/brick courses. Detail comes from shape and
  props, not photo textures. Structural refs (REF-006–008) inform layout, not
  fidelity. (REF-001, REF-003, REF-008)
  Street props and trees are shaded soft, like the characters (C7), with a rounded close-up build near the camera (ADR-0021, user 2026-12-28); buildings and the ground stay flat.
- **W7 Miniature post-processing, every effect optional.** Effects in order of
  cost: edge vignette → cloud shadows (projected texture, cheap) → bloom on
  emissives → screen-edge blur (tilt-shift) → subtle CRT/scanline. Each one
  can be switched off; the "clean" preset matches REF-003. (REF-001)
- **W8 Clouds frame the world.** Soft white clouds/fog at the screen edges and
  at the world's boundary. They hide where the world ends and areas still
  loading, and on the full map they mark undiscovered areas. (REF-002) On the
  full-map / district-select screen, a district is shown as a **diorama slab** with
  a soil edge on a neutral background. (REF-006)

- **W9 Handmade vs. machine-made [provisional].** The near-future city (NARRATIVE.md)
  is recognizable but has a layer of AI content: uniform glossy screens and
  ads playing "generated" music, delivery drones, identical chain storefronts. These
  stay **cool, uniform and clean**. Human music and its spaces (stages, street
  art, buskers, the player's performances) are **warm, saturated, imperfect,
  hand-painted**. This reinforces W2. — check: in a screenshot you can tell which
  elements are "human" and which are "AI".

- **W10 Roofs are the main surface.** The camera mostly sees roofs, so roofs get the
  detail: AC units, water tanks, antennas, skylights, rooftop gardens, and
  **readable roof signage** on landmarks (SCHOOL, VINYL). (REF-006/007) — check: at
  overview zoom you can name the school and the music landmarks from the roof alone.
- **W11 Low-rise core, tall edges.** Play areas are 1–5 stories; towers sit at
  district edges/background so they frame the area without hiding streets or
  the player. Anything taller than ~5 stories in front of the player fades out.
  (REF-006/008)
- **W12 Street hierarchy and crossings.** Wide avenues (4 lanes) and narrow
  streets (2 lanes), rectangular NYC-like blocks; crosswalks at every
  intersection, yellow center lines, traffic lights. (REF-007/008)

## Characters
- **C1 Silhouette first.** Each musician is identifiable by silhouette alone:
  headwear + hair + instrument + footwear. (REF-004, REF-005) — check: black-fill render.
- **C2 Two renditions of one character.** Every character exists as a **map
  rendition** (REF-004) and a **hero rendition** (REF-005), with the same outfit,
  palette and silhouette features. See ADR-0002. — check: side-by-side render; you
  can tell who's who.
- **C3 Palette slots over unique textures.** Parts are colored through
  `skin/primary/secondary/accent` (+ `pattern` for plaid/stripes). Keeps the cast
  coherent and files small.
- **C4 Map rendition = chunky + pixel texture.** About 4–4.5 heads tall, blocky
  meshes, oversized sneakers/headwear, small textures (64–128 px) with nearest
  filtering, no smoothing. (REF-004)
- **C5 Hero rendition = lanky soft-shaped teen.** About 6–6.5 heads tall, thin limbs,
  large ears, big dark heavy-lidded eyes, rounded forms, oversized hats
  and shoes, patterns painted into textures. (REF-005, the user's inspiration sheets 2026-12-26)
- **C7 Soft, rounded 3D for every character, keeping the cast's look** (user decision 2026-12-26: "polishing the 3d style
  and moving away from the angular edges", with the inspiration sheets of stylized kids holding sticks). Kids, adults, street people
  and pets alike: smooth shading over the same drawn forms, faces and cheeks that turn in curves, edges that roll over instead of
  breaking. Sharp edges stay only where a real thing has one: a sole, a brim, a cuff, glasses. Colour stays per facet, so prints,
  plaid and stripes keep their lines. Still not glossy plastic and no subsurface skin; matte, like the sheets. Built once in
  `consolidate` (`smoothNormals`), so no builder does it by itself.
  Replaces the 2026-10-29 rule (hard-faceted poly, never smooth). — check: no facets on a face or a sleeve in a battle close-up.
- **C6 Instruments read at every scale.** Instruments (drums, sticks, buckets) are
  slightly oversized compared with real life and use the character's accent color.
  (REF-004, REF-005)

## Finish (the quality bar, REF-009)
All **[provisional]**: our reading of "this is the quality bar" as *level of finish*, not a change of style.
- **F1 One palette drives all light.** Sun, sky, ambient, fog, shadow tint, exposure and bloom come from one
  time-of-day/weather preset, so they always agree. Shadows are tinted (violet/blue), never grey or black. — check: sample a lit and a
  shadowed patch of the same surface; hue shifts, not just value.
- **F2 The hero is always lit.** Player and musician keep a soft fill or rim light in every mood, night included. Extends W2. — check: night shot at phone size.
- **F3 Detail goes where the eye goes.** Spend triangles and props on the hero, the stage corner and roofs (W10); keep
  the rest simple but never blank. Large planes get variation inside W6 (vertex colour, painted marks, worn edges, props), not photo textures. — check: no empty single-colour
  area bigger than about a quarter of the screen.
- **F4 Nothing is frozen.** At rest at least three things move: idle breathing/head turns, cloth, leaves, steam, birds, traffic lights, drifting cloud shadow. — check: two shots 2 s apart differ in ≥ 3 places.
- **F5 Every action answers.** Each input gets a visual and a sound within a frame or two; big moments add
  particles and a small camera move. Feedback lands on the beat in battle. — check: list the inputs, name the response to each.
- **F6 Quality scales, style doesn't.** Bloom, resolution, shadow size and prop density step down by tier and by measured frame
  rate; the lowest tier still looks like the same game. Bloom only on emissives. Extends W7. — check: `clean` vs `full` side by side.

- **F7 Rooms are made like the people in them** (user, 2026-12-25: rooms match the fidelity of the characters and objects). Edges are cut and a little worn, every
  facet strays slightly in value, metal catches the light in patches, shadows gather in violet where things meet the floor, and big walls darken into their corners.
  Shapes come from their outline (a boot, a pot, a cleaver), not from two boxes. All of it is in `RoomKit` (`places/sets/craft.ts`), so no room does it by itself. The Constant's
  showroom is the exception on purpose: `MACHINE_MADE`, everything identical, until somebody tapes a poster over the screen (W9). — check: a character and the counter in one close-up look made by the same hand.
- **F8 No two rooms share a layout** (user, 2026-12-25: rooms different from each other, with more detail). Covered up, words and colours aside, you should still know which room it is: each has one big thing that is only there, its own way of showing what you tap, its own light, floor and side walls. Repeat a prop from another room only if that is the joke.

## UI (HUD, map, studio)
- **U1 Tokens only.** Colors, radii, spacing, type come from `packages/ui` tokens.
- **U2 Thumb-reachable.** Primary controls in the bottom third, ≥ 44 pt targets. The street has no A and B: you tap
  the place or the person you mean, and a button appears only while there is something to press (user, 2026-12-24).
- **U3 Map matches the world.** Map colors are derived from the world's palette.
- **U5 Studio chrome follows the bklmn binary kit** (user decision, 2026-12-21). White page, black
  ink, Geist for names and Geist Mono for everything else, hairlines instead of cards, very large
  section names. Color belongs to the work on stage, never to the chrome. Built in `packages/ui`;
  it applies to the studio, not to the game's HUD.
- **U4 HUD on the edges, world in the middle.** On the street only pause, level, map and radio; sound and views are in the pause menu.
  Everything keeps to `--top`, `--right`, `--bottom` and `--left` (`play.css`), clear of the camera, corners and home bar — check: `pnpm ui-check`.
  Objectives off-screen are shown with an edge arrow in the accent yellow. (REF-002)

- **U6 Game UI is quiet warm glass, lettering is cut card** (user decision, 2026-12-24). A tinted **plate** holds words, dark **wells** are sunk
  into it, a small **pane** sits straight on the picture. Flat: no bevels, no outlines round letters. Cream is the one thing to press, yellow marks
  what is chosen, all other colour belongs to drums, stars and wins. **Bucket Cut**, the wordmark's letters as a font (`pnpm font`), is for titles,
  names and that one button; everything else is in the rounded system face, in normal case. Six text sizes (`--t-note` to `--t-big`), in rem, so they follow
  the phone's text size. Reduced transparency and increased contrast get solid plates. Pictures of people sit on a light `--window`, or dark hair is lost.
  Only cards over a still picture blur what is behind them (F6). — check: no new screen brings its own panel, button, colour or text size.
- **U7 On a roomy screen, people on one half and words on the other.** iPad, an open iPhone Duo, a computer: upright the words take the lower half,
  on its side the right one. Nothing to read or press lies across the middle of the long side, where the Duo folds. Pictures (the map, the notes) may.

## Change log
- 2026-12-28: W6 note: street props and trees soft-shaded, with close-up builds near the camera (ADR-0021).
- 2026-12-26: C7 turned round: soft, rounded 3D instead of hard facets, for the cast, shopkeepers, street people and pets (user, with inspiration images). C5 to match.
- 2026-12-25: F7 added: rooms at the characters' level of finish (user).
- 2026-12-25: F8 added: no two rooms share a layout (user).
- 2026-12-25: U7 added: layouts for iPad and iPhone Duo.
- 2026-12-24: U2, U4 and U6 made quieter for iOS, in the spirit of Monument Valley: no A and B, fewer things on the street, flat cream button, six text sizes, safe areas on every side (user).
- 2026-12-24: U6 added: glass UI in the game's colours, titles in the wordmark's lettering (user, from a reference kit).
- 2026-12-24: W5: bird's-eye and first-person views next to the city view (user).
- 2026-12-22: W5 exception for battles: side by side, then first person (user).
- 2026-12-21: REF-009 added as the quality bar. New Finish section F1–F6 (provisional); C7, W5 and W6 unchanged.
- 2026-12-21: W2: musicians drawn at 2× and the player at 1.6× in the city; default camera 30% closer (user choice).
- 2026-12-21: Proposed under C7 (awaiting user OK): slight brightness change per facet, and a soft front fill light for character close-ups.
- 2026-10-29: C7 clarified: facets are enforced on the 3D model, not the concept art (user choice).
- 2026-10-29: C7 added: hard-faceted poly for all characters (user: "poly not smooth").
- 2026-10-29: initial provisional set.
- 2026-10-29: REF-006–008 added. Revised W3 (lots), W6 (trim sheet), W8 (diorama map); added W10–W12.
- 2026-10-29: W9 added (provisional) from the narrative premise.
- 2026-12-21: U5 added (studio chrome).
- 2026-10-29: REF-001–005 added. Confirmed W1–W4, C1–C3, U2; added W5–W8, C4–C6, U4.

---
name: character-studio
description: Conventions for the Bucket Battle Character & Model Studio — base rig, part slots, palettes, body params, animation preview, CharacterDef/MusicianDef JSON, GLB import validation and export. Use when working in apps/studio or packages/characters, or creating/editing a character, musician, or prop.
---

# Character & Model Studio

## Rules
- Two renditions (ADR-0002): `@map` (REF-004, C4) and `@hero` (REF-005, C5) meshes per part, on
  `rig.humanoid.map.v1` / `rig.humanoid.hero.v1`, which share Mixamo bone names. Parts bind to their rig;
  animations retarget across both. A new rig requires an ADR. Always show map + hero side by side.
- Slots: `head, hair, face, torso, legs, feet, hands, hat, accessory, instrument`.
  Part IDs: `part.<slot>.<name>`.
- Color through palette slots `skin/primary/secondary/accent` (principle C3); parts
  ship with a grayscale/mask texture, not baked colors.
- Saved output is **`CharacterDef` JSON** (source of truth) **plus** an optional
  merged, optimized GLB for the game. The game must be able to assemble from JSON alone.
- Studio viewport uses the **same lighting/material setup as the game** (environment
  data via `@bb/play`, fill light from `packages/engine`) so what you see is what ships.
- Budgets: hero ≤ 16.5k tris, 1024 px atlas; map ≤ 2k tris, 128 px pixel atlas (nearest); ≤ 60 bones.
- **Soft look is made at the merge (C7, ADR-0019).** Builders still draw forms as lofts and plates; `consolidate` gives every part
  soft normals (`smoothNormals`, edges sharper than 58° stay sharp, plates roll over at 80°). Don't add `flatShading`. Paint stays per
  facet, so keep per-facet colour noise tiny: it reads as speckle on a smooth surface. Image-to-3D results keep their smooth normals.
- Canonical silhouettes for the starter six: `docs/characters/ROSTER.md` + REF-005.

## Where the code lives
- Schema: `packages/schema/src/character.ts` (`CharacterDef`, part kind enums). New part kind = add to the enum + a builder branch.
- Builder: `packages/characters/src/` — `rig.ts` (proportions per rendition, Mixamo-named pivots, poses),
  `parts/body.ts` (skin, head, face, hair), `parts/wear.ts` (hats, tops, bottoms, socks, shoes),
  `parts/props.ts` (accessories, instruments), `geometry.ts` (primitives, soft normals, materials).
- **Sculpted form:** `form: "sculpted"` builds the battle version from measurements of the turnaround (`measured` in the JSON). All musicians
  use it; read `docs/characters/SCULPTED.md` before changing one, and check with `pnpm turnaround <id>`. Never invent `measured` values for a
  character without a turnaround (Pocket, players' own): those stay `classic`. `street` holds body sliders for the street version alone.
- **Arms:** `stance` in the JSON sets how a character stands; `arms.ts` solves it from the body and clothes. Check changes with `POSES=1 pnpm turnaround <id>`.
- **Drumming:** `drumming` in the JSON picks a style; rules in `docs/characters/DRUMMING.md`, check with `pnpm drum-film`.
- **Shaping:** draw new forms with `loft(rings)` (cross-sections bottom to top) and `plate()` for flat pieces; `limb` profiles in
  `body.ts` for sleeves and trousers. Patterns are colours per facet (`paint`), not textures. Put anything worn on the chest on
  the cloth with `onTorso` / `stick` / `strap` in `wear.ts`. Gate small detail with `d.hero` so the street version stays light.
- **Draw calls:** part builders add one mesh per part (easy to write); `consolidate.ts` then bakes each part's colour
  into vertex colours and merges everything into one SkinnedMesh per finish (matte / gloss / metal), rigidly
  bound to Mixamo-named `THREE.Bone`s, plus a static mesh for a ground-standing instrument. Result: 4–6 draw calls
  per character (test-enforced ≤ 8). `mat()` returns throwaway colour carriers; never cache or render them. Anything
  added to the model after `consolidate()` won't be merged. `buildCharacter().rig` holds the bones; `applyPose` moves them.
- **Drumming:** `drumming.ts` solves arm angles from where the drum is. A new instrument sets `top` and `spread` in
  `buildInstrument` (playing surface height, stick distance from centre); don't hand-tune arm rotations.
- **Street version (`!d.hero`)** must stay ≤ 2k triangles including drum and sticks (test). Skip what clothes hide, leave out hidden caps,
  use `decal()` for face features and badges.
- **Player:** exactly one character has `role: "player"`; the game draws their street version and walks it with `addStride()` (driven by metres covered).
- GLB export: `src/export.ts`, `pnpm glb [id…]` → `dist/glb/` (not committed).
- Data: `assets/data/characters/<id>.json` (one per character). Tests: `packages/characters/test/`.
- Studio app: `apps/studio` (`pnpm studio` → :5174), pages in `src/{hub,characters,sticks,lessons,maps,environments,play}`, links like
  `#characters-01-rap`. Drafts, undo and saving are shared by every editor (`src/shared/docs.ts`, `DocActions.tsx`). Dev "Save to repo"
  posts to `/__studio/save/<characters|worlds|environments|lessons|sticks>`, which validates and overwrites only the file (for lessons: the line) that already holds that id.
- Sticks (`#sticks-<id>`, ADR-0013): all pairs are in `assets/data/sticks.json`; shapes are in `packages/characters/src/sticks` (`shapes.ts` close up, `light.ts` for the
  battle and street, `parts.ts` names the colours). `from: "draft"` keeps a pair out of the game. Pasted JSON of a new pair goes at the end of the file. Check with `pnpm stick-sheet` and `pnpm stick-check`.
- Lessons (`#lessons`, `#lessons-<character>`, `#lessons-<pattern>`): timing, scoring and sound are in `packages/battle` (`lesson.ts`, `player.ts`). The prompt box needs
  the artifact's `sample` capability; keep it declared.
- Studio chrome is `packages/ui` (principle U5). Reuse its controls; no new colors in the chrome.
- Live link (Artifact): https://claude.ai/artifact/MFTEEDnycEzCvnRYUyRdbe

## Change-by-chat loop (user asks "Rap: bigger ears, thicker chain")
1. Edit `assets/data/characters/<id>.json` (data-only change) or the builder (new shape/kind). Prepend a
   `history` entry: `{ "date": "YYYY-MM-DD", "note": "<what changed, in the user's words>" }`.
2. `pnpm test` (schema + budgets), then with `pnpm studio` running: `OUT=<scratch folder> pnpm studio:shots <name>` and **look at**
   `characters-<id>.png` and `characters-<id>-both.png` next to the concept. Fix until it matches the request.
3. `pnpm studio:publish`, then update the live link: `apps/studio/dist/artifact.html` as `index.html`, plus the files listed in
   `apps/studio/dist/artifact-files.json` that aren't there yet. Remove the previous build's `assets/index-*` files (names are hashed).
   The copy at `/studio/` needs nothing: it is deployed with the game when `main` changes.
4. Commit + push. Tell the user what changed and anything you couldn't match.
- Builder changes affect every character: run shots for all seven, not just the one asked about.
- If the user edited in the live page, they'll paste JSON or describe it; merge into the file, don't overwrite blindly.

## Import (from Blender or generation tools)
Validator must check and report, not silently fix:
scale (height: hero 1.4–1.9 m, map 1.0–1.5 m — teens), Y-up, origin at feet, bone names match
rig, tri count, texture size, material count. Offer one-click fixes where safe
(re-center origin, rescale).

## Done means
Round-trip works (create → save JSON → reload → identical), exported GLB loads in
the game, silhouette check (C1) passes in `visual-review`, `log-progress` run.

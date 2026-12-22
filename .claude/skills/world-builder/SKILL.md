---
name: world-builder
description: Conventions for building the Bucket Battle city — WorldDef/BlockDef data, modular tile kit, instancing, chunking, encounters, and the minimap/full map. Use when adding or changing tiles, blocks, districts, landmarks, musician spawn points, the player controller/camera, or map rendering.
---

# World builder

## Rules
- The world is **data** (`assets/data/worlds/*.json`, schema `packages/schema` `WorldDef`).
  Never hard-code layout in components.
- Grid: block = `blockSize` tiles; tile = 4 m (change only via ADR). Streets are
  derived between blocks — author blocks, not curbs.
- Every tile/prop has an ID `tile.<family>.<name>` / `prop.<family>.<name>` and a
  GLB in `assets/glb/` that snaps to the 4 m grid with origin at base center.
- Render repeated things with `InstancedMesh` (one per tile/prop kind per chunk).
- Generated variation must be **seeded and deterministic** — same seed, same block.
- 3D and map both use `createMapProjection()` from `packages/world`; never duplicate projection math.
- Encounters (`EncounterDef`) live in world data and reference a `MusicianDef` by ID
  (`assets/data/musicians/*.json`), which names the character the game builds there.

## Where the code lives
- Schema: `packages/schema/src/world.ts` (`WorldDef`, `BlockDef`, `LotDef`, `WorldPoint`…)
- Layout (metres, streets, markings, roof props, trees, colliders): `packages/world/src/layout.ts`
- Seeded lot generator (themes → lots): `packages/world/src/generate.ts`
- Map projection (minimap + full map): `packages/world/src/map.ts`
- Level data: `assets/data/worlds/*.json`; tests: `packages/world/test/`
- Facades and street furniture (seeded): `packages/world/src/dressing.ts`; authored props: `props` in the level JSON
- What stands on open lots (yard, court, skate, plaza, garden, park): `packages/world/src/grounds.ts` (yard, skate, court) and `open-lots.ts` (the rest); shapes: `packages/play/src/scene/grounds.ts` and `green-props.ts`, `garden-props.ts`
- Battles use the same place: `packages/play/src/battle/stage-layout.ts`. After moving a musician or tall prop, look at the battle too (the player stands 2.2 m to the musician's right on screen, then 6 m in front; pick a spot that looks good from the street's angle rather than turning it with `battleView`)
- Renderer: `packages/play/src/scene/City.tsx` (instanced); prop shapes `scene/props.ts` (merged: one lit draw per block, one glowing draw for all); wall and shop colours `packages/play/src/palette.ts`
- World materials go through `applyCity()` (`scene/city-material.ts`) so cutaway, clouds and sway agree everywhere
- Light, haze, camera framing, street colours: `assets/data/environments/*.json` (`EnvironmentDef`, ADR-0005), not code
- Level checks: `packages/world/src/check.ts`; editors: `apps/studio/src/{maps,environments}`

## Editing a level
1. Use the studio (`pnpm studio` → Maps, then Save to repo) or edit the JSON. Prefer block-anchored points (`{ "block": [row, col], "offset": [x, z] }`) for
   spawn/encounters so they survive street-width changes.
2. `pnpm test` (validates schema, full lot coverage, spawn/encounters not inside buildings).
3. Studio → Playtest walks the flow with unsaved edits. Then `pnpm dev` + `pnpm shots`, then `visual-review`.

## Adding a new code-built prop
Add the kind to `PropKind` (schema), a case in `buildProp` (`scene/props.ts`), a footprint in `PROP_SOLID` (or `SPAN_SOLID` for things as long as their span) if it blocks walking, then place it.
Fixed camera: only +x, +y and +z faces are ever seen, so put detail there. Reference corner: block [1,1] of `level-01.json`.

## Adding a new tile/prop from Blender
1. Model in Blender per `asset-pipeline` skill → `assets/glb/`.
2. Register it in the city kit (`CityKitDef`, ADR-0003; not built yet, so create it when the first real asset lands).
3. Add a gray-box fallback so worlds load before art exists.
4. Place in a test world; run `visual-review`.

## Done means
Schema validates, test world loads, perf within budget, map shows it correctly, `log-progress` run.

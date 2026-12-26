# Bucket Battle — Architecture Plan

_Status: proposed, v0.1 (2026-10-29). Update in place; record big changes as ADRs._

## 1. Summary

Bucket Battle is a browser-first 3D game built in TypeScript, packaged later as
an iOS app. The player explores a grid of city blocks, encounters street
musicians, and battles them in call-and-response rhythm/melody matching rounds
that scale in length, tempo, and complexity with player level.

We build it in this order:

| Phase | Deliverable | Outcome |
|---|---|---|
| 0 | Repo, tooling, schemas, docs/skills system | Every later step has a home and a convention |
| 1 | **World & Map** | Walkable 3D city grid from data, third-person controller, minimap + full map view, musician spawn points |
| 2 | **Character & Model Studio** | Web tool to assemble, color, pose and export characters/props from modular parts; imports Blender GLBs |
| 3 | Battle prototype | Call-and-response loop, audio timing, scoring, bosses (started 2026-12-22, ADR-0006) |
| 4 | Progression | XP, levels, musician roster & difficulty curve, save data |
| 5 | iOS | Capacitor wrapper, touch controls, haptics, App Store build |

## 2. Stack (recommended)

| Concern | Choice | Why |
|---|---|---|
| Language / build | **TypeScript + Vite**, **pnpm workspaces** | Fast HMR, one repo for game + studio + shared packages |
| 3D | **Three.js** via **React Three Fiber** + **drei** | Largest ecosystem, glTF-native, R3F makes the studio's UI and 3D share a component model |
| Physics / collision | **Rapier** (`@react-three/rapier`) | WASM, fast, works on iOS; mostly used for character capsule vs. buildings |
| State | **Zustand** | Tiny, works inside and outside React (game loop can read it) |
| UI (studio + HUD) | React + CSS variables (design tokens) | Tokens shared with `VISUAL_PRINCIPLES.md` |
| Audio (battle) | **Web Audio** directly | Sample-accurate scheduling; Tone.js wasn't needed; CC0 drum recordings with a synth stand-in (ADR-0006) |
| Schemas | **Zod** | Runtime-validated JSON for worlds, characters, musicians; types for free |
| Asset processing | **glTF-Transform** CLI (meshopt + KTX2) | Shrinks GLBs for mobile |
| Testing | Vitest (logic), Playwright (screenshots / visual review) | |
| iOS | **Capacitor** (WKWebView) | Keeps the web build as the single source; native plugins for haptics, storage, audio session |

Alternative considered: Babylon.js (more batteries-included, heavier); Unity/Godot
(better native perf, but loses the JS/web workflow and the in-browser studio).
Revisit only if WebGL perf on iOS fails the budget in §7. → see `decisions/ADR-0001-stack.md`.

## 3. Repository layout

```
bucketbattle/
├─ apps/
│  ├─ game/            # the playable game (Vite + R3F)
│  └─ studio/          # Studio hub: characters, maps, environments, playtest (Vite + R3F)
├─ packages/
│  ├─ play/            # the playable scene, HUD and state; rendered by game and studio (ADR-0005)
│  ├─ schema/          # Zod schemas + TS types: WorldDef, EnvironmentDef, TileDef, CharacterDef, MusicianDef, BattleConfig
│  ├─ engine/          # shared runtime: asset loader/cache, input, camera rigs, game loop hooks
│  ├─ world/           # grid model, tile kit, block generator, instancing, map projection
│  ├─ characters/      # rig spec, part slots, assembly, materials/palettes, animation retargeting
│  ├─ ui/              # design tokens + shared React components
│  ├─ battle/          # call-and-response rules, boss unlocking, synthesised drums (ADR-0006)
│  └─ audio/           # street mixer: beat clock, each musician's street groove, footsteps (drum sounds come from battle/)
├─ assets/
│  ├─ source/          # .blend files (Git LFS)
│  ├─ glb/             # exported, processed GLBs (Git LFS)
│  └─ data/            # worlds/*.json, environments/*.json, characters/*.json, musicians/*.json
├─ tools/              # CLI scripts: glb optimize, schema validate, thumbnail render
├─ docs/               # architecture, principles, references, ADRs, progress log
└─ .claude/skills/     # Claude's repeatable workflows
```

## 4. Phase 1 — World & Map

### 4.1 Data model
The city is a **grid of blocks**, each block a grid of **tiles** (e.g. 4 m cells).

```ts
WorldDef   { id, name, cityKit: 'kit.nyc', blockSize: [w,d] (tiles), blocks: BlockDef[][], spawn, encounters: EncounterDef[], places: PlaceDef[] (ADR-0014),
             playerInstrument, next? }
BlockDef   { theme: BlockTheme, seed, lots: LotDef[], landmark? }
LotDef     { rect: [x,z,w,d] (tiles), kind: 'building'|'open', buildingId?|featureId?, stories?, roofSign? }
StreetDef  { axis: 'x'|'z', index, class: 'avenue'|'street' }   // avenue 4 lanes, street 2 lanes
TileRef    { tileId: 'tile.road.straight', rot: 0|90|180|270, variant? }
EncounterDef { id, musicianId, position:[x,z], facing, radius, boss?: {wins} }
```

- Roads/sidewalks/intersections are derived from the block grid (streets run
  between blocks), so authors place **blocks**, not every curb.
- Blocks can be hand-authored or generated from a `seed` by `packages/world`
  (facade picks, props, color variation) — deterministic so maps are stable.
- Landmarks (subway entrance, bodega, basketball court) are named tiles used for
  navigation and as musician "stages".
- Blocks are **raised themed islands** with curbs, split into **lots** (W3,
  REF-002/006/007): `school`, `park`, `court`, `skate`, `shops`, `houses`,
  `apartments`, `garden`, `plaza`, `gas`, `cemetery`… A block generator fills lots
  from the theme + seed; authors can pin specific lots (e.g. the school building).
- **Music landmarks** are a landmark category: vinyl shop, music store,
  rehearsal space, record label… They act as stages and story locations, with roof signage (W10).
- Street hierarchy (W12): rectangular blocks, avenues vs. streets, crosswalks and
  signals generated at every intersection. Height zoning (W11): a per-block
  `maxStories`, tall buildings only on edge blocks.
- **Spawn = the player's home**; the **middle school** is the first landmark
  (level 1: the bucket performer on a corner between them, see `docs/NARRATIVE.md`).
  Musicians stand at street corners,
  courts, plazas and stoops (`EncounterDef.position` snaps to sidewalk tiles).
- **Set pieces** span blocks and give the city a shape: river + drawbridge,
  elevated train line, highway overpass. Stored as `SetPieceDef` with a footprint.
- **Cities**: same layout rules everywhere, with a per-city kit for tiles, palette and
  ambience (ADR-0003). First kit: `kit.nyc` (fictional NYC). Later: Tokyo, Dubai, London, Bangkok.

### 4.2 Rendering
- **Modular kit**: road, sidewalk, curb corner, crosswalk, facade segments
  (ground floor + repeatable upper floors + roof cap), props (hydrant, bench,
  lamp, trash can, bus stop). Each a small GLB made in Blender to the kit grid.
- **InstancedMesh** per tile/prop type → draw calls scale with *kinds*, not *counts*.
- **Chunking**: the world is split by block; only blocks within N of the player
  are mounted, far ones swap to a low-detail box LOD, beyond that culled + fog.
- Lighting: one directional "sun" with a tight shadow frustum following the
  player, baked AO in textures, emissive windows/streetlights for evening mood.

### 4.3 Player & camera
- A circle on the ground against static boxes (`resolveCircle`). Controls: one finger walks (tap to go there, hold to steer), two look
  (`scene/gestures.ts`, ADR-0011), WASD (desktop), and one button that appears beside a musician (Battle, Rematch or Replay); tapping them asks too.
- `scene/aim.ts` turns a tap into a spot: the ground, up to a wall, in front of a musician, or towards the sky. `route` (`@bb/world`) finds the way there round buildings.
- **Fixed isometric-style follow camera** (W5): narrow-FOV perspective, high
  angle, smooth follow, pinch/scroll zoom between close (REF-001) and overview
  (REF-002). No collision handling needed, since nothing comes between a camera
  this high and the player. Buildings in front of the player fade/cut away.
- Battle prompt when inside an `EncounterDef.radius`; off-screen musicians/
  objectives get an edge arrow (U4).
- Post-processing stack per W7, behind quality presets (`clean`, `mood`, `full`).
- **Three views** (`scene/views.ts`, pause menu or V; kept in saves): city (above), bird's-eye (above and behind you) and first person.
  In the last two, W/S walk and A/D turn. The view comes round behind you as you walk; two fingers or a right-drag look around, and in the city view slide it.
  `pnpm touch-check` tries the gestures in all three.
  A wall behind you pushes the camera in. `store.low` is on while the camera is among the buildings: it mounts the back walls
  (`WorldLayout.backs`) and skyline, and each block then draws only the sides that can be seen (`setFaces`). `VIEW=bird|eyes pnpm sweep` checks the budget.

### 4.4 Map view
- **Minimap**: 2D canvas/SVG drawn from `WorldDef` (not a second 3D render) —
  cheap, crisp, stylable. Shows player arrow, discovered musicians, landmarks.
- **Full map**: same renderer full-screen with pan/zoom, fog-of-war for
  undiscovered blocks, tap a musician to set a waypoint.
- **District / city select**: each district shown as a 3D **diorama slab**
  (REF-006, W8) using the map renditions at low LOD. It doubles as a
  level-select screen and later as the screen for picking a city.
- A shared `createMapProjection()` in `packages/world` so 3D and map always agree.

### 4.5 Map and environment editors (inside the studio)
_Built 2026-12-21 (ADR-0005)._ The map editor is a top-down plan plus a 3D view: set block
themes, shuffle or pin lots, name landmarks, drag the start point and musicians, change streets.
`checkWorld()` lists anything that would break the level. The environment editor sets light,
haze, camera and street colours. Both save `assets/data/{worlds,environments}/*.json` and use the game's renderer.

## 5. Phase 2 — Character & Model Studio

**Purpose:** produce game-ready characters and props *without* needing a full
Blender round-trip for every variation — and accept Blender work when it exists.

### 5.1 Character system
- **Two renditions per character** (ADR-0002, C2): a chunky pixel-textured
  **map** rendition (REF-004) and a lanky faceted **hero** rendition (REF-005) for
  battle and the studio. One `CharacterDef`; each part has `@map` and `@hero` meshes.
- **Two rigs, shared bone names** (Mixamo-compatible naming) so every
  animation (idle, walk, run, perform loops, win/lose emotes) is authored once and
  retargeted to both.
- **Slot-based parts**, each a skinned GLB bound to that skeleton:
  `head, hair, face, torso, legs, feet, hands, hat, accessory, instrument`.
- **Body params** via morph targets / bone scales: height, build, head size
  (stylized proportions are a principle decision — see VISUAL_PRINCIPLES).
- **Materials** from palette slots (`skin, primary, secondary, accent`) rather
  than unique textures — keeps the art coherent and the files tiny.

```ts
CharacterDef { id, name, baseRig: 'rig.humanoid.v1', body: {height, build, ...},
               parts: { [slot]: { partId, colors: {primary,...} } },
               animations: string[], instrument?: InstrumentId }
MusicianDef  { id, character: CharacterDef|ref, battle: { pass } }   // later: dialogue
```

### 5.2 Studio features (MVP → later)
_Status 2026-10-29: MVP items 1–5 built in `apps/studio` (procedural faceted parts instead of GLB parts for now); GLB export added 2026-12-21; GLB import is next._

**MVP**
1. Viewport with orbit camera, turntable, ground grid, game-matching lighting.
2. Part browser per slot (thumbnails), swap live.
3. Color/palette editor; body sliders.
4. Animation preview (idle/walk/perform) on the assembled character.
5. Save/load `CharacterDef` JSON; **export merged GLB** (GLTFExporter) for the game.
6. **Import GLB** from Blender → validates scale/origin/skeleton, registers as a part or prop.

**Later**
- Prop builder from primitives (kitbash boxes/cylinders with bevel + palette) — the "asset generation" stopgap for things not yet modeled.
- Hookup point for AI mesh/texture generation services (import results through the same validator).
- Thumbnail/sprite-sheet render for UI & map icons.
- Musician editor: attach a CharacterDef to a MusicianDef with tier, instrument, patterns.

### 5.3 Blender ↔ Studio contract
- Export GLB, Y-up, apply transforms, 1 unit = 1 m, origin at feet / base center.
- Naming: `part.<slot>.<name>`, `tile.<family>.<name>`, `prop.<family>.<name>`.
- Skinned parts must use `rig.humanoid.v1` bone names exactly.
- Studio's import validator enforces this and reports problems (details in `.claude/skills/asset-pipeline`).

### 5.4 Asset creation workflow (concept → game)
The references are 2D concept art. The studio is where 2D concept becomes a
game-ready 3D asset:

1. **Concept** (2D): style sheet + per-character **turnarounds** (front, side,
   back, 3/4, ideally T-pose) → `docs/references/` or `assets/concept/`.
2. **Mesh**, using whichever is fastest per asset:
   - **Procedural in the studio**: the faceted low-poly style (C5, W6) is very
     buildable from primitives (boxes/cylinders, then bevel and taper). Best for
     hats, drums, buckets, shoes, props, world tiles.
   - **AI image-to-3D** (Meshy, Tripo, Rodin…) from turnarounds, then cleanup.
     Good for heads and outfits. Output goes through the same import validator.
   - **Blender** for anything hero-critical, and for retopology/cleanup.
3. **Rig**: auto-fit to our rig (Mixamo auto-rig or Blender with our bone-name
   template), so animations are shared.
4. **Studio pass**: import, validate (scale/origin/bones/budget), assign palette
   slots, tune proportions, preview in game lighting, compare side by side
   against the concept sheet (an overlay of the reference image in the viewport).
5. **Map rendition**: generate from the hero version (decimate, block out, bake
   to a 128 px pixel texture), then touch up.
6. **Export**: `CharacterDef` JSON + optimized GLBs → `assets/`.

**About Babylon.js:** its online tools, the Playground (live code editor),
Sandbox (drag-and-drop GLB viewer) and Inspector (live scene debugger), are
excellent and engine-agnostic for checking GLBs. We use them as free utilities
but **keep Three.js/R3F as the runtime** (ADR-0001). Our studio takes the same
ideas into our own pipeline: live tweak panels (leva), a scene inspector, a
reference-image overlay, and one-click export to our data formats.

## 6. Battles (first playable version, ADR-0006)
- What a musician plays is their course in `rudiments/curriculum.json`: the lessons of the tier the level has reached (`WorldDef.tiers`; beating everyone opens the next, `tierReached`), over their band (`backing.json`). `MusicianDef.battle` only holds the pass mark.
- One battle: the first lesson slowly with just the click, then each lesson as a full track with the band (`planBattle`, `battleTrack` in `packages/battle/src/lesson.ts`). The number of rounds is always odd; most rounds wins.
- Any order; `EncounterDef.boss.wins` locks a boss until that many battles on the map are won.
- Walking up to someone flies the camera from the street to side by side, then into first person (ADR-0007). `<Battle>` mounts over the street with both hero models and returns `BattleResult { won, score, rounds }`.
- Later: difficulty from (musician tier, player level), XP, dialogue.
- Audio latency matters most here; iOS needs an audio-session plugin and a calibration screen. Not yet tested on a phone.

## 7. Performance budget (iPhone 12-class, WKWebView, 60 fps target / 30 fps floor)
| Metric | Budget |
|---|---|
| Draw calls on screen | ≤ 150 |
| Triangles on screen | ≤ 300k |
| Character (hero / map) | ≤ 16.5k / ≤ 2k tris, 1 atlas each, ≤ 60 bones (hero was 15k before the softer faces, ADR-0019) |
| Textures | 1024² atlases, KTX2/Basis compressed |
| Shadow maps | 1 × 2048, following player |
| Initial download | ≤ 25 MB, then stream per district |
| JS heap | ≤ 300 MB |

## 8. iOS path
1. Keep everything web-standard (WebGL2, Web Audio, no desktop-only APIs).
2. Add Capacitor in phase 5: `apps/game` builds into `ios/` WKWebView project.
3. Native plugins: Haptics, Preferences/Filesystem (saves), Audio session config, Status bar.
4. Touch controls designed from phase 1 (virtual joystick + tap-to-move) so we
   don't retrofit.
5. Escape hatch: if WebGL perf fails, the data-first design means the world /
   character JSON + GLBs can be loaded by a native engine later.

## 9. Open questions (answer with references)
- ~~Art style~~: flat-shaded low-poly world; two-rendition characters (REF-001–005).
- ~~Camera~~: fixed isometric-style follow camera with zoom (W5).
- ~~City setting~~: fictional, based on NYC first; more cities later (ADR-0003).
- Weather/time: rain/dusk signature mood (W4). Rotate weather/time, or fix it per district?
- ~~Instruments~~: level 1 is buckets; each level brings a new drum type and setting (NARRATIVE.md).
- How futuristic is the city? (W9 is provisional)
- Online features ever (leaderboards, shared characters)? Affects whether we add a backend.

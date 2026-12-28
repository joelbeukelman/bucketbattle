# Bucket Battle — Working Memory

> Read this first every session. Keep it short; details live in `docs/`.

## What we're building
A 3D game where the player walks a city block grid, finds street musicians
(bucket drummers, sax players, beatboxers…), and battles them in back-and-forth
**call-and-response matching** rounds that get longer, faster and more complex as
the player levels up. Premise: in a near future where AI has commodified music,
a kid discovers they can make and perform it themselves (`docs/NARRATIVE.md`).

**Current phase: 0–2 foundations, plus the first of 3 (battles).** World + map view, and the Character & Model
Studio (a stopgap between Blender and asset generation), now a hub with map and environment editors and a playtest. Battles have a
first playable version (`packages/battle`, ADR-0006): any order, with bosses unlocked by wins.

## Where things are
| Need | File |
|---|---|
| System architecture, stack, module boundaries | `docs/ARCHITECTURE.md` |
| Look & feel rules (the "visual constitution") | `docs/VISUAL_PRINCIPLES.md` |
| **Quality bar** (REF-009) and the build loop that gets there | `.claude/skills/quality-bar/SKILL.md` |
| Reference links/screenshots + what we took from each | `docs/references/README.md` |
| Why we chose X over Y | `docs/decisions/ADR-*.md` |
| Story premise, level structure | `docs/NARRATIVE.md` |
| Drum patterns (taps only: no rolls, buzzes or drags) | `docs/RUDIMENTS.md`; data: `assets/data/rudiments/` |
| **The library**: every song, how hard, who plays it in which season, over which band (generated: `pnpm library`); seasons and bosses (ADR-0020) | `docs/LIBRARY.md` |
| Character roster & design briefs; image-gen prompts | `docs/characters/ROSTER.md`; prompts: `prompt-kit.json` → `pnpm prompts` → `PROMPT-MATRIX.md` |
| What happened, session by session; what's next | `docs/PROGRESS.md` |
| Repeatable workflows | `.claude/skills/*/SKILL.md` |
| 3D / art craft skills (`art-*`) and which to use | `.claude/skills/art-department/SKILL.md` |

## Non-negotiables
1. **Data-first.** Worlds, characters and musicians are JSON/TS data validated by
   schemas in `packages/schema`. Renderers read data; tools write data.
2. **One unit = one metre, Y-up, character origin at the feet.** Everywhere.
3. **Mobile budget is the real budget.** Design for an iPhone 12 in a WKWebView
   (see perf budget in ARCHITECTURE.md). Desktop is the easy case.
4. **The game and the studio share code**, never copy it. If the studio needs
   something the game also needs, it goes in a `packages/*` module.
5. **Visual decisions trace back to a reference or a principle.** If a new look
   isn't covered by `VISUAL_PRINCIPLES.md`, propose an addition — don't improvise silently.

## Run
`pnpm install` · `pnpm dev` (game) · `pnpm studio` (studio hub) · `pnpm test` · `pnpm typecheck` · `pnpm soak` (leaks/errors/budget) · `pnpm battle-check` (wins a battle by touch) · `pnpm wireless-check` (the same through headphones that are 280 ms late) · `pnpm stick-check` (every pair of sticks) · `pnpm touch-check` (walking and looking by touch) · `pnpm busk-check` (busks for tips) · `pnpm shop-check` (buys sticks and records, leaves a beat) · `pnpm ui-check` (controls on every screen size, safe areas) · `pnpm wrap-check` (titles and bubbles that wrap badly, every screen size) · `pnpm career-check` (stars, fans, rewards) · `pnpm flow-check` (home, creator, pause, saves) · `pnpm lesson-check` (plays lessons in the studio) · `pnpm timing-check` (every lesson's sound on the beat, metronome heard) · `pnpm room-check` (opens and edits rooms in the studio) · `pnpm radio-check` (tunes the radio) · `pnpm sweep` (budget, whole map zoomed out) · `pnpm fans-shots` / `pnpm extras-shots` (the crowd and the extras close up) · `pnpm shots` / `pnpm studio:shots` (screenshots) · `pnpm turnaround` (character vs its concept art) · `pnpm glb` (export characters) · `pnpm font` (the game's lettering).
Built so far: home screen, character creator, saves and pause (ADR-0008); stars, fans, rewards and corners that wake up (ADR-0009); tips and busking for them (ADR-0012); drumsticks as data (ADR-0013, `assets/data/sticks.json`); a radio with ten stations, six of them bought as records (ADR-0014); Nino's Corner, the first side stop (ADR-0015); every battle round a phrase of its own (ADR-0016); a library of extras with pets, walking the pavements (ADR-0017, `assets/data/extras.json`, studio `#extras`), drawn close up with bodies built like the shopkeepers (ADR-0018), in 35 outfits with a second colour each, and joggers who run (ADR-0026); three views of the street (ADR-0010); a pause menu that shows you first, with your look and drums one tap away (ADR-0025); street props and trees soft-shaded, with close-up builds near the camera, and recorded footsteps and sticks (ADR-0021); three seasons on level 2: all six drummers each season, then a boss (Rook, Cadence, Echo; ADR-0020), every battle climbing in small steps with repeats that lead into the next song (ADR-0024); levels 1 and 2, dressed to the REF-009 bar around the bucket corner (game opens 2 with `?map=level-02`; `packages/play`, shared by game and studio); studio hub with characters, drumsticks, rooms, lessons, maps, environments, playtest — online at https://bucketbattle.binary.bklmn.xyz/studio/, deployed with the game from `main` (its **Send as pull request** button opens Claude Code with the edits filled in), and as an artifact, https://claude.ai/artifact/MFTEEDnycEzCvnRYUyRdbe, updated by hand.
Character change requests follow the loop in `.claude/skills/character-studio/SKILL.md`.

## Session ritual
- **Start:** read `docs/PROGRESS.md` → "Next up" and any open questions.
- **When the user shares a link or screenshot:** run the `add-reference` skill.
- **Building anything the player sees or plays:** follow the `quality-bar` loop: one finished slice, test it yourself, score it.
- **After visual work:** run the `visual-review` skill (screenshot + check against principles).
- **End of a working chunk:** run the `log-progress` skill. Record decisions as ADRs.
- **3D, asset or rendering work:** check `art-department` for the matching `art-*` skill. Project rules outrank them.
- **Third-party skills** are added only after review, with a `SOURCE.md` (process in `art-department`).

## Conventions
- TypeScript strict, ES modules, pnpm workspaces.
- File names `kebab-case.ts`; React components `PascalCase.tsx`.
- Asset IDs: `<kind>.<family>.<name>` e.g. `tile.road.straight`, `part.torso.hoodie`.
- Commit messages: imperative, scoped — `world: add corner tile`, `studio: color picker for parts`.

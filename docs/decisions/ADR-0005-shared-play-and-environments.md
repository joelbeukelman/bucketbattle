# ADR-0005: The studio plays the real game; light and camera are environment data

- Status: Accepted
- Date: 2026-12-21

## Context
The studio is becoming a hub: characters, maps, environments, and a way to test the
gameplay flow (user ask). The game's scene lived in `apps/game`, so the studio could
only have copied it (against non-negotiable 4). Light, fog, camera and street colours
were constants, so there was no "play environment" to edit.

## Decision
- `packages/play` (`@bb/play`) holds the whole playable scene, HUD and state.
  `apps/game` only loads data and renders `<Game>`; the studio renders the same
  `<Game>`, `<City>` and `drawMap()` with unsaved edits. No iframe, no second renderer.
- New data type `EnvironmentDef` (`assets/data/environments/*.json`): light, atmosphere,
  camera framing and street surfaces, plus a home map and focus for previews.
  `WorldDef.environment` names the one a map ships with. Any map can be tried in any environment.
- `checkWorld()` in `packages/world` reports what would break a level (unreachable
  musician, overlapping lots), used by the map editor, the playtest and the tests.
- Studio pages are plain `#section-id` links, so any map, environment or character
  can be linked to, and work inside the hosted page.

## Consequences
- One place to change the look of the game; `env.city.day` holds the look shipped before.
- Battle, when it comes, mounts inside `@bb/play` and shows up in the playtest for free.
- `@bb/play` must not import from an app, and must size itself from its own box, not the window.

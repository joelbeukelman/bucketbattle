# Bucket Battle

A 3D street-music battle game. Walk a city block grid, find street musicians,
battle them in call-and-response rounds. Start with `CLAUDE.md` and `docs/`.

## Run it
```bash
pnpm install
pnpm dev          # game: http://localhost:5173 (also reachable from a phone on the same Wi-Fi)
pnpm studio       # Character Workshop: http://localhost:5174
```

**Controls:** WASD / arrows to walk (Shift to run), click or tap to walk to a spot,
scroll or pinch to zoom, **A** / E / Space to interact, **B** / M to open the map.
The button under the sound switch (or V) changes the view: city, bird's-eye behind you, first person.
One finger walks: tap to go somewhere, hold to steer. Two fingers (or a right-drag) look around, or slide the city from above.
In the last two views A/D or left/right turn you.

## Other commands
```bash
pnpm test             # world generation, schema, collision, map projection
pnpm typecheck
pnpm build
pnpm touch-check      # with `pnpm dev` running: walking and looking by touch, in all three views
pnpm career-check     # with `pnpm dev` running: stars, practice, fans and rewards, on three screens
pnpm flow-check       # with `pnpm dev` running: home, character creator, saves and pause, by tapping through them
pnpm shots            # with `pnpm dev` running: screenshots → docs/progress/<date>/
```

## On an iPhone
Needs a Mac with Xcode 26 or later. The app is the same web build, wrapped by Capacitor (`apps/game/ios`).
```bash
pnpm install
pnpm ios              # builds the game, copies it into the app and opens Xcode
```
In Xcode: App target, Signing & Capabilities, pick your team (once), choose your phone, press Run.
After changing the game, run `pnpm ios:sync` and press Run again. `pnpm ios:art` redraws the icon and launch screen.
The app isn't behind the sign-in lock: whoever has it can play.

## Who can open it

The deployed game is private: `middleware.js` sends signed-out visitors to
binary.bklmn.xyz to sign in, then back. It's a copy of `lock/middleware.js` in the hub's repo
(`bklmn.binary`), so change it there first. Local dev has no lock.

## Layout
| Path | What |
|---|---|
| `apps/game` | The game (Vite + React Three Fiber) |
| `apps/studio` | Character Workshop: live faceted models, controls, concept reference |
| `packages/characters` | CharacterDef → hard-faceted rigged model (hero + map renditions) |
| `packages/engine` | Shared look settings (lighting) for game and studio |
| `assets/data/characters` | One JSON per character |
| `packages/schema` | Zod schemas: `WorldDef`, blocks, lots, encounters |
| `packages/world` | World layout, seeded block generator, collision, map projection |
| `assets/data/worlds` | World data: `level-01.json` is the bucket-corner level |
| `tools` | Screenshot / review scripts |
| `docs` | Architecture, visual principles, references, decisions, progress |

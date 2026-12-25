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
pnpm busk-check       # with `pnpm dev` running: busks on a won corner, checks the tips and the save
pnpm shop-check       # with `pnpm dev` running: goes into every shop, buys sticks and a record, leaves a beat, checks the save
pnpm ui-check         # with `pnpm dev` running: every control on nine screen sizes, inside its safe area
pnpm career-check     # with `pnpm dev` running: stars, practice, fans and rewards, on three screens
pnpm flow-check       # with `pnpm dev` running: home, character creator, saves and pause, by tapping through them
pnpm shots            # with `pnpm dev` running: screenshots → docs/progress/<date>/
```

## Who can open it

The deployed game is private: `middleware.js` sends signed-out visitors to
binary.bklmn.xyz to sign in, then back. It's a copy of `lock/middleware.js` in the hub's repo
(`bklmn.binary`), so change it there first. Local dev has no lock.

## Layout
| Path | What |
|---|---|
| `apps/game` | The game (Vite + React Three Fiber) |
| `apps/studio` | The studio: edit characters, sticks, lessons, maps and light. Online at https://bucketbattle.binary.bklmn.xyz/studio/ (sign in on the hub), deployed with the game |
| `packages/characters` | CharacterDef → hard-faceted rigged model (hero + map renditions) |
| `packages/engine` | Shared look settings (lighting) for game and studio |
| `assets/data/characters` | One JSON per character |
| `packages/schema` | Zod schemas: `WorldDef`, blocks, lots, encounters |
| `packages/world` | World layout, seeded block generator, collision, map projection |
| `assets/data/worlds` | World data: `level-01.json` is the bucket-corner level |
| `tools` | Screenshot / review scripts |
| `docs` | Architecture, visual principles, references, decisions, progress |

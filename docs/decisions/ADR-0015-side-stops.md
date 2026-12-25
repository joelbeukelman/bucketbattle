# ADR-0015: Side stops
Status: first one built 2026-12-25, awaiting user review.

A place between battles where you do something small with a beat. The user's doc "Bucket Battle side stops" (claude.ai) describes fourteen. Nino's Corner, its number 1, is the first here.

## Rules
From that doc: under 30 seconds, taps only, no score and no losing, ten tips once, and something on the street is different afterwards.

## Nino's Corner
- On the south-east corner of the shops block, in level 1 and level 2: a few steps along from the record shop. The room is drawn from the user's photo of a bodega.
- Nino unplugged the speaker and now it is too quiet. He knocks on beats 1 and 3; you put three things from the shelves in the gaps. Any three will do.
- "Leave it on" pays ten tips the first time. From then on your beat plays at the door as you pass, below any drummer you can hear, and the speaker inside is gone. Come back and change it whenever you like.
- No radio inside: that is the point.

## How
- `assets/data/stops.json` (`StopDef`) holds the beat, the things and every line spoken. **The story is loose** (user, 2026-12-25): change the words there, not in code. Nothing in the game explains Constant or the Tuesday Line yet.
- `purse.stops` holds the beat left at each stop. Being there means it has paid.
- Sounds are synthesised in `StreetAudio` (`make`), and go round on the street's clock (`setLoop`), so what moves on screen follows the sound.
- `places/stop.ts` has the rules, `CornerStore.tsx` the screen, `CornerRoom.tsx` the room, `DoorLoop.tsx` the beat at the door.

## Open
- Do people speak in short lines? Nino does, in the card. The doc leaves this to the user.
- Nino's name has not been checked against real shops, and there is no drawing of him yet.

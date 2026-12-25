# ADR-0015: Side stops
Status: six built 2026-12-25; Nino's Corner merged, the other five awaiting user review.

A place between battles where you do something small with a beat. The user's doc "Bucket Battle side stops" (claude.ai) describes fourteen. Nino's Corner, its number 1, came first.

## Rules
From that doc: under 30 seconds, taps only, no score and no losing, ten tips once, and something on the street is different afterwards.

## Nino's Corner
- On the south-east corner of the shops block, in level 1 and level 2: a few steps along from the record shop. The room is drawn from the user's photo of a bodega.
- Nino unplugged the speaker and now it is too quiet. He knocks on beats 1 and 3; you put three things from the shelves in the gaps. Any three will do.
- "Leave it on" pays ten tips the first time. From then on your beat plays at the door as you pass, below any drummer you can hear, and the speaker inside is gone. Come back and change it whenever you like.
- No radio inside: that is the point.

## Four ways to play
Each stop picks one in `stops.json` (`play`); one screen serves them all (`StopRoom.tsx`).

| `play` | What you do | Where |
|---|---|---|
| `build` | somebody knocks, you fill the gaps with anything | Nino's Corner, The Majestic |
| `hold` | keep one thing going, steadily, until it carries on by itself under the next | Spin Cycle, Marlow's Barbershop, Bold Type, Band room, The Glasshouse |
| `answer` | hear a short phrase, tap it back; the last one stays on | Heel & Toe, Board & Broth, Extra Life, Second Wind |
| `quiet` | everything is on; take things out until it breathes | The Constant's showroom, Glow & Co. |

- Holding still counts if you are early or late, as long as you are even: a phone's delay is the same every time. Answers are judged by order and spacing, at whatever speed you choose.
- After a slip they laugh and play it again. There is nothing to lose.

## The rooms
| Place | Who | Where | Afterwards |
|---|---|---|---|
| Spin Cycle | Teo | VINYL block | the two machines stay in step, suds drift about |
| Marlow's Barbershop | Marlow | VINYL block | the pole turns in time. Not in the user's doc: name, person and photo with one face missing are ours |
| Heel & Toe | Mr. Abara | MUSIC block | tap shoes dance on their shelf |
| Board & Broth | Inez | MUSIC block | Tuesday's pot is on the counter |
| The Constant | Wren | among the towers | a hand-painted poster is taped over the screen |
| The Majestic | Winston | the old theater, orange block | the painted sea rolls, the moon comes on |
| Band room | Ms. Field | the school | notes dance over the blackboard |
| The Glasshouse | Ama | the garden's greenhouse | the sunflower opens |
| Extra Life | Juno | arcade, level 2's corner block | the visitors jump, the top score is "Tuesday" |
| Second Wind | Dolores | thrift shop, same block | the parade jacket keeps time |
| Glow & Co. | Rae | neon workshop, same block | the dead TUES sign lights |
| Bold Type | Sal | print shop, same block | the paper prints in every ink |

All are in level 1 and level 2, except the last four, which are only in level 2. The user's doc warns that more stops make drummers harder to spot, so the second seven are on the edges of the map or in places that were already there.

## How
- `assets/data/stops.json` (`StopDef`) holds the play, the beat, the things and every line spoken. **The story is loose** (user, 2026-12-25): change the words there, not in code. Nothing in the game explains Constant or the Tuesday Line yet.
- `purse.stops` holds the beat left at each stop. Being there means it has paid.
- Sounds are synthesised (`THINGS` in `packages/audio/src/street.ts`) and go round on the street's clock (`setLoop`), so what moves follows the sound. Each time they come out a little different, except the Constant's, which never vary.
- `places/stop.ts` has the rules, `places/sets/` the rooms: one file each, with its furniture, the things you play and what moves. `sets/craft.ts` gives them their finish (F7). `DoorLoop.tsx` is the beat at the door.
- **Every room has a shape of its own** (user, 2026-12-25). A set gives its own `plan` (`planOf`: where the things hang, how big and how far out, where people stand, where you look from, for a tall and a wide screen), its own `light` and its own floor. There is no shared counter or shelf board: Spin Cycle is a wall of machines and an ironing board, Marlow's a chair between round mirrors, Heel & Toe a den of pigeonholes with lit arches, Board & Broth a bar in front of an open kitchen, the Constant a ring of speakers in an empty white tunnel. Extra Life is one machine as big as the wall, Second Wind a wall of clothes by colour, Bold Type a river of paper over wheels, Glow & Co. dark brick lit by its stock, the Majestic a stage seen from the stalls, the band room a stave with things for notes, the Glasshouse iron, sky and hanging baskets. Nino's keeps the shelves and the counter.
- **A new stop** is an entry in `stops.json`, a file in `sets/`, a shopkeeper in `assets/data/characters`, a front in `shop-props.ts` with its `FRONTS` line in `packages/world/src/dressing.ts`, a marker in `hud/draw-map.ts`, and a lot and a place in the level. If it plays one of the four ways, no other code.
- `pnpm shop-check` with `stops` plays every one of them by touch, `look` photographs them on ten screens.

## Open
- Do people speak in short lines? Nino does, in the card. The doc leaves this to the user.
- None of the names has been checked against real shops, and there are no drawings of these people yet.
- The sounds have not been judged by ear, nor played on a real phone.

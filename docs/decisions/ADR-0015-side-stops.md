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

## Thirteen ways to play
Each stop picks one in `stops.json` (`play`). No two places share one.

| `play` | What you do | Where |
|---|---|---|
| `build` | somebody knocks, you fill the gaps with anything | Nino's Corner |
| `quiet` | everything is on; take things out until it breathes | The Constant's showroom |
| `march` | an arcade game: visitors march down three lanes on the beat, hit each as it lands; three lives, quicker every wave, a best score to come back for | Extra Life |
| `steps` | two shoes, two thumbs: three stickings, ending on the paradiddle, then as fast as you can | Heel & Toe |
| `layer` | a bar goes round while you add to it in three inks; what you play is printed as a poster | Bold Type |
| `conduct` | draw down, out, up with a finger: the band goes as fast as your hand; keep it even, push it on, let it die away | Band room |
| `trace` | the signs are dark: follow the glass of one and the light follows you; each lit sign joins the beat | Glow & Co. |
| `scratch` | a zip like a record: hear three rhythms, do them back, then play over a beat | Second Wind |
| `drip` | four leaks at four speeds: what you stand under each is the beat; find two she hums, then your own | The Glasshouse |
| `film` | a silent film: a ring closes on each thing in it when it needs a noise; one reel shows you which, one does not | The Majestic |
| `chop` | vegetables ride past a big knife, a small one and into the pot: cut on the marks, then the lid | Board & Broth |
| `trim` | choose a cut, comb down, snip up, wet it: any speed, evenly, and the haircut comes out | Marlow's Barbershop |
| `lock` | drums drift against one that is right: push them round or kick them on the thump until they stay together | Spin Cycle |

**Every place gets a game of its own** (user, 2026-12-25: the stores "look very derivative"). The two that several places shared, `hold` and `answer`, are gone. A new one is a kind in `StopDef`, its rules as plain functions next to `stop.ts` (`march.ts`, `dance.ts`, `poster.ts`), and a screen that uses `Stand`.

- The film and the board do run on their own clock. A tap counts within 0.22 seconds either way, and seven in ten is enough (`cues.ts`).
- At Marlow's an uneven stroke does not take; nothing is lost and you can stop to look. In Spin Cycle no drum can drift into step by itself for long enough to count (`spin.ts`, tested).
- After a slip they laugh and play it again. There is nothing to lose.
- Only the arcade keeps score. A score under its goal is not saved, so you are paid for the goal, once. A button that hits nothing sticks for a moment, so hitting all three gets you nowhere.
- Heel & Toe never plays a track to chase: each tap is judged from the one before it, and a tick follows your feet.
- Bold Type puts a tap on the nearest of 16 steps. The mark sounds under your finger, and joins the loop from the next time round.
- Where you drag (`Stand`'s `drag`), a tap and a key do the same: the next beat, the next bend, one whole pull, or pick two pots to swap them.
- The band room and the zip never play a track to chase either. A stroke counts from the moment your hand turns round, not from where it ends.
- Whatever is played also has keys: `1` to `9`, and for two things `F` and `J`, for three the arrows.

## The rooms
| Place | Who | Where | Afterwards |
|---|---|---|---|
| Spin Cycle | Teo | VINYL block | the two machines stay in step, suds drift about |
| Marlow's Barbershop | Marlow | VINYL block | the pole turns in time. Not in the user's doc: name, person and photo with one face missing are ours |
| Heel & Toe | Mr. Abara | MUSIC block | tap shoes dance on their shelf; you and he tap along with the shoes |
| Board & Broth | Inez | MUSIC block | Tuesday's pot is on the counter |
| The Constant | Wren | among the towers | a hand-painted poster is taped over the screen |
| The Majestic | Winston | the old theater, orange block | the painted sea rolls, the moon comes on |
| Band room | Ms. Field | the school | notes dance over the blackboard |
| The Glasshouse | Ama | the garden's greenhouse | the sunflower opens |
| Extra Life | Juno | arcade, level 2's corner block | your best is on the machine, under Tuesday's |
| Second Wind | Dolores | thrift shop, same block | the parade jacket keeps time |
| Glow & Co. | Rae | neon workshop, same block | the dead TUES sign lights |
| Bold Type | Sal | print shop, same block | your poster runs through the press |

All are in level 1 and level 2, except the last four, which are only in level 2. The user's doc warns that more stops make drummers harder to spot, so the second seven are on the edges of the map or in places that were already there.

## How
- `assets/data/stops.json` (`StopDef`) holds the play, the beat, the things and every line spoken. **The story is loose** (user, 2026-12-25): change the words there, not in code. Nothing in the game explains Constant or the Tuesday Line yet.
- `purse.stops` holds the beat left at each stop; at Extra Life the best score, at Heel & Toe the best speed, at Bold Type a row of ones and noughts an ink, at Marlow's the cut. Being there means it has paid.
- Sounds are synthesised (`THINGS` in `packages/audio/src/street.ts`) and go round on the street's clock (`setLoop`), so what moves follows the sound. Each time they come out a little different, except the Constant's, which never vary.
- `Stand.tsx` is what every stop shares, `StopRoom.tsx` the two smallest plays, and each other one has a `…Game.tsx`. `useRun.ts` is a clock that stops when the game is paused. A room with a `close` view goes in close while you play.
- `places/stop.ts` has the rules, `places/sets/` the rooms: one file each, with its furniture, the things you play and what moves. `sets/craft.ts` gives them their finish (F7). `DoorLoop.tsx` is the beat at the door.
- **Every room has a shape of its own** (user, 2026-12-25). A set gives its own `plan` (`planOf`: where the things hang, how big and how far out, where people stand, where you look from, for a tall and a wide screen), its own `light` and its own floor. There is no shared counter or shelf board: Spin Cycle is a wall of machines and an ironing board, Marlow's a chair between round mirrors, Heel & Toe a den of pigeonholes with lit arches, Board & Broth a bar in front of an open kitchen, the Constant a ring of speakers in an empty white tunnel. Extra Life is one machine as big as the wall, Second Wind a wall of clothes by colour, Bold Type a river of paper over wheels, Glow & Co. dark brick lit by its stock, the Majestic a stage seen from the stalls, the band room a stave with things for notes, the Glasshouse iron, sky and hanging baskets. Nino's keeps the shelves and the counter.
- **A new stop** is an entry in `stops.json`, a file in `sets/`, a shopkeeper in `assets/data/characters`, a front in `shop-props.ts` with its `FRONTS` line in `packages/world/src/dressing.ts`, a marker in `hud/draw-map.ts`, and a lot and a place in the level. If it plays one of the ways above, no other code.
- **Rooms in the studio** (`#rooms`) opens any room without the street and edits its entry in `stops.json`: words, beat, tips and the names of things. It is the game's own room (`RoomView`), and edits reach it, and the playtest, through `PlacedPlace.stop`. How a room looks stays in code.
- `pnpm shop-check` with `stops` plays every one of them by touch, `look` photographs them on ten screens.

## Open
- Do people speak in short lines? Nino does, in the card. The doc leaves this to the user.
- None of the names has been checked against real shops, and there are no drawings of these people yet.
- The sounds have not been judged by ear, nor played on a real phone.

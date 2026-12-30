# Starter Roster — six middle-school drummers

**Level 1 opener:** the corner bucket performer between home and school (see
`docs/NARRATIVE.md`). First pass: patched beanie, mustard patch-covered bomber, camo cargos (`char-00-busker-turnaround.jpg`).

**Canonical looks** now come from the accepted turnaround images (see `docs/references/README.md` → Character sheets)
and the descriptions in `prompt-kit.json`. This table is the design intent; the images win where they differ.

Design brief for the first six musicians. Silhouettes come from REF-005 (hero)
and are simplified per REF-004 (map). Names are placeholders. Once
`packages/schema` exists, each becomes a `CharacterDef` + `MusicianDef` in
`assets/data/`.

| # | Genre | Silhouette hooks (C1) | Palette (primary / secondary / accent) | Drum | Battle flavor (later) |
|---|---|---|---|---|---|
| 1 | **Rap** | backward snapback, gold chain, oversized hoodie with orange patterned cuffs, shorts + striped tube socks, chunky yellow sneakers | slate blue / orange / gold | short snare at the waist (bucket variant?) | boom-bap groove, syncopated snare/kick |
| 2 | **Metal** | very long straight black hair, black beanie, square sunglasses, black graphic tee, ripped teal jeans, wristbands | black / denim / hot multicolor graphic | sticks only, then a double-bucket "kit" | fast 16ths, double-kick bursts |
| 3 | **Country** | cowboy hat, red plaid shirt, rolled jeans, boots | red plaid / denim / mustard | snare on a strap | train beat, shuffles |
| 4 | **Jazz** | purple knit beanie, two long braids, white tee, suspenders, cuffed shorts, striped socks, suede boots | white / black / purple | brushes + snare | swing ride patterns, ghost notes |
| 5 | **Marching** | very tall tipped-back black shako with an orange and red crest, gold fringed epaulettes, green coat, white sash, bright green cuffs, goatee | forest green / black / gold, bright green cuffs | big slung marching snare | rudiments: flams, rolls, paradiddles |
| 6 | **K-pop** | white headband, messy curls, 90s colorblock jacket, backpack, hi-tops | teal / pink / yellow | sticks + practice pad, choreographed stick tricks | tight, quantized pop patterns with call-and-response breaks |

## Names
_Chosen by Claude at the user's request ("Name them all", 2026-12-21). File IDs keep the genre (`01-rap`)._

| ID | Name | Why |
|---|---|---|
| `00-busker` | **Gallon** | the five-gallon bucket, the street drummer's first drum |
| `01-rap` | **Bap** | the snare in boom-bap |
| `02-metal` | **Deuce** | two buckets, double-bass style |
| `03-country` | **Casey** | the train beat, by way of railroad legend Casey Jones |
| `04-jazz` | **Dot** | the dotted note that makes a rhythm swing |
| `05-marching` | **Rudy** | rudiments: flams, rolls, paradiddles |
| `06-kpop` | **Click** | the click track: never a hair off time |
| `07-kid` | **Pocket** | "in the pocket": when the timing locks in. Also the smallest, with the backpack |

"Tap" was ruled out for the kid: the game's prompt already says "Tap A to battle".

## Pocket, the kid (player)
_Designed by Claude, approved by the user (2026-12-21). Data: `07-kid.json`, `role: "player"`._

The youngest and smallest in the cast, on the way to school with music in their head and no drum yet.
- **Pencils in the afro**: the silhouette hook (C1). They tap on everything; the pencils are their first pair of sticks.
- **Headphones off the ears, round the neck**: cool white and pale blue, the one machine-made thing they own (W9). They have stopped listening and started hearing.
- **Hand-cut yellow burst** on a cream and coral baseball tee: handmade, imperfect, loud.
- **Teal backpack, striped socks and high-tops**: teal is the player colour on the map, and the backpack is what you see while walking away from the camera.
- **Face**: eyes wide open and a small smile, where everyone they battle is half-lidded and deadpan.
- **No instrument** until the bucket corner. Gender is left open (they/them).

## The season bosses (ADR-0020, user pick 2026-12-27)
First designs, made in data with no concept art yet. Each borrows the body measurements of a sculpted drummer until it has a turnaround of its own.
- **Rook** (`23-rook`, season 1): leads a rival bucket crew and wears the crown of the corner. Maroon bomber, gold chain, gold and maroon bucket stack. Body from Gallon.
- **Cadence** (`24-cadence`, season 2): captain of the school drumline, white and gold where Rudy wears green. Shako, medal, sash, blue marching snare. Body from Casey.
- **Echo** (`25-echo`, season 3, the final boss): the city's machine music with a face. Pale blue-grey skin, silver buzz cut, cyan glasses, a chrome double bucket. Body from Click.

## Open
- ~~Buckets vs. drums~~: answered. Level 1 is a **bucket street performer** on a
  corner (separate from the six kids; age and look TBD). Each later level brings a new drum
  type and setting, so the six kids' drums above stand, and each kid becomes a
  level with its own instrument and stage.
- Map each kid to a level order + stage (court, subway, rooftop, school band room…).
- More views per character (front, side, back, 3/4, T-pose) would help both
  modeling and AI image-to-3D. See ARCHITECTURE §5.4.

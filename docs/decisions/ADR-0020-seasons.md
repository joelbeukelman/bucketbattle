# ADR-0020: Three seasons, three bosses
Status: first version merged 2026-12-27 (PR 61); revised the same day on the user's correction (below), awaiting review.

## New songs for every season (user, 2026-12-27)
"I want to generate new songs for each season so they're different songs. It could also maintain the same theme." The 31 lessons that borrowed
another pattern's band now have their own, so every battle song has a band written for it and none plays in two seasons (test). Each drummer
keeps their instruments and changes key and chords from season to season: Deuce E, G then D minor; Casey A, D then E; Bap F, G then B minor;
Click C, E then A; Dot A# then D#; Rook D minor street funk; Cadence an A# march; Echo F# minor synths. Written as our own loops, not Suno: the
plan had 6 downloads left this month, Suno tracks can't follow the game's tempo changes, and every take so far had drums.

## Revised (user, 2026-12-27)
"I want there to be all six players for the first boss and then having to go through all the same six players at an increased level
for a second boss and then a third time as well." Bosses: the three Claude suggested ("Suggested three").
- **All six every season,** three songs each, in any order: Deuce, Casey, Bap, Click, Rudy and Dot. Click and Dot got seven new grooves
  between them (Paradiddle Walk, Hit and Diddle, Reverse Paradiddle, Triplet Steps, Comping, Hemiola, Swing Fill); Rudy uses nine of his flams.
- **Three new bosses,** one a season, opening after all six: **Rook** (rival bucket crew leader), **Cadence** (drumline captain), **Echo** (an AI
  performer, the final boss). Four songs each, ten of them new; Cadence also takes Parade Cadence and the Flam Paradiddle-Diddle. Characters in
  `assets/data/characters/23..25`, roster in `docs/characters/ROSTER.md`. They borrow the body measurements of Gallon, Casey and Click until
  they have turnarounds. On the map: Rook on the apartments' east pavement, Cadence by the school, Echo at the towers.
- **No encores left:** every taps-only pattern now has a battle.
- **Economy for 22 battles:** fans per star 20, tips per star 15, level 2 asks for 44 stars of 66.
- A test now also holds Echo to being the hardest battle in the game.

ADR-0023 (2026-12-28) reorders Rudy, Dot, Casey and Echo so every battle climbs in small steps, and rebuilds Gallon's corner.

The rest of this record is the first version: what still holds is the season mechanics (tiers per encounter, retired bosses, borrowed songs,
`difficultyOf`, the library index). Who plays what is in `docs/LIBRARY.md`.

## First version

## Request (user, 2026-12-27)
"Currently when you play through a player, the exercises get progressively harder in one session. You beat them and then you beat all
the players and have won the level. I want to have different seasons of complexity so you play through the first three songs and beat
the person and then beat a boss. Then I want you to have to go back to those people to play them again with more complex patterns. We
should probably have three different tiers and three bosses for the full game. Create an index of our library. Look at the rudiments
and complexities and create a bunch of other songs and grooves that can be played with the songs we have."

## Before
Level 2 had five tiers. All six drummers battled in every tier with one or two lessons each; Rudy opened after 3 wins and Dot after 5,
and beating everyone moved all six up a tier. 31 battles in the game, most of them one song long.

## Now
- **Three seasons on level 2** (`WorldDef.tiers` `[1, 2, 3]`; the curriculum's tiers 1 to 3). The word players see is *season*; the data
  keeps *tier*.
- **Three regulars every season:** Deuce, Casey and Bap, three songs each, in any order. Their songs get harder from season to season.
- **One boss a season,** opening after the three: Click (paradiddles), then Rudy (flams), then Dot (cross-rhythms). Four songs each; the
  last is a showdown groove written for them (Paradiddle Gallop, Parade Cadence) or the hardest they have (Three Over Four).
- **A boss comes to town with their season** (`EncounterDef.tiers`). Before it they aren't on the map. After it they stay on their
  corner, beaten, and play their season again any time (`PlacedEncounter.retired`); a win there opens nobody (`winsNeeded`).
- **Gallon's corner** (level 1, tier 0) is unchanged: it is the way in.
- **14 new grooves** fill the seasons (`grooves.json`), each checked like every lesson: fits its turn, no thumb taps twice inside 150 ms,
  can't be won by mashing. None needed a new song: a lesson can play over another pattern's band (`song` in `curriculum.json`), and
  the "answers the drums" test now holds every lesson against the band it plays over.
- **Ten lessons are encores** (`encore: true`): ready and in the studio, in no battle yet. Mostly Rudy's other flams and Click's two
  hardest paradiddles. Candidates for a level 3, or for a boss's rematch.
- **A difficulty number** (`difficultyOf`, `packages/battle/src/difficulty.ts`) and the library index built from it (`pnpm library`,
  `docs/LIBRARY.md`). Tests hold each regular to getting harder every season and each boss to being harder than their season and the boss
  before. The weights are a first guess and can't hear feel.
- **Timing per season:** 180, 150, then 120 ms; seasons 1 and 2 trade 2-bar turns over 8 bars, season 3 4-bar turns over 16.
- **Economy:** 13 battles where there were 31, each three or four songs. Fans per star 10 → 35, tips per star 10 → 25, and level 2 asks
  for 26 stars (of 39) where it asked for 62 (of 93). First guesses, like the old ones.

## Old saves
Wins saved under the old five tiers map onto the new ids where the names match (`@2`, `@3`). Someone part way through the old tiers may
land a season further on than they earned. Nothing has shipped to players, so this was left as it is.

## Open
- Whether Click, Rudy and Dot should come back as regulars after their season (a bigger roster each season) instead of only replaying it.
- Deuce's band plays under four of his nine songs (Gallop's). New loops of our own, or Suno, would give his later seasons their own sound.
- The order of the three regulars inside a season, and the boss's song count, by ear on a phone.

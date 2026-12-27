# ADR-0020: Three seasons, three bosses
Status: built 2026-12-27 on the `seasons` branch, awaiting user review.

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

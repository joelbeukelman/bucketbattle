# ADR-0016: Every round a phrase
Status: built 2026-12-25, awaiting user review on a phone.

User, 2026-12-25, after playing the first drummers on phone audio: the exercises "are good but very repetitive. Can we make them more
dynamic with varying patterns but keeping the increase of complexity."

## Before
A turn was the lesson's pattern looped to fill it: a two-bar turn of the paradiddle was the paradiddle four times, and both rounds of a
lesson were the same notes.

## Now (`packages/battle/src/vary.ts`)
- Each full-speed round of a battle is a phrase. It says the pattern once as written (a pattern that would only fit a turn once or twice
  is split into halves, and both halves are said first), then answers it with a few changes, and the last bar usually lands: one big
  note on the hand the sticking comes round to, then quiet.
- The changes: the other hand leads (`mirror`), the accents move on a note or go on the beat or off it (`accents`), a beat keeps only its
  first note (`space`), the bar starts from its middle (`rotate`), or a bar of an easier lesson earlier in the same battle comes back
  (`borrow`).
- The first round of a lesson changes one bar, from the gentle three (accents, space, mirror). The second changes two, from all five,
  and lands only half the time. So within each lesson it climbs, and the lessons still come in the curriculum's order.
- **No change may make a turn harder to play than its lesson.** Every candidate is checked: no thumb gets less time between two taps
  than the plain pattern already asks for, so the timing window (`lessonWindow`) still fits. A change that fails is not used.
- A new battle is a new seed, so no two runs at the same drummer are the same. The slow first round, practice, the studio's lessons and
  `timing-check` stay as written (`planBattle` without a seed is the old loop).

## Open
- How it feels by thumb, above all the rotated bars of the groove lessons (boom-boom-bap starting on its "bap").
- Whether the second round should be allowed one harder change (more notes) at the higher tiers. Not done: the request was to keep the
  climb, and more notes would be the climb of the next lesson.

## Later
ADR-0023 (2026-12-28): the second round looks ahead to the next song; no rotation at the corner or in season 1; long turns change more.

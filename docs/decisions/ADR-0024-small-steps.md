# ADR-0024: Small steps, and every repeat leads on
Status: built 2026-12-28, awaiting user review on a phone.

## Request (user, 2026-12-28)
"For Gallon there are 7 different exercises … I think it's the 4th one where it's just straight eighth notes or sixteenth notes … and it's
just 2, 2. Much of that needs to be maybe singles and then into the quarter notes or the eighth notes … Also the last ones are awesome but
that complexity should be for the 3rd season not for the 1st one."
Then: "Yeah it's the same thing for Rudy. The first flam exercises … are easy, just to go through the flams but then it repeats and is very
simple. It should be added to with some complexity but then it goes into super complex ones, which should be reserved for season 3 … it is
incrementally getting more complicated but not being so repetitive and just the same thing over and over again."

## How many rounds
Unchanged, and the same for everyone: a battle is the first song once slowly, then each song twice at full speed. Three songs make 7 rounds
(win 4); a boss's four make 9 (win 5). Gallon has as many as the others; his felt longer because the 4th round was a wall of sixteenths.

## The corner (Gallon)
- Quarters and Eighths, then **Run and Walk** (four singles, two eighths, two quarters) and **Speed Up** (four eighths, eight singles): the
  climb is 2.6, 3.5, 5.1 where it was 2.6, 6.6, 6.8.
- The Single Stroke Roll (as written, sixteenths all through) and the Single Paradiddle leave the corner. They are kept as season 3
  encores (Deuce's and Click's), in the studio and in no battle: season 3 already has their harder relatives (Blast, Sextuplets, the
  Paradiddle Flip and Gallop), and adding them would make those battles four songs long. A test now holds the corner below every season.

## Every battle climbs in small steps
A test holds every battle's songs to coming in order of **Hard** with no step over 2.5. Where that failed, songs moved within the same
drummer (their bands go with them):
- **Rudy**: Flam · Flamacue · Flam Accent; then Swiss Army Triplet · Single Flammed Mill · Flam Paradiddle; season 3 Pataflafla ·
  Inverted Flam Tap · Flam Tap (season 1 was Flam 4.3, Flam Accent 6.8, Inverted Flam Tap 8.8).
- **Dot**: Hemiola comes to season 1 in place of Triplets, which goes to season 2 at 80 bpm (it was 8.6 in season 1). Cross-rhythms stay in 3.
- **Click**: Double Paradiddle 84 → 72 bpm (4.3, 5.8, 6.5 in season 1).
- **Casey**: Freight to season 2, Running Three Three Two to season 3 at 84 bpm (season 3 jumped 6.8 → 9.3).
- **Echo**: Override before Copy Paste.
Rudy's and Casey's bands now play in a season other than the one their key was chosen for (ADR-0020's key per season).

## Repeats lead on (`packages/battle/src/vary.ts`)
- **Look ahead**: the second full-speed round of every song but the battle's last gives the bar before its ending to the **next** song,
  then lands, so the battle climbs inside a song too instead of going round again. Like every change it first keeps every thumb's time:
  where the next song is quicker its too-fast notes are left out. Where that leaves less than half of it (quarter-note flams before a
  flamacue), the bar is played as written and that round is timed with the next song's window: Rudy's third round is 87 ms, not 180.
- **Gentle seasons**: the corner and season 1 (`tiers[].gentle`) never start a bar from its middle (`rotate`); their answers are the
  gentle three and bars borrowed from easier songs. Rotation is for seasons 2 and 3.
- **Long turns change more**: season 3's four-bar turns of a one-beat pattern changed two bars of sixteen; now about one in six on the first
  round and one in three on the second.

## The band's downbeat is every turn's downbeat (user, 2026-12-28)
"I've noticed that with the continuous music the downbeat of the song doesn't always line up, which makes some of the grooves a little
odd." Not the songs: the timing. A band is a two-bar loop and a turn is two or four bars, but the count-off between their turn and yours is
one bar, so with the loop running straight on, every other turn began in its middle: 206 of the 320 turn starts in the game. Now the loop
starts over on every turn, theirs and yours, and the count-in and each count-off play its last bar, which leads back to the top. It still
never stops. No new songs were needed; a test holds every battle to it.

## Open
- By thumb on a phone: whether the look-ahead bars feel like a step or a trip, Rudy's tighter third round above all.
- Whether a battle should be shorter (no slow round, or two songs at the corner).
- The **Hard** number can't hear feel (ADR-0020); the ordering follows it.

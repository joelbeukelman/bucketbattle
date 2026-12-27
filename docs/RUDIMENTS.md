# Rudiments, and who teaches them

- The index lists the 40 International Drum Rudiments, the standard list published by the Percussive Arts Society (PAS).
- The same 40 as data, checked by tests: `assets/data/rudiments/pas-40.json` (`RudimentDef` in `packages/schema`).
- The game uses a **taps only** set: no rolls, buzzes or drags. The matrix built on it is a **proposal by Claude, not decided**, and nothing in the game uses it yet.

## How to read the stickings
One step per grid slot. `R` `L` a stroke, `-` a rest, `>` accent. `f` flam: one quiet tap from the other hand just before.
`d` drag: two quiet taps before. `z` buzz. **Steps** is how many slots make a beat: 4 = sixteenths, 3 or 6 = triplet feel, 8 = thirty-seconds.
Marked ⇄: play it again leading with the other hand.

## The 40

### Rolls
| # | Name | Steps | Sticking |
|---|---|---|---|
| 1 | Single Stroke Roll | 4 | `R L R L` |
| 2 | Single Stroke Four | 6 | `R L R L - -` |
| 3 | Single Stroke Seven ⇄ | 6 | `R L R L R L R - - - - -` |
| 4 | Multiple Bounce Roll | 4 | `zR zL zR zL` |
| 5 | Triple Stroke Roll | 3 | `R R R L L L` |
| 6 | Double Stroke Open Roll | 4 | `R R L L` |
| 7 | Five Stroke Roll ⇄ | 4 | `R R L L >R - - -` |
| 8 | Six Stroke Roll | 4 | `>R - L L R R >L -` |
| 9 | Seven Stroke Roll | 4 | `R R L L R R >L -` |
| 10 | Nine Stroke Roll ⇄ | 4 | `R R L L R R L L >R`, then rest to the bar |
| 11 | Ten Stroke Roll | 4 | `R R L L R R L L >R - >L`, then rest |
| 12 | Eleven Stroke Roll | 4 | `R R L L R R L L R R >L`, then rest |
| 13 | Thirteen Stroke Roll ⇄ | 4 | six doubles, then `>R - - -` |
| 14 | Fifteen Stroke Roll | 4 | seven doubles, then `>L -` |
| 15 | Seventeen Stroke Roll ⇄ | 4 | eight doubles, then `>R` on the next bar |

### Diddles
| # | Name | Steps | Sticking |
|---|---|---|---|
| 16 | Single Paradiddle ⇄ | 4 | `>R L R R` |
| 17 | Double Paradiddle ⇄ | 3 | `>R L R L R R` |
| 18 | Triple Paradiddle ⇄ | 4 | `>R L R L R L R R` |
| 19 | Single Paradiddle-Diddle | 3 | `>R L R R L L` |

### Flams
| # | Name | Steps | Sticking |
|---|---|---|---|
| 20 | Flam ⇄ | 2 | `fR -` |
| 21 | Flam Accent ⇄ | 3 | `>fR L R` |
| 22 | Flam Tap ⇄ | 4 | `>fR R` |
| 23 | Flamacue ⇄ | 4 | `fR >L R L fR - - -` |
| 24 | Flam Paradiddle ⇄ | 4 | `>fR L R R` |
| 25 | Single Flammed Mill ⇄ | 4 | `>fR R L R` |
| 26 | Flam Paradiddle-Diddle ⇄ | 3 | `>fR L R R L L` |
| 27 | Pataflafla | 4 | `>fR L R >fL` |
| 28 | Swiss Army Triplet | 3 | `>fR R L` |
| 29 | Inverted Flam Tap ⇄ | 4 | `>fR L` |
| 30 | Flam Drag ⇄ | 6 | `>fR - L L R -` |

### Drags
| # | Name | Steps | Sticking |
|---|---|---|---|
| 31 | Drag ⇄ | 2 | `dR -` |
| 32 | Single Drag Tap ⇄ | 2 | `dR >L` |
| 33 | Double Drag Tap ⇄ | 3 | `dR dR >L` |
| 34 | Lesson 25 | 4 | `dR L >R -` |
| 35 | Single Dragadiddle ⇄ | 8 | `>R R L - R - R -` |
| 36 | Drag Paradiddle #1 ⇄ | 6 | `>R - dR L R R` |
| 37 | Drag Paradiddle #2 ⇄ | 4 | `>R - dR - dR L R R` |
| 38 | Single Ratamacue ⇄ | 6 | `dR L R >L - -` |
| 39 | Double Ratamacue ⇄ | 6 | `dR - - dR L R >L - -`, then rest to the beat |
| 40 | Triple Ratamacue ⇄ | 6 | `dR - - dR - - dR L R >L - -` |

**Still to check by a drummer or against the PAS chart:** the rhythms of 33 and 35 to 40, and which flams carry an accent.
Also whether 9, 12 and 14 always lead with the same hand (as here) or swap (as in padawan), and where the accent sits in 2 and 3.
The PAS chart itself couldn't be opened from the session that wrote this. The rests after rolls 10, 11, 12 and 15 and after 39 are ours,
added so each fits a 4/4 track.

## What we play: taps only (user decision, 2026-12-23)
Fingers can't roll or buzz, so every stroke in the game is a deliberate tap.

- **In:** singles, paradiddles, flams, every subdivision, syncopation, cross-rhythms. 17 of the 40, plus the 21 grooves below: 38 patterns.
- **Parked (23):** 4 to 15 (rolls and buzzes), 30 (flam drag) and 31 to 40 (drags). They stay in the index for the drum listener.
- **Paradiddles stay** because their doubles are ordinary notes, not bounces.
- **The rule, enforced by a test:** at its lesson's speed, no pattern asks one thumb to tap twice within 150 ms, counting the quiet tap of a flam.
  The number is an estimate; check it on a real phone.

**Later: the drum listener.** Play on a real drum or an input device and the game hears it. That is when rolls, drags and buzzes come back.

### The grooves
`B` is both hands at once.

| Name | Steps | Sticking | Feel |
|---|---|---|---|
| Quarters and Eighths | 2 | `R - L - R L R L` | Two walking steps, then four running ones. Find the beat before anything else. |
| Gallop | 4 | `>R - L R >L - R L` | A long and two shorts, like a horse. Swaps hands every beat. |
| Sextuplets | 6 | `>R L R L R L` | Six even notes in every beat, hand to hand. |
| Herta | 6 | `>R L R - L -` | Two quick, two slow. It tumbles. |
| Train | 4 | `R L R - L R L -` | Two shorts and a long: the gallop run backwards. |
| Shuffle | 3 | `R - L` | Long, short, long, short. Triplets with the middle left out. |
| Three Three Two | 2 | `B R L B R L B R` | Both hands land after three, three, then two. Half the songs you know lean on this. |
| Long Threes | 4 | `B R L B R L B R L B R L B R B R` | Threes roll across the whole bar, then two twos bring you home. |
| Walking Accent | 4 | `B L R L R B R L R L B L R L R B` | The big hit moves one sixteenth later every beat. |
| Boom Boom Bap | 2 | `L L R - - L R -` | Low, low, high. The second time around, the low one comes late. |
| The And | 2 | `L R - R - R L R` | The beat drops out and you play the gaps. |
| E And A | 4 | `L - - L R - - L - L - - R - - L` | Low notes land just before and just after where you expect them. |
| Late Backbeat | 4 | `L - L - - - - R - L L - R - - -` | The first high note arrives late, on purpose. |
| Two Bar Pocket | 4 | `L - - L R - L - - L - L R - - R - L - L R - - L - R L - R - L -` | Two bars that answer each other. Everything Bap knows. |
| Inverted Paradiddle | 4 | `>R L L R >L R R L` | A paradiddle with the double tucked inside. |
| Paradiddle Flip | 4 | `>R L R R >L R L L >R L L R >L R R L` | A paradiddle, then the same thing inside out. |
| Triplets | 3 | `>R L R >L R L` | Three to a beat. The beat lands on a different hand every time. |
| Swing | 3 | `R - - B - R` | Ding, ding-a, ding, ding-a: the jazz ride beat. |
| Three Over Two | 3 | `B - R L R -` | One hand plays three while the other plays two. Say: not dif-fi-cult. |
| Waltz Over Four | 2 | `L R R L R R L R R L R R L R R L` | A waltz played over a four-beat track. It drifts out of line, then snaps back every two bars. |
| Three Over Four | 3 | `B - - L R - L - R L - -` | One hand keeps four, the other floats three across it. |

## The seasons (built, ADR-0020)
The matrix below was replaced on 2026-12-27 by three seasons: all six drummers every season with three songs each, and a boss of its own
each season (Rook, Cadence, Echo). Who plays what, how hard each is, and which band it plays over: `docs/LIBRARY.md` (`pnpm library`).
31 new grooves joined the ones below.

## The matrix (superseded, kept for its reasoning)
Gallon teaches the basics. Then each of the six school drummers owns the kind of playing that fits their music, and you come
back to them once per tier. Data: `curriculum.json`. Hear, play and change every lesson in the studio (`pnpm studio`, `#lessons`).

| | Deuce: speed | Casey: drive | Bap: syncopation | Click: paradiddles | Rudy: flams | Dot: triplets and cross-rhythms |
|---|---|---|---|---|---|---|
| **Tier 1** | Gallop | Train | Boom boom bap | Triple paradiddle | Flam · Flam accent | Triplets |
| **Tier 2** | Single stroke four | Shuffle | The and | Double paradiddle | Inverted flam tap · Flam tap | Swing |
| **Tier 3** | Sextuplets | Three three two | E and a | Inverted paradiddle | Flamacue · Flam paradiddle | Three over two |
| **Tier 4** | Single stroke seven | Long threes | Late backbeat | Paradiddle-diddle | Swiss army triplet · Flammed mill | Waltz over four |
| **Tier 5** | Herta | Walking accent | Two bar pocket | Paradiddle flip | Flam paradiddle-diddle · Pataflafla | Three over four |

**Corner (Gallon):** quarters and eighths, single stroke roll, single paradiddle.

- **Today's boss rule repeats each tier.** Four drummers are open in any order, Rudy opens after 3 wins, Dot after the other five. Beating Dot opens the next tier.
- **Lessons get longer:** 8 bar tracks up to tier 2, with 2 bar turns; 16 bar tracks from tier 3, with 4 bar turns. Speeds are first drafts, set per lesson.
- One visit: they show the pattern slowly with the click, you try it, then the track comes in and you battle over it.

## What the game needs for this
Your two drums are your two hands: left drum = L, right drum = R. So a sticking is already a melody, and the wrong hand sounds wrong.
`packages/battle/src/lesson.ts` plays and scores all 38, in the studio and in the game's battles. Level 1 teaches tier 0, level 2 tiers 1 to 5
(`WorldDef.tiers`): beating Dot gives everyone their next lessons. How it deals with the harder ones:

- **Triplets and sextuplets** (14 patterns). Every lesson keeps its own grid.
- **Flams** (10). Proposal: both thumbs almost together counts, in either order at first; later tiers want the quiet one first.
- **Both hands at once** (6).
- **Timing that sharpens.** Each tier has its own `margin` in `curriculum.json`: a tap counts within 200 ms on the corner, down to 100 ms in tier 5.
  Where notes come fast it is a `share` of the gap between two on one drum (60% down to 36%), so a sloppy tap can't land on the wrong note later on (`lessonWindow`).
- **Backing audio** plays the whole battle, slow round included, without stopping for the count-in or the count-offs (2026-12-27). Four bar turns (tier 3 up) show two bars at a time.
- Accents can be heard and shown but not scored: pads have no loudness.

## Music
Up to 31 tracks: one per meeting, one for Gallon. Suno's paid Pro plan is reported to allow 20 downloads a month, so either
spread it over two months or reuse a track across two tiers. How to make them: `.claude/skills/backing-tracks/SKILL.md`.

The story says AI has taken over music (`NARRATIVE.md`), and these tracks are AI-made. That can be the point: the track is the
city's machine sound, and the live drumming on top is the player's. It should be a choice, not an accident.

## Sources
- [PAS International Drum Rudiments](https://pas.org/resources/rudiments): the list. The chart is © 1984 PAS, so it is linked, not copied.
- [RamAddict/padawan](https://github.com/RamAddict/padawan) (MIT): read for comparison; the step notation here follows its idea.
- [jkobti/stickflow-drum-patterns](https://github.com/jkobti/stickflow-drum-patterns) (CC BY 4.0): confirmed the flam rudiments' order of hands and the flam drag's rhythm.

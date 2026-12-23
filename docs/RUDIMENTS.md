# Rudiments, and who teaches them

- The index lists the 40 International Drum Rudiments, the standard list published by the Percussive Arts Society (PAS).
- The same 40 as data, checked by tests: `assets/data/rudiments/pas-40.json` (`RudimentDef` in `packages/schema`).
- The matrix is a **proposal by Claude (2026-12-23), not decided**. Nothing in the game uses it yet.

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

## Why these suit the game
Your two drums are your two hands: left drum = L, right drum = R. So a sticking is already a melody. A paradiddle comes out as
high-low-high-high, low-high-low-low, and playing it with the wrong hand sounds wrong.

What the battle code can't do yet (`packages/battle`):
- **Triplets.** Patterns are sixteenths only. 14 of the 40 use steps of 3 or 6, and 35 needs 8.
- **Flams, drags, buzzes.** 21 need them (4, 20 to 34 and 36 to 40). A flam could be both thumbs, one just ahead. A buzz needs a hold.
- **Accents.** Pads have no loudness, so an accent can only be heard and shown, not scored.
- **Tight timing.** A tap counts within 140 ms of its note. At 104 bpm sixteenths are 144 ms apart, so a sloppy double still scores.
  The window has to shrink as notes get closer.
- **Backing audio and longer turns.** Rounds are 1 or 2 bars with a click.

## The matrix (proposal)
Gallon teaches the three that all the others are built from. After that, each of the six school drummers owns a family, and
you come back to them once per tier.

| | Gallon | Deuce: bursts | Casey: rolls | Bap: paradiddles | Click: flams | Rudy: the long ones | Dot: drags |
|---|---|---|---|---|---|---|---|
| **Corner** | 1 Single roll · 6 Double roll · 16 Paradiddle | | | | | | |
| **Tier 1** | | 2 Single four | 7 Five stroke | 18 Triple paradiddle | 20 Flam | 4 Buzz roll | 31 Drag |
| **Tier 2** | | 5 Triple roll | 8 Six stroke | 17 Double paradiddle | 22 Flam tap | 13 Thirteen stroke | 32 Single drag tap |
| **Tier 3** | | 3 Single seven | 9 Seven stroke | 19 Paradiddle-diddle | 21 Flam accent | 30 Flam drag · 35 Dragadiddle | 34 Lesson 25 |
| **Tier 4** | | 28 Swiss triplet | 10 Nine stroke | 24 Flam paradiddle | 23 Flamacue · 29 Inverted flam tap | 14 Fifteen stroke · 36 Drag paradiddle #1 | 33 Double drag tap · 38 Single ratamacue |
| **Tier 5** | | 25 Flammed mill | 11 Ten · 12 Eleven stroke | 26 Flam paradiddle-diddle | 27 Pataflafla | 15 Seventeen stroke · 37 Drag paradiddle #2 | 39 Double · 40 Triple ratamacue |

Every rudiment appears once: 3 with Gallon, 37 with the other six, over 30 rematches.

- **Today's boss rule repeats each tier.** Four drummers are open in any order, Rudy opens after 3 wins, Dot after the other five. Beating Dot opens the next tier.
- **Nothing is asked before it's taught.** Bap's flam paradiddle (tier 4) comes after Click's flam (tier 1).
- **Tiers also change the lesson:**

| Tier | Track | Speed (first draft) | Your turn |
|---|---|---|---|
| Corner, 1 | 8 bars | 70 bpm | 2 bars |
| 2 | 8 bars | 80 | 2 bars |
| 3 | 16 bars | 88 | 4 bars |
| 4 | 16 bars | 96 | 4 bars, last turn mixes in an earlier rudiment |
| 5 | 16 bars | 104 | 8 bars, trading solos made of everything they taught |

One visit: they show the rudiment slowly with the click, you try it, then the track comes in and you battle over it.

## Music
Up to 31 tracks: one per meeting, one for Gallon. Suno's paid Pro plan is reported to allow 20 downloads a month, so either
spread it over two months or reuse a track across two tiers. How to make them: `.claude/skills/backing-tracks/SKILL.md`.

The story says AI has taken over music (`NARRATIVE.md`), and these tracks are AI-made. That can be the point: the track is the
city's machine sound, and the live drumming on top is the player's. It should be a choice, not an accident.

## Sources
- [PAS International Drum Rudiments](https://pas.org/resources/rudiments): the list. The chart is © 1984 PAS, so it is linked, not copied.
- [RamAddict/padawan](https://github.com/RamAddict/padawan) (MIT): read for comparison; the step notation here follows its idea.
- [jkobti/stickflow-drum-patterns](https://github.com/jkobti/stickflow-drum-patterns) (CC BY 4.0): confirmed the flam rudiments' order of hands and the flam drag's rhythm.

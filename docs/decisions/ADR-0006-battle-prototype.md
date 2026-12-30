# ADR-0006: Battles are call-and-response on two pads; bosses unlock by wins

- Status: Accepted (open order and bosses: user decision, 2026-12-22). Bosses on level 2 are Rudy and Dot (user decision). Tuning and unlock counts are first drafts by Claude.
- Date: 2026-12-22
- The two pad buttons were replaced by first-person drums in ADR-0007.

## Context
User: walk up to a character on the map, click battle, enter the drumming mode. "The order is based on where they
navigate tho we should have some bosses you have to unlock." Unlocking needs battles that can be won, so the
battle prototype (phase 3) starts now.

## Decision
- **Order.** Every encounter is open from the start. `EncounterDef.boss = { wins }` locks one until that many
  battles on the same map are won. This replaces the unused `levelRequired`. `checkWorld()` rejects a boss that can never open.
  `WorldDef.next` opens another level once every battle is won.
- **Battle.** `MusicianDef.battle`: bpm, timing window, pass mark, and rounds as pattern strings (`o` low, `x` high, `.` rest,
  16 steps a bar). Each round: a bar of count-in, their pattern, then yours. Most rounds wins. Extra taps cost points, so
  mashing loses (test-enforced for every shipped battle).
- **`packages/battle`** holds the rules as pure functions plus the drum sounds. The view is in `packages/play/src/battle`:
  its own canvas with both hero models, while the street canvas stops rendering.
- **The audio clock is the only clock.** Sound is scheduled ahead on it; notes, sticks and scoring read it.
- **Plain Web Audio, not Tone.js** (ADR-0001 suggested it): two synthesised sounds per drum and a scheduler are about 100 lines,
  with no download. Revisit if music gets layers.
- `WorldDef.playerInstrument` is what Pocket drums on: buckets on level 1, a snare on level 2.
- Progress (`won`, current level) is saved in `localStorage` by `apps/game`; the studio's playtest always starts fresh.

- **Where (added 2026-12-22, session 14).** A battle is staged in the real map, at the musician's spot, not on a separate set.
  `battleStage()` (`packages/play/src/battle/stage-layout.ts`) trims the same `WorldLayout` the street draws: far blocks go, and so does anything
  between camera and drummers. `EncounterDef.battleView` can turn the camera (±45°, because only two sides of buildings are detailed), but see ADR-0007 first.
  So dressing a place once dresses both views.

## Consequences
- Tuning a battle means editing one JSON file.
- **Lessons and bands (2026-12-23, user request).** `MusicianDef.battle` lost its pattern strings, bpm and window: battles are the curriculum's lessons for `WorldDef.tier`,
  the same data the studio edits and plays. Rounds carry their own beat and window, because a battle now changes tempo. The order (slow round first, then full tracks) is a first draft by Claude.
- **Timing and count-off (2026-12-24, user request).** Each round is call, a 4-beat count-off, reply. Instead of a calibration screen, the game works out a player's constant offset
  from their taps (`lagOf`, at most 200 ms either way): it needs no set-up and follows a change of headphones. What is judged is evenness, not the phone.
- **The metronome and your own drum go around the compressor (2026-12-25).** Through it, every hit turned the click down 2 to 5 dB, and it always sounds 6 ms late.
  A soft clip that adds no delay keeps the sum from crackling. `pnpm timing-check` holds every lesson to it.
- **Wireless headphones (2026-12-25, user request).** They are 0.15 to 0.5 s late: more than `lagOf` may correct, and working out a lag from taps can't move the lane or take away the echo
  of your own drum. So here there is a calibration after all, in the pause menu, and only for those who need it. The measured delay replaces what the browser reports. The click is slow (0.8 s) so a late tap can't be
  mistaken for an early one. Your own drum goes silent, because no sound can reach the headphones in time.
- **The band plays on (2026-12-27, user request).** The backing used to stop for every count-in and count-off and start from the top with each turn, and the slow round had none.
  Now each stretch (one lesson at one tempo) is one unbroken loop from its count-in to its last reply, the slow round included, so a player can settle into the groove.
  The loop's top lands on the teacher's first note, which keeps a turn and the loop on the same bar lines; the count-in plays the loop's end as a lead-in. The four count clicks still sound over it.
- Still open: checking that on a real phone, XP, dialogue, editing beats in the studio.

- **Recorded drums (2026-12-23, user request: the synth sounded digital).** Hits are now CC0 recordings in `packages/battle/src/samples`,
  about 160 KB per drum, loaded when needed. The synth stays as the stand-in while they load or if they can't.

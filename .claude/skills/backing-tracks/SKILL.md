---
name: backing-tracks
description: Make a backing track for a Bucket Battle lesson or battle with Suno (the user's MCP connector) — what to ask for, how to check tempo and length, how to loop it, and what to write down about rights. Use when the user asks for music, songs, backing tracks or a new track for a rudiment, lesson, battle or character.
---

# Backing tracks

The rudiments and who teaches them are in `docs/RUDIMENTS.md`. One track serves one character at one tier.

**Status (2026-12-23): 12 takes made, none usable: every one has drums.** Nothing downloaded. Tested on the Free plan's `v6-mini`,
judged by Suno's own `audio-listen`, not by a person.

| Tried | Result |
|---|---|
| "no snare, no drum fills" in the style | kick, snare, hi-hat |
| "bass and clavinet duo, drumless, no percussion" | kick, snare, hi-hat |
| the same as a plain `description` | drums and shaker |
| `reference_audio_ids` + "remove the drums" | drums still clear; seems to cost more than a new pair |
| "unaccompanied brass quartet" (76 bpm) | one take with faint drums at 82 bpm, one with clear drums at 107 |
| "solo piano, single pianist alone" (120 bpm) | drums and bass, 116 and 121 bpm |

So don't reword the prompt again on `v6-mini`.

**Pro since 2026-12-23** (2,500 credits a month, `v6.1`, 20 more downloads). First tests, for Gallon:

| Tried | Result |
|---|---|
| `sounds-create`, loop, "solo upright bass funk riff, plucked double bass only", 76 bpm | **no drums**, both takes. [A](https://suno.com/song/9d4641ea-dec4-4b4b-a6b4-993f03f0353a) is four bars long, tempo wanders about 2% |
| `sounds-create`, loop, "bass and clavinet groove, no drums", 72 bpm | exactly 72, but Suno's checks disagree about drums. Listen first |
| `audio-create`, `v6.1`, drums in `negative_style` | drums still clear in one take, the other couldn't be checked |

So ask `sounds-create` for **one instrument at a time** (1 credit a sound) and layer them. Each download needs the user's yes.

**Choosing (user, 2026-12-23):** open-source recordings and loops are fine; Suno is for anything custom. All 38 lessons use
our own loops in `assets/data/rudiments/backing.json` (one per lesson since 2026-12-27, a new key and chords for each drummer every season, ADR-0020), on CC0 recordings (sources in `packages/battle/src/samples/README.md`). They follow the
lesson's speed exactly. The user liked Gallon's by ear; ask about the others. To add a player, give it a voice in `BackingVoice` and its notes in `band.ts`; a lesson
may fetch 500 KB at most, drum and band together (tested).

**Answer the drums, don't copy them (user, 2026-12-24).** The first loops struck together with the drum pattern and felt too literal. When you
write or change a loop, print it under the drum pattern first, then:
- Land the bass on beat one of the loop, so nobody gets lost. After that, stay off the accents.
- Where the pattern has gaps, play in them. Where it never stops, hold long notes and change chord between accents.
- Leave room: let one player finish before the next answers, and make bar two reply to bar one.
- Keep the band, key and chords of the character. A test in `backing.test.ts` allows at most 60% of the band's entries on the pattern's main hits.

**Map music (2026-12-23):** the radio's songs were made with `audio-create` and a MIDI score of our own tune (`midi-upload-create`, then
`midi_upload_id`). v6.1 kept the tune clearly in some styles and loosely in others, and used a drum kit every time. Downloads come from
`suno-data-uploads.s3.amazonaws.com`, which cloud sessions can reach. See `assets/radio/README.md`.

How the tools work:
- `audio-create`: `instrumental: true`, a `style`, `duration` in seconds, a new `idempotency_key`. Two takes per call, 10 credits.
- Then `audio-wait` with both ids and `until: complete`; `audio-analysis` (every beat, bpm, key) and `audio-listen` (ask about snare, fills, feel). Both checks are free.
- `audio-download`: mp3 or wav. Spends a separate download credit, so ask first. A 12-stem split costs 50 song credits, a 2-stem split 10.
- On the Free plan: model `v6-mini` only, and no `negative_style`, no stem splits, no `sounds-create` (its loops take an exact tempo, so they're worth trying on Pro). `account-usage` shows the plan and balances.

## Before you start
- The tools come from Suno's own server, `https://api.suno.com/mcp`, which the user adds as a custom connector in
  their Claude settings. No `suno` tools listed: ask them to add it. Don't use third-party "Suno MCP" servers or stand-in music.
- Read the tools' own descriptions first. Check the user's plan and remaining credits and downloads if a tool shows them.
- Making and downloading tracks spends the user's credits. Say how many you plan to make, and get a yes for more than one pair.
- If a download is refused by the network, name the host it needs; the user decides whether to allow it.

## What to ask for
Instrumental, no vocals. **No snare, no drum fills, no drum solo**: that space is the player's. A soft kick or shaker is fine to hold time.
Steady tempo, 4/4, no tempo changes, no rubato, starts on beat one without an intro, same energy throughout.

| Who | Sound |
|---|---|
| Gallon | street funk: upright bass, piano stabs |
| Bap | boom-bap: dusty piano with vinyl crackle, deep electric bass |
| Deuce | palm-muted guitar riff, distorted bass, half-time feel |
| Casey | strummed acoustic guitar and strumstick, walking bass, train feel |
| Click | bright synth plucks, sidechained pads, tight and quantized |
| Dot | walking upright bass, muted trumpet, soft piano chords |
| Rudy | tuba on the beat, trombones answering, parade energy |

Describe a sound, never a living artist or an existing song. Rudiments on a triplet grid (`stepsPerBeat` 3 or 6)
need a shuffle or 12/8 feel; the rest need a straight one.

## Check every track before it goes near the game
1. **Tempo.** Measure it; don't trust the number you asked for. Compare the first and last 8 bars: drift over 1% means regenerate.
2. **Grid.** Cut to the first downbeat, stretch to the exact bpm, then lay a click over it and listen for flams at bar 1, 8 and 16.
3. **Length.** Trim to exactly 8 or 16 bars plus a bar of count-in, cut at a zero crossing, and check that it loops.
4. **Room.** Play the rudiment on top. If a snare or fill masks it, regenerate.
5. **Size.** Mobile is the real budget: mono or narrow stereo, about 96 kbps. Load it when a battle opens, not at start-up.

The audio clock stays the only clock (ADR-0006): schedule the track on the same `AudioContext` as the drums.

## Write down
For each kept track: title, Suno link, prompt, date made, date downloaded, the plan it was made on, bpm, bars.
Commercial rights are reported to cover only tracks made and downloaded on a paid plan; check Suno's current terms before release.
**This repo is public**, so ask before committing audio files to it.

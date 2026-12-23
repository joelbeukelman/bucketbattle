---
name: backing-tracks
description: Make a backing track for a Bucket Battle lesson or battle with Suno (the user's MCP connector) — what to ask for, how to check tempo and length, how to loop it, and what to write down about rights. Use when the user asks for music, songs, backing tracks or a new track for a rudiment, lesson, battle or character.
---

# Backing tracks

The rudiments and who teaches them are in `docs/RUDIMENTS.md`. One track serves one character at one tier.

**Status (2026-12-23): not run yet.** Suno wasn't connected when this was written. After the first real track,
correct this file: tool names, how instrumental and tempo are set, what a track costs, the file format.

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
| Gallon | street funk: upright bass, clavinet stabs, hand claps |
| Bap | boom-bap: dusty piano loop, deep bass, vinyl crackle |
| Deuce | palm-muted guitar riff, distorted bass, half-time feel |
| Casey | acoustic guitar and banjo, walking bass, train feel |
| Click | bright synth plucks, sidechained pads, tight and quantized |
| Dot | walking upright bass, muted trumpet, soft piano chords |
| Rudy | low brass and sousaphone vamp, parade energy |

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

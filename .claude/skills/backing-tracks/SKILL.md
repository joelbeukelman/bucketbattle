---
name: backing-tracks
description: Make a backing track for a Bucket Battle lesson or battle with Suno (the user's MCP connector) — what to ask for, how to check tempo and length, how to loop it, and what to write down about rights. Use when the user asks for music, songs, backing tracks or a new track for a rudiment, lesson, battle or character.
---

# Backing tracks

The rudiments and who teaches them are in `docs/RUDIMENTS.md`. One track serves one character at one tier.

**Status (2026-12-23): one test pair made, neither usable.** Gallon, single paradiddle, asked for 72 bpm and 45 s:
[take 1](https://suno.com/song/9a5d0d91-99fe-412e-b6b2-c91aeb08ceb2), [take 2](https://suno.com/song/395c7e37-0259-4f58-ae28-8196bb500db1).
Not downloaded, so nothing has been trimmed, looped or played under a lesson yet.

What it taught us:
- **Tempo and length work.** 72.5 and 72.3 bpm, under 0.5% drift, 45 s. Stretch the last bit. The analysis may report double (145).
- **"No snare" in the style is ignored.** Both takes had a snare and hi-hat, and were heard as reggae, not funk. Next: ask for named
  instruments only and "no percussion", or split the drums out (stems).
- Both start with a short lead-in, so always cut to a downbeat.

How the tools work:
- `audio-create`: `instrumental: true`, a `style`, `duration` in seconds, a new `idempotency_key`. Two takes per call, 10 credits.
- Then `audio-wait` with both ids and `until: complete`; `audio-analysis` (every beat, bpm, key) and `audio-listen` (ask about snare, fills, feel). Both checks are free.
- `audio-download`: mp3 or wav. Spends a separate download credit, so ask first. A 12-stem split costs 50 song credits, a 2-stem split 10.
- On the Free plan: model `v6-mini` only, and no `negative_style`, no `sounds-create` (its loops take an exact tempo, so they're worth trying on Pro). `account-usage` shows the plan and balances.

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

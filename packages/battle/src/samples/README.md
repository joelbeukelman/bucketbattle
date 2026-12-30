# Samples

## Drums

Real recordings, mono 16-bit FLAC at 44.1 kHz (lossless, and unlike MP3 it adds no silence at the front). Every hit was mixed to mono,
cut to start on the stick, faded out, levelled and lightly limited. Names are `<kit>-<drum>-<soft|loud>-<take>.flac`.

Both drum sources are **CC0 1.0** (public domain; free to use and share, no credit needed). Licence files read on 2026-12-23.

| Kit | Left (low) | Right (high) |
|---|---|---|
| `bucket` (Gallon, Pocket) | VCSL Tom 2, stick | VCSL Tom 1, stick on the rim |
| `double` (Deuce) | Frankensnare 20x12 alder, tight | VCSL Tom 2, stick on the rim |
| `snare` (Bap, Casey, Dot) | VCSL Snare Modern 1, wires off | the same drum, wires on |
| `marching` (Rudy) | VCSL Legacy lower tenor | VCSL Legacy marching snare |
| `pad` (Click) | Frankensnare 14" piccolo, muted | VCSL Snare Modern 2, cross-stick and stick |

- VCSL (Versilian Community Sample Library): https://github.com/sgossner/VCSL
- Frankensnare by Karoryfer Samples: https://github.com/sfzinstruments/karoryfer.frankensnare

**Retuned on 2026-12-24** after `python3 tools/sound-audit.py`: hard hits at one loudness, plain hits at another; the two takes of a hit match;
harsh right-hand hits lose some highs; left drums gain some above 500 Hz, so a phone speaker keeps them; Gallon's drums sit on F# and D, Rudy's
low one on F, Deuce's on E. Click's soft right hit has its hard hit mixed in underneath. Untouched originals: this folder at commit `2d5ba62`.
Go back to those for any further change, not to these files.

**No real plastic bucket yet.** Toms and rims stand in. Replace the `bucket` and `double` files with recordings of real buckets
(same names) and nothing else has to change.

## Backing

Single notes, named by MIDI number: `bass-45` is A2, `keys-67` is G4. Mono 16-bit FLAC, 12 to 24 kHz, tuned to pitch.
`guitar-41` is a whole power chord with F2 at the bottom, and `chug-40-1` to `-3` are three takes of a muted one on E2.
`src/band.ts` plays the notes in between by speeding the nearest one up or down. What they play is in `assets/data/rudiments/backing.json`.

| Voice | Source | Licence |
|---|---|---|
| `bass` | D. Smolken's 1958 Rubner double bass, plucked: https://github.com/sfzinstruments/dsmolken.double-bass | CC0 1.0 |
| `keys` | VCSL Upright Piano, Knight: https://github.com/sgossner/VCSL | CC0 1.0 |
| `pick` | Black and Blue Basses (`darkblack`), overdriven by us: https://github.com/sfzinstruments/karoryfer.black-and-blue-basses | CC0 1.0 |
| `guitar`, `chug` | Emily guitar, recorded direct: https://github.com/sfzinstruments/karoryfer.emilyguitar | CC0 1.0 |
| `electric` | Black and Blue Basses (`babyblue`), clean | CC0 1.0 |
| `dust` | The Knight piano again, with a record's wobble, crackle and missing highs added by us | CC0 1.0 |
| `strum` | Shinyguitar, the microphone recordings, strummed by us into open G, C and D: https://github.com/sfzinstruments/karoryfer.shinyguitar | CC0 1.0 |
| `strumstick` | VCSL Strumstick, finger | CC0 1.0 |
| `synth` | VCSL TX81Z Clavisynth | CC0 1.0 |
| `tuba`, `trombone`, `trumpet` | VSCO 2 Community Edition; the trumpet has a harmon mute: https://github.com/sgossner/VSCO-2-CE | CC0 1.0 |
| `swell` | Ours: detuned saw waves, computed, not recorded | ours |

The guitar's notes were stacked into power chords (root, fifth, octave) **before** the distortion, as an amp would hear them, then
filtered like a speaker cabinet. The chugs are the same chord with the highs and the ring taken off first.

## Sticks and footsteps

Played by `src/foley.ts` (ADR-0021): mono 16-bit FLAC, cut to start on the hit, faded out and levelled; sticks at 32 kHz, footsteps at 24 kHz.
Named `<set>-<take>.flac`. Prepared on 2026-12-28 from these originals:

| Files | Source | Licence |
|---|---|---|
| `stick-soft-1`, `stick-soft-2`, `stick-loud-1`, `stick-loud-2` | VCSL Claves (two hardwood sticks struck together): `Claves1_Hit_v2`, `Claves2_Hit_v2`, `Claves1_Hit_v3`, `Claves2_Hit_v3`, https://github.com/sgossner/VCSL | CC0 1.0 |
| `step-hard-1` to `-5` | Kenney, Impact Sounds 1.0: `footstep_concrete_000` to `004`, www.kenney.nl | CC0 1.0 |
| `step-soft-1` to `-5` | Kenney, Impact Sounds 1.0: `footstep_grass_000` to `004`, www.kenney.nl | CC0 1.0 |

Kenney's licence file reads: "License: (Creative Commons Zero, CC0) … This content is free to use in personal, educational and commercial
projects." (read 2026-12-28, from the copy of Impact Sounds kept with its licence in https://github.com/Robj1925/free-sfx-library). Credit is
not required; we give it here anyway.

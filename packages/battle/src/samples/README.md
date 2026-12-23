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

**No real plastic bucket yet.** Toms and rims stand in. Replace the `bucket` and `double` files with recordings of real buckets
(same names) and nothing else has to change.

## Backing

Single notes, named by MIDI number: `bass-45` is A2, `keys-67` is G4. Mono 16-bit FLAC, 20 kHz (bass) and 24 kHz (keys), tuned to pitch.
`src/band.ts` plays the notes in between by speeding the nearest one up or down. What they play is in `assets/data/rudiments/backing.json`.

| Voice | Source | Licence |
|---|---|---|
| `bass` | D. Smolken's 1958 Rubner double bass, plucked: https://github.com/sfzinstruments/dsmolken.double-bass | CC0 1.0 |
| `keys` | VCSL Upright Piano, Knight: https://github.com/sgossner/VCSL | CC0 1.0 |

# ADR-0023: A song of their own to perform over, seen from the street

Status: preview for review (user request, 2026-12-28)

## Context
After playing street performing (ADR-0022), the user asked for three things: "I want it to go into the first-person mode, looking at the
fans when you're performing", "maybe it's zoomed out a little bit so you can also see the person next to you", and, because a set only
looped the musician's two-bar street groove, "songs for each person that are maybe 16 or 32 bars of a drum beat that are playing to a song,
but something that's not so repetitive (so that you can play along with it and drum with it)".

## Decision
- **A song per performer** (`assets/data/rudiments/sets.json`, `SetDef`): ten songs, one for each musician who battles, Gallon to Echo.
  Each is 24 or 32 bars (about 70 to 90 seconds) in sections: an intro, a main groove, a second groove over another band, a break, the
  main groove back, an ending. Most sections end in a one-bar fill. Drums are written for the song in each player's
  style (gallops for Deuce, trains for Casey, boom-bap for Bap, paradiddles for Click, flams for Rudy and Cadence, swing for Dot, a bit of
  everything for Rook, machine patterns for Echo); the bands are the lessons' own (`backing.json`), picked so a song stays in one key and
  one feel. Some breaks are drums alone. A test holds every song to three grooves, two bands, a fill and an ending, and no section to
  repeating the one before it.
- **One fixed song per performer**, whatever the season. Their bands change key from season to season (ADR-0020), so following the season
  would need a song per season; this is the first version.
- **The set is the song**: four light taps count you in, the song plays once through, and the crowd pays every four bars of it, all the way
  through (`SONG_PHRASE_BEATS`). Taps are judged on the song's own feel (triplets for Dot). A musician without a song still busks the old way.
- **Seen from behind the two of you**: the camera comes down from the city to just behind and a little above both drummers, looking out at
  the crowd, wide enough to keep the musician beside you in frame (wider and further back upright). You and they both turn round to face the
  crowd. The camera looks the same way as the street camera, so it sees the sides of buildings that are drawn (W5).
- The street's mixer plays a band now: `Groove` can carry band notes, a start time and play once (`packages/audio`).

## Alternatives
- Exactly first person, from your eyes: the user asked to see their partner too, so the camera sits just behind you instead.
- New Suno songs: the plan has six downloads left until January 23, Suno tracks don't follow the game's tempo, and every take so far
  had drums in it (ADR-0020).
- Building songs out of the battle lessons alone: rudiments are exercises, not beats to play along with.

## Consequences
- A set lasts a minute or more where it lasted 30 seconds, so it pays more in all, at a lower rate a minute.
- `tools/busk-check.ts` waits up to two minutes for a set to end.

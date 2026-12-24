# Radio songs

`<file>.mp3` for each track in `assets/data/radio.json`. A station shows up in the game once it has a song here; with none, there is no radio.

All of them were made with Suno (Pro plan, model v6.1, 2026-12-23) from one tune of our own, `theme.mid`: four notes for "buck-et bat-tle"
and four that answer. The `suno` id in the data is the song: `https://suno.com/song/<id>`. They are **not** CC0, unlike the drum and band samples.
This repo is public. On 2026-12-24 the user said yes to adding these 20 songs; ask again for any others.

17 of the 20 are here. Still to come from Suno, which listed them as queued: `kitchen-table-b`, `stoop-stroll-b`, `pocket-arcade-b`.
Those stations play their one song on repeat until then.

`tools/prep-song.sh` turns a download into a song file. Endings can stay: the radio plays a station's songs in turn, so nothing has to loop.

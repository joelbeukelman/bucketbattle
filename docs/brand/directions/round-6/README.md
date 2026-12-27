# Bucket Battle: logo explorations, round 6

Joel chose round five's icon 6 (the red kit bucket from a low, turned angle, sticks crossed on the head) as the main asset for the app icon, and asked for versions in the brand colours and compositions with the website's type and drummers. **Nothing here replaces the live logo or icon.**

## App icons

![Icons](icons-sheet.png)

`icons/` holds 1024 × 1024 squares, unrounded (Apple rounds them):

- **Colour versions:** the bucket re-rendered in each kit colour on kit backgrounds: red on yellow (icon 6 itself), teal on the warm sky, yellow on deep teal, coral on cream, orange on ink, cream on brick, ink on yellow, red on teal.
- **With the drummers:** Casey, Gallon, and Bap with Dot standing behind the drum, sticks in hand.

## Compositions with the website's type

![Compositions](compositions-sheet.png)

The type is the website's own: the cream wordmark from the brand kit and Archivo at weight 800, width 112, for "They play. You answer." (as on bucketbattle.app). `compositions/` holds a social square (1080), a share card (1200 × 630), a story (1080 × 1920), a banner with the whole crew (2400 × 1000), and the icon beside the wordmark and tagline.

The drummers are the game's own characters, exported posed from `packages/characters` by `../../drums/export-cast.ts` and path-traced with the drum by `../../drums/render.py` (views `c-*` and `k-*`); the renders and cut-outs are in `../../drums/cast/` and `../../drums/renders/`.

Rebuild: `python3 -I build.py <icons render dir> <colours render dir> <cast render dir> <brand kit dir>`

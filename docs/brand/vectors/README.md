# Bucket Battle vector art

Layered, editable vectors of the bucket drum and the seven drummers, drawn from the game's own 3D models.

## What's here
- `drum-icon6` (SVG and PDF): the app-icon-6 view, the red kit bucket with crossed sticks.
- `drum-icon6-bucket-only`: the same view without the sticks.
- `drum-overhead`: a straight-down view of the drum and crossed sticks, useful for a seal or badge.
- `drummer-<name>`: Bap, Casey, Click, Deuce, Dot, Gallon and Rudy, standing.
- `drummer-casey-playing`, `drummer-gallon-playing`: each at their own kit.
- `scene-casey-drum`, `scene-gallon-drum`, `scene-bap-dot-drum`: the icon-6 drum with drummers behind it.
- `*-preview.png`: a quick look at each file. `contact-sheet.png` shows everything at once.

## How they're built
Every triangle of the game model is projected with the same camera as the renders and given one of four flat tones of
its own colour (light, base, shadow, deep shadow). Hidden parts are cut away and touching pieces of one tone are merged,
so nothing overlaps or stacks. These are the models' exact shapes, cel-shaded. They aren't traces of the soft 3D
renders, so they have no gradients, soft shadows or gloss.

## Layers (SVG)
Each file is grouped by object, then colour, then tone, for example `bucket / bucket-e43c48 / bucket-e43c48-light`.
The groups are marked as Inkscape layers; Illustrator and Figma open them as nested groups.
To recolour a part, change the four tones in its colour group. A hidden `outline` layer holds each object's silhouette.
The PDFs show the same shapes but flatten the groups, so use the SVGs as the editable source.

## Rebuild
`python3 -I vectorize.py <models dir> <cast dir> <out dir> [name ...]` (needs numpy, shapely and cairosvg).
The models come from `../drums/export-drums.ts` and `../drums/export-cast.ts`.

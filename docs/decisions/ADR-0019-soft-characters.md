# ADR-0019: Soft, rounded characters
Status: built 2026-12-26 on `claude/smooth-characters`, awaiting the user's look in the studio and on a phone.

User, 2026-12-26: "I want to up the detail and character style across all the characters and extras. I've uploaded some of the original
inspiration images I was working off of. We don't need to redo the theme or styles, more polishing the 3d style and moving away from the
angular edges." The five sheets show stylized kids with drumsticks, soft and rounded, matte, with warm cheeks.

## What changes
C7 is turned round: soft shading instead of hard facets (`docs/VISUAL_PRINCIPLES.md`). Shapes, outfits, colours and proportions stay.
Shading happens in one place, so no builder needed rewriting:

- **`smoothNormals`** (`packages/characters/src/geometry.ts`), run on every part in `consolidate`: each corner takes the area-weighted
  normal of the faces meeting there, unless they fold by more than 58°, so a sole, a brim or a cuff keeps its edge while a cheek or a
  sleeve turns round. Points are matched to a tenth of a millimetre (three's `toCreasedNormals` matches to a centimetre, too coarse for eyes).
  Plates (eyes, brows, badges) roll over at 80° and gained a shoulder ring between side and top, close up only.
- The materials lose `flatShading`. Loft `jitter` keeps 30% (the hand-cut wobble reads as lumps when soft), per-facet colour noise keeps
  30%, and the per-triangle value noise in `consolidate` became a whisper per part.
- Faces: the head has 20 sides and 18 rows (was 14 and 9) and its cross-sections are rounder (superellipse power pulled 40% towards a
  circle); a little warmth on the cheeks; nose, ears and beard rounder and with more sides.
- Street people (`crowd.ts`, `folk.ts`) carry normals now, turned with their arms, knees, feet and stoop in the shader. Pets
  (`pets.ts`) were rebuilt from rounded pieces: round skull and body, soft muzzle, round paws and eyes, tube legs and tails.

## Cost
- Battle build: about 1,200 to 1,900 triangles more per character (the rounder head and the plates' shoulders), 8.9k to 13.7k for the
  cast and shopkeepers. The heaviest outfit on the heaviest body is about 15,950, so the hero budget is now 16,500 (ARCHITECTURE §7).
  Draw calls are unchanged.
- Street build: unchanged (still under 2k); it gets soft normals only.
- Street people close up: 6.6k to 9.1k each (budget 9,500), under the same caps on triangles as before.
- Pets: about 1,500 triangles each (was about 200), at most a handful on screen.

## Tried and dropped
Splitting curved triangles further at build time (curved PN triangles, only where an edge's normals turned by more than 22°). It rounded the
outlines a little, cost 4k to 5k triangles a character (budget would have gone to 22k), and pushed the cloth out past things laid on it:
sock stripes, badges and panels sank under the surface. Soft normals gave nearly all of the look for none of that.

## Not done
- The simple far-off people (`people.ts`) stay flat: they are a few pixels tall.
- Sticks and drums keep flat shading: they are hard things.
- Freckles, knit and denim texture, stitching: next, if the user wants more detail on top of the softer shapes.

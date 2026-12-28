# ADR-0025: The pause menu puts you first
Status: built 2026-12-28, awaiting user review on a phone.

## Request (user, 2026-12-28)
"The pause menu is kind of hard to parse and the character view gets lost. I don't know if we should show a little avatar that makes it a
little more obvious that you can customize and edit your character and see your upgrades. Any other polish that we can do with the art
department on that menu would be ideal."

## What was wrong (review against U2, U6, F2)
- Your rank, fans, stars, tips and the next reward were one run-on sentence: the numbers were hidden in prose.
- Below Resume came up to seven lines in the same plain cream text with no plate or icon. "Your look and drums" was the sixth: nothing said
  it led to your character, so it read like a setting (F2: the hero didn't pop).
- Resume, the one thing to press, sat in the top half of a tall card, away from the thumb (U2).
- The art department index (`.claude/skills/art-department`) only covers 3D craft, so the review used `visual-review` and the U rules.

## What it is now
1. **You**, in a dark well: your character on the light window (U6), holding the sticks you play with, your name in Bucket Cut, your rank,
   then fans, stars and tips as icons with numbers, and the next reward with a bar for the fans still to go.
2. On the street, two buttons on that card: **Change your look** (your face as its picture) and **Drums and upgrades** (your sticks,
   and how many of the 11 rewards you have won). The second opens the creator straight on the Drums tab. In a battle, a street set or a
   shop the card stays and says your look and drums are changed on the street.
3. The three views, as before.
4. **Sound** and **Wireless headphones** as two tiles in one well, with icons, quieter than everything above.
5. Leave the battle or Stop performing, then **Resume**, then Home screen and the saved note: the way out is under the thumb.
- A phone on its side: you on the left, the rest on the right. An upright iPad: the same two columns in the lower half (U7).
- The card rises into place instead of growing from 90%, so nothing in it is ever drawn smaller than 44 px while it opens.

## Notes
- The pictures are drawn by the creator's thumbnail studio (one small WebGL context while the menu is open, given back when it closes).
- `onChangeLook` now says where to open: `'look'` or `'drums'`.
- Screenshots before and after: `docs/progress/2026-12-28-pause/`.

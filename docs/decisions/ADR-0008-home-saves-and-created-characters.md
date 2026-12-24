# ADR-0008: Home screen, saves and created characters

**Status:** Accepted · 2026-12-23

## Context
The user asked for a home screen (new game, resume, create a character), a character creator, saved progress, and a way to pause and get back home. How levelling works is still to be decided, so saves must be easy to extend.

## Decision
- **Home is the first level's own corner.** The menu and the creator are drawn over the bucket corner with Gallon playing and your character next to him, so there is no second look to maintain. The camera frames people inside whatever part of the screen the panels leave free, on any screen shape.
- **A created character is an ordinary `CharacterDef`** with the player's id (`07-kid`). The game, the battles and the studio's renderer need nothing new. `packages/characters/src/wardrobe.ts` lists what can be worn and in which colours; a new garment in `parts/` needs one line there. Pocket stays as the ready-made character.
- **Saves live in the browser** (`localStorage`, `bb-save-v2`, `packages/play/src/saves.ts`): games (who, level, wins, where you stand, map discovered), characters, the unfinished draft and the sound switch. Several games can run side by side. Damaged entries are dropped one by one. The one game of earlier versions (`bb-progress-v1`) becomes a saved game.
- **Saved without asking:** each win, and the spot every few seconds, on pause and when the page is hidden. A battle left halfway starts over.
- **Pause really stops**: picture, street sound and drums hold still. Escape or P, and it pauses itself when the tab is hidden in a battle.
- **Faces and gestures sit on top of the poses** (`face.ts`, `life.ts`): blinking, glances, moods and gestures are added after `applyPose`, so any pose gets them.

## Consequences
- Saves don't move between devices, and clearing the browser's data removes them. Accounts would need a server; `saves.ts` is the only place that reads or writes.
- The player alone may use up to 2,750 triangles on the street (others 2,000), because any mix of clothes must fit, sticks included (ADR-0013).
- `?map=level-02` skips the home screen, for tools and bug reports.

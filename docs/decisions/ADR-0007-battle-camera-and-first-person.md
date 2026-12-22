# ADR-0007: One camera move from the street into first person; the drums are the controls

- Status: Accepted (first person, tapping the drums, the closer street and the order of views: user decision, 2026-12-22, with the Figma frame "Battle, your turn · Tap the drums"). Timings and the phone layout are Claude's.
- Revised the same day (user): the player walks between the views; the camera doesn't pan or swing the scene round. The first version had the player hop and the camera orbit.
- Date: 2026-12-22

## Context
User: the playing screen is Pocket's point of view and you tap the drums, not buttons. Be closer to the character on the street.
Walking up to someone zooms into the side-by-side view; accepting moves into first person; all of it animated so it feels natural.

## Decision
- **The player walks; the scene holds still.** `packages/play/src/battle/walk.ts` moves `live.player` itself: beside the musician, then round to face
  them. Both canvases draw that one walk, with real steps. The musician never leaves their spot.
- **The player turns into the view** (user review: the first, dithered version looked like dust). Their hands come up, the body fades evenly as one solid shape (its depth
  is drawn first, so no insides show), and the first-person drums grow out of the spot where those hands play. Their shadow stays on the ground during the battle.
- **The camera keeps one heading** from the street to first person: it pushes in and comes down, eases straight back while the player walks out in front, and goes
  straight forward into their eyes. So a musician must stand where the place looks good from the street's own angle. `battleView` can still turn it, but then the scene
  swings on the way in; no battle uses it. `battleShift` is gone. Gallon moved a few steps along his shopfront for this.
- **Three views, one path:** street → side by side → first person, and back. `packages/play/src/battle/transition.ts` holds the progress
  (`cut.zoom`, `cut.pov`) outside React; both cameras read it every frame.
- **Two canvases stay.** The street and the stage draw the same city in the same coordinates. Both cameras follow the same path, and the stage
  fades in over the street mid-move (40 to 62%). One canvas would have to hold the hero models and the whole street at once.
- **Side by side opens by itself** when you walk up to someone unbeaten and unlocked. "Not now" flies back; they only ask again after you walk away and return.
  Beaten musicians wait for A or E. Bosses stay locked as before.
- **The beat waits for the camera.** The count-in starts when the camera has arrived and the audio is awake.
- **Drums.** `battle/Kit.tsx` draws two drums (buckets on level 1, snares on level 2) and two sticks. `battle/pov-layout.ts` says where they are on screen; the
  3D drums and the tap areas both come from it, so they agree on any screen shape. The stick lands where the finger did. F and J still work.
- **Reduced motion:** no flight, walk or sway; the views fade.
- Street distance went from 77 to 46 m (50 around the courts, 40 at dusk); zooming goes down to 26 m.

## Consequences
- For about a third of a second both canvases draw. Not measured on a real phone.
- `EnvironmentDef.camera.distance` may now be 26 to 260.
- In first person the opponent stands straight ahead; a tall prop right behind them shows more than it did side by side. Look at both views after moving things.

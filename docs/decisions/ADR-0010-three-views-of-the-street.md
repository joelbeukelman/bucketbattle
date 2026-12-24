# ADR-0010: Three views of the street

Status: accepted (user asked for the views, 2026-12-24; look and feel still to be reviewed on a phone)

## Context
The street had one fixed camera (W5), and the city was built for it: two sides of each building were bare, box backs were
never drawn, and the map edge was out of sight. The user asked for a button that changes to a bird's-eye view just above and
behind the character, and to first person.

## Decision
- One round button (or V) goes city → bird's-eye → first person. City stays the default. The choice is saved.
- In the two new views the camera turns: drag to look, tap to walk, left and right turn you. The map keeps its fixed way up.
- The other two sides of buildings are generated from their own random numbers, so existing fronts did not change.
- The extra walls and the skyline are only drawn while the camera is down there, and each block draws only the sides you could see.

## Alternatives
- Orbiting the city view: does not give a place among the buildings, and shows the same bare walls. Rejected.
- Drawing everything always: breaks the triangle budget in the city view. Rejected.

## Consequences
- New buildings and props are seen from every side. Check them in all three views.
- The budget has to be swept per view (`VIEW=bird|eyes pnpm sweep`). Bird's-eye and city are both within 1% of the limit.

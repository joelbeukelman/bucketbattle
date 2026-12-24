# ADR-0011: One finger walks, two fingers look

Status: accepted (user asked for it, 2026-12-24; the feel still to be reviewed on a phone)

## Context
On the street one finger did two things: a tap walked and a drag turned the view. Any wobble turned the camera, and a tap that
slid over 10 px was thrown away, so taps seemed not to register. The camera only came round behind you slowly, and not at all
just after a drag, so you had to turn it by hand to find somewhere to tap. The user likes tapping to walk, does not want
direction buttons, and suggested two fingers for moving the camera.

## Decision
- One finger always walks and never moves the camera. A tap goes there however much it wobbles; hold or slide to steer.
- Two fingers look: they turn the view on the street, slide the city from above, and pinch to zoom. With a mouse, drag with the right button.
- The camera does the rest. It swings round behind you as you walk, looks ahead of you in the city view, and comes back from wherever you moved it once you set off.
- Every tap means something: a building sends you up to it, the sky that way, a musician to a spot in front of them.
- Walking goes round buildings (`route`, A* on a 1 m grid) instead of stopping at the first wall.

## Alternatives
- Direction buttons or a joystick: the user does not want them. Holding a finger down steers instead.
- One finger does both, with a larger dead zone: still guesses wrong, and the camera stays a chore. Rejected.
- A separate look mode with its own button: one more thing to switch on and off. Rejected.

## Consequences
- Looking needs two fingers, which nobody guesses: changing the view says so.
- `pnpm touch-check` tries all of it with real touches in the three views.

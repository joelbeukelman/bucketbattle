# ADR-0022: Street performing, with a spot to stand on

Status: accepted for preview (user request, 2026-12-28)

## Context
The user couldn't work out how to play for tips on a block they had won. "Busking" didn't mean anything to them, the only way in was a small
quiet button next to Rematch, and that button vanished once a corner had tipped, until the next battle (ADR-0012).
They asked: call it street performing, let it happen on any block whose performer you have beaten, and give it an explicit entry point or
highlight where you can start.

## Decision
- **Players read "street perform" everywhere**: the prompt's button, the map legend, the pause menu, the set itself, the website and the
  store listing. The code keeps the word busk (`busk.ts`, `hud/Busk.tsx`) so nothing else moves.
- **Open on every block you have beaten** (`canPerform`): you have won there in any season, and no battle there is waiting for you
  (walking up to an open battle starts it, so a spot there would lead nowhere). A boss you beat last season who is locked this season counts.
- **Always open, tipped or not.** A crowd still tips once between battles, as ADR-0012 says. Playing again before a battle is for fun:
  the crowd listens and cheers, keeps its coins, and the set says tips come back after your next battle. The map's coin fades meanwhile.
- **A performing spot on the pavement**: a steady ring of the accent yellow with a breathing pool inside, where a set walks you to, beside
  each such musician. It traces to C-principle "musicians and their stage spot carry a marker (light pool or icon)". It shares the
  musicians' two instanced draws, so it costs no new draw call.
- **Tap the ring and you walk there and start**; standing next to the musician, the prompt's primary button is now **Street perform**, and
  Rematch steps back to a quiet button. P (or B) on a keyboard.

## Alternatives
- Starting a set by walking onto the ring with no tap: rejected, people pass musicians all the time, and a count-in nobody asked for is a trap.
- Paying every time: free tips on a loop would make the shop meaningless. Kept ADR-0012's once-between-battles rule; the user can change it.
- A beam of light at each spot: louder than the street's quiet HUD (U4, U6) and the musicians' own rings.

## Consequences
- `tools/busk-check.ts` now expects a tipped corner to stay open and to pay nothing until a battle.
- Seasons: on a new season's first visit a beaten corner shows its battle, not a spot, until that season's battle there is won.

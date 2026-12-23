# ADR-0009: Stars, fans, and a city that wakes up

Status: accepted (user approved the design, 2026-12-23)

## Context
Every battle was won or lost, a win was a tick, and nothing you did changed you or the place. The curriculum has 31 battles;
the game needs a reason to play one well, to play it again, and to see how far you have come.

## Decision
- **Stars.** A won battle is worth 1 to 3 stars: winning, matching 80% of the beat, matching 92%. The save keeps the best
  score of each battle (`SavedGame.best`); stars are worked out from it, so the marks can move without touching saves.
  A win saved before scores were kept counts as one star.
- **Levels are a crowd.** A star is worth 10 fans times the tier it was won in. Fans are never stored: they are a sum over
  the best results, so playing the same battle twice only pays when you beat yourself. There is no XP to grind.
- **Rewards are seen and heard, never stronger.** Fans open clothes, sticks, drum paint and drum sounds. Everything that was in the
  creator before stays free. Nothing here touches timing, scoring or what a round asks for.
- **Losing is gentle.** After a loss you can play the lesson of your weakest round slowly, with only the click, as often as you like.
- **Everything stays playable.** Someone's earlier battles are on their card, with the stars you have.
- **The city answers.** Every drummer has a corner. The share of their battles you have won sets how much of it is painted, lit and
  full of people. A few fans follow you about, more the better known you are, and they watch your battles.
- **The next level** asks for the last battle and a number of stars (`WorldDef.nextStars`).

The numbers are first guesses, all in `packages/battle/src/stars.ts` and `packages/play/src/career.ts`.

## Alternatives
- Points and XP per battle: pays for repetition, not for playing better. Rejected.
- Rewards that help (wider timing, extra tries): skill should win. Rejected.
- Spending fans as money: losing what shows how far you came feels wrong, and it needs a shop. Rejected.

## Consequences
- The crowd, the lights and the paint must fit the same frame budget (ARCHITECTURE §7), so they are one or two instanced draws and a
  term in the city shader, not models of their own.
- Level 3 can't open until it exists; the game says so instead of just ending.

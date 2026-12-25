# ADR-0012: Tips, a currency beside fans

Status: accepted (user decided the rules, 2026-12-24)

## Context
The user wants a drum shop with drumsticks to buy, and busking on corners you have won. That needs something to earn and spend.
ADR-0009 turned down spending fans: losing what shows how far you came feels wrong. That still holds.

## Decision
- **Tips are a second currency**: coins people drop in your bucket. Earned by playing, spent on gear.
- **Fans are never spent, and every fan reward stays free.** Red-tipped, gold and glowing sticks still open with fans.
- **Sticks change look, sound and style only.** Never timing, scoring or what a round asks for.
- **A pair grows in steps**: buy it, then Tune (40 tips, its own sound), then Show (60 tips, a trail and a burst). Its colours come free with it.
- **Earning**: 10 tips for each new star on a battle, whatever the tier. Busking pays 1 per listener every 8 beats, for 30 seconds; a corner pays
  again after your next finished battle.
- **Busking is free playing** (2026-12-25): anything goes, over the musician's groove. A listener is anyone on the corner, or a follower with room to stand.
  All of them pay for at least a hit a beat with four in five on the beat; fewer pay below that, none for silence. Steadiness counts, not delay, so no phone is
  at a disadvantage. Tips are saved as they land. A corner that paid nothing can be tried again at once.
- **Star tips are worked out, not stored** (`packages/play/src/purse.ts`). What you can spend is 10 times your stars, plus `earned`, minus
  `spent`. So a star can't pay twice, and a save from before tips is paid once for the stars it has, with nothing to migrate.
- **The save gains `purse`**: `earned` (everything but stars), `spent`, `sticks`, the pairs bought, each with `tune`, `show` and `color`,
  and `busked`, the corners that have paid since your last finished battle.
  The save key stays. A missing or damaged purse reads as empty, and a pair the game doesn't know is kept, because it was paid for.
- **A purse belongs to one saved game**, like wins and gear. Starting another game starts with no tips.

## Alternatives
- One stored balance, paid at each win: needs a one-time payment for old saves and a record of which stars were paid. Two truths that can drift. Rejected.
- Tips by tier, as fans are: later tiers would pay five times as much and prices would have to chase them. Rejected.

## Consequences
- If the marks for a star move, past tips move with them. What you own stays yours, and the balance never shows below zero.
- `spent` is saved instead of worked out from what you own, so changing a price later doesn't charge or refund anyone.
- The drum shop is open (ADR-0014) and sells pairs; Tune and Show wait for their effects.
- Open: whether tips must only ever be earned by playing. The design plan assumes so; the user has not decided.

---
name: quality-bar
description: The Bucket Battle build loop for reaching the REF-009 level of finish — one-line brief, research, single finished slice, layered polish, self-driven browser testing, soak test, independent review, scored gap list. Use when building or upgrading anything the player sees or plays (a scene, block, character in-game, HUD, effect, battle prototype), when asked to make something look better or more finished, or before calling a visual feature done.
---

# Quality bar

Bar: **REF-009** (`docs/references/README.md`). We match its *finish* (light, grading, motion,
feedback, robustness), not its smooth/PBR *style*: our look stays C7 / W6.
Finish rules F1–F6 are in `docs/VISUAL_PRINCIPLES.md`.

## The loop

1. **Brief in one sentence**: the player-visible result, plus what it must feel like. The prompt can be
   short because `docs/` holds the rest; don't ask the user for a spec the docs already answer.
2. **Research before code.** Real subject (how a bucket drummer sits, NYC corner furniture), the REF
   entries, the matching `art-*` skill. Write down the 5–10 facts the build must get right.
3. **Check the plan cheaply first.** Layouts as a top-down picture, characters as silhouettes,
   rhythms as a printed grid. Fix shape problems before modelling.
4. **One finished slice, not a broad rough pass.** Take one corner / one character / one
   interaction to the bar, then spread it through data.
5. **Layer in this order**, taking a screenshot after each: silhouette and proportions → light, shadow, sky
   colour and fog as one palette → material variation → secondary motion → feedback (sound, particles,
   camera) → grading and bloom last. Post-processing never rescues a weak lower layer.
6. **Drive it yourself.** Extend `window.__bb` (dev only) so a script can jump to any state; use fixed
   seeds. Capture with `pnpm shots`, open every image, and play the feature start to end with real key presses.
7. **Soak:** `pnpm soak` (errors, budgets, memory growth). Add new screens and states to the tour in `tools/soak.ts`.
   Also think through long-run edges: wrap-around, tab hidden, resize, quality switch, audio resume.
8. **Independent review.** Re-read the diff as a hostile reviewer (`/code-review`). A fresh subagent is better
   for a big feature, but ask the user first: it costs a cold start.
9. **Score it** (below), fix the lowest rows, repeat from 5. Two or three rounds is normal.
10. **Bugs: reproduce, then fix.** Force the suspected cause on purpose, see the same symptom, fix the
    source and add a guard. Known one: a single NaN/Inf pixel becomes big black blocks through bloom.
    Clamp values before the bloom pass and fix the shader that made it.

## Scorecard (0 missing · 1 grey-box · 2 good · 3 at REF-009)

| Row | Rule | Look at |
|---|---|---|
| Light and colour as one palette | F1 | sun, sky, fog, shadow tint all agree; no neutral grey ambient |
| Hero readability | F2 | subject pops at phone size, also at night |
| Surface and prop detail | F3 | no large empty planes; variation within the palette |
| Motion at rest | F4 | hold still 5 s: at least three things move |
| Feedback on every action | F5 | each input answers in picture and sound |
| Robust and adaptive | F6 | soak passes; quality tiers work |

Report the scores with screenshots next to `ref-009`. "Done" means **every row ≥ 2** and the slice's main
row at 3, inside the ARCHITECTURE §7 budget. Rows that don't apply: say so. Never raise a score
without a new screenshot, and never claim real fps from headless Chromium.

## Project limits that outrank the reference
- The demos are desktop-first, single-file and hand-tuned in code. We stay data-first, shared packages, mobile budget.
- Their repo has **no licence**: learn from it, never copy code or assets. (https://github.com/riba2534/claude-opus-5-5-demo)
- Their music is synthesised loosely; ours is gameplay, so timing comes from the audio clock (ARCHITECTURE §6).

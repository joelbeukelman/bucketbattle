# How the cast drums

The style in one line: **the arm leads, the stick whips, and height is loudness.** Real enough to read as drumming, pushed far enough to read across a street.

## Rules
1. **The stick is on the drum exactly at the hit.** Style never moves the sound. (`strokes.test.ts`)
2. **Height is loudness.** A grace tap barely leaves the head, a plain hit is a wrist flick, an accent brings in the arm. In a battle that also warns the player: a big wind-up means an accent is next.
3. **The arm leads, the stick trails.** Going up, the elbow and hand rise first and the stick hangs from them, then tips back. Coming down, the arm starts, and the stick cracks down last and fastest.
4. **Bounce, then hover.** After a hit the stick rebounds and floats low until the next wind-up. No hands frozen in the air.
5. **No time, no height.** Quick notes stay small and wristy, however loud.
6. **Wrist before arm.** A plain hit is a flick: the stick flips up and the arm hardly moves. Only accents add the arm, and the stick still travels much further than the hand. (User, 2026-12-24.)
7. **Go big.** Accents send the stick up past the shoulder, out to the side where the front view sees it. (User: "go bigger on the whole cast", 2026-12-23.)
8. **The chest is loose.** It rocks, sways, twists, leans in or back to the music, late, in longer phrases than the head. Big swings tug at it a little. The arms take up its movement, so the sticks still land on the drum. (User, 2026-12-24.)
9. **The head is its own.** It never follows the sticks; it stays level while the chest moves under it. It listens to the music, a little late, and changes its mind every bar or so: nod, sway, slow roll, look away, sink in, or nothing much. (User: heads tied to the hands looked too mechanical, 2026-12-23. `head.test.ts`)

What it is based on: motion capture of drummers (Sofia Dahl) shows the preparatory height setting how loud a stroke is, and the hand leading upwards with the stick lagging behind it; the Moeller method teaches the same whip. We exaggerate both. Timings and sizes are ours, set by eye.
10. **No two strokes alike.** Height, path, stick angle, wind-up and trail differ every time, and drift, so a player has bigger and smaller patches. Each hand has its own habit. The landing never varies, and the softest accent still stands above the biggest plain hit. (`loose` in each style; Rudy least, Bap and Dot most.)

## One style each
`drumming` in the character's JSON; numbers in `STYLES` (`packages/characters/src/strokes.ts`).

| Style | Who | Reads as |
|---|---|---|
| `street` | Gallon, Pocket | big honest strokes, plain and square |
| `lazy` | Bap | loose and late, the stick far behind the hand |
| `windmill` | Deuce | sticks up past the head, whole body behind it |
| `shuffle` | Casey | tight on the drum, accents swing wide to the side |
| `swing` | Dot | round and loose, the stick falls out of a floating hand |
| `parade` | Rudy | sticks upright, a freeze at the top, straight down as one piece |
| `pop` | Click | jumps to the pose, locks, snaps down |

Each style also has a `head` and a `chest`: what they like to do, how big, how late and how quickly (`packages/characters/src/feel.ts`). Deuce headbangs in half time, Bap and Dot roll and drift, Click locks from side to side, Rudy barely moves.

Patterns without accents are played a bit bigger than plain hits, so the style still shows.

## Judging it
`pnpm drum-film [id…]` films everyone on one pattern with sound, at full and quarter speed, and writes a frame strip. `PATTERN`, `BPM` and `TURN` change what they play and the view.

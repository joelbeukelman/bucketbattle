/**
 * Wireless headphones play everything late, by up to half a second, and no browser says by how much. So you tap along to a slow click
 * and we measure it. The click is this slow on purpose: a tap could belong to the click before it or to the one after, and only when
 * they are further apart than any headphones are late is there no doubt which.
 */
export const CLICK_EVERY = 0.8;
/** Clicks to find the beat by. A tap before the last of these says nothing. */
export const CLICKS_FIRST = 2;
export const TAPS_NEEDED = 8;
/** Give up after this many clicks and ask to try again. */
export const CLICKS_MOST = 24;
/** Later than this is what wireless sounds like; anything less the game corrects by itself (`lagOf`). */
export const LATE_FROM = 0.1;

/** People tap a little before a click they see coming, never this much. */
const EARLY = 0.1;
/** Seconds either side of the middle that still count as the same steady tapping, and how many of the taps have to. */
const STEADY = 0.075;
const AGREE = 0.75;

const wrap = (t: number) => t - Math.floor(t / CLICK_EVERY) * CLICK_EVERY;
const middle = (all: number[]) => {
  const s = [...all].sort((a, b) => a - b);
  const n = s.length >> 1;
  return s.length % 2 ? s[n]! : (s[n - 1]! + s[n]!) / 2;
};

/**
 * Seconds between a sound being played and you hearing it, from the latest taps. `taps` are in seconds since the first click was played.
 * Null as long as there are too few, or they are too uneven to tell.
 */
export function delayOf(taps: readonly number[]): number | null {
  const late = taps.slice(-TAPS_NEEDED);
  if (late.length < TAPS_NEEDED) return null;
  // From -half to half a click around each tap in turn: whichever has most of the others near it is the middle of the bunch.
  const near = (c: number) => late.map((t) => wrap(t - c + CLICK_EVERY / 2) - CLICK_EVERY / 2).filter((d) => Math.abs(d) <= STEADY);
  const best = late.map((c) => ({ c, by: near(c) })).reduce((a, b) => (b.by.length > a.by.length ? b : a));
  if (best.by.length < TAPS_NEEDED * AGREE) return null;
  return Math.max(0, wrap(best.c + middle(best.by) + EARLY) - EARLY);
}

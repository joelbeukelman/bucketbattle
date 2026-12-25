/** The longest a busy page may take to tell us of a tap, in seconds. */
const HELD_UP = 0.4;

/** How long ago the finger landed, in seconds. `stamp` is the event's own time: score by this, not by when a busy frame got round to telling us. */
export const heldUp = (stamp: number, now = performance.now()) => Math.min(HELD_UP, Math.max(0, (now - stamp) / 1000));

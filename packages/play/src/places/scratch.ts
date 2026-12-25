/** Second Wind (ADR-0015): one long zip. Which way it goes is up to the zip, down and then up; the rhythm is when you turn round. */
export interface Zip {
  /** How far open, from 0 to 1. */
  z: number;
  /** The end of the last stroke, and the last moment your hand was still there. */
  turn: number;
  left: number;
  /** Which way it is going. */
  way: 1 | -1 | 0;
}
export const SHUT: Zip = { z: 0, turn: 0, left: 0, way: 0 };
/** How far it has to go to be a stroke, and not a hand that shakes. */
const FAR = 0.16;
const STILL = 0.035;
export const TEETH = 12;

/** Your hand moved it to `z`. `stroke` is when it set off this way, once it is clear that it has. */
export function pull(was: Zip, z: number, time: number): { zip: Zip; stroke: number | null } {
  const to = Math.max(0, Math.min(1, z));
  let { turn, left, way } = was;
  // Still going the same way: the turn moves with it.
  if (way && (to - turn) * way >= -STILL) {
    if ((to - turn) * way >= 0) turn = to;
    left = time;
  } else if (Math.abs(to - turn) <= STILL) left = time;
  if (Math.abs(to - turn) < FAR) return { zip: { z: to, turn, left, way }, stroke: null };
  return { zip: { z: to, turn: to, left: time, way: to > turn ? 1 : -1 }, stroke: left };
}
/** A stroke all the way, for a tap or a key. */
export const flip = (was: Zip, time: number): Zip => ({ z: was.z > 0.5 ? 0 : 1, turn: was.z > 0.5 ? 0 : 1, left: time, way: was.z > 0.5 ? -1 : 1 });
/** The teeth between two places. */
export const teeth = (from: number, to: number) => Math.abs(Math.floor(to * TEETH) - Math.floor(from * TEETH));
/** What a call is to `echo`: one zip, over and over. */
export const strokes = (call: readonly number[]) => call.map((n) => [n, 'zip'] as const);

/**
 * Heel & Toe's steps (ADR-0015): eight taps, each for a foot, twice round without a slip. They are the stickings drummers practise, so what your
 * thumbs learn here is what your hands need in a battle.
 */
export interface Dance {
  /** Right taps in a row. */
  at: number;
  /** When the last one was, in seconds. */
  last: number;
  slip: 'foot' | 'time' | null;
}
export const STILL: Dance = { at: 0, last: -9, slip: null };
export type Foot = 'L' | 'R';
/** How uneven a tap may be, as a share of a step. */
const LOOSE = 0.42;
export const ROUNDS = 2;

/** One tap. The first may come at any time; after that they keep walking. A tap at the wrong time can be the first of the next go. */
export function tapFoot(feet: string, step: number, d: Dance, foot: Foot, time: number): Dance {
  const again = (slip: 'foot' | 'time'): Dance => (foot === feet[0] ? { at: 1, last: time, slip } : { at: 0, last: time, slip });
  if (d.at && Math.abs((time - d.last) / step - 1) > LOOSE) return again('time');
  if (foot !== feet[d.at % feet.length]) return d.at ? again('foot') : { at: 0, last: time, slip: 'foot' };
  return { at: d.at + 1, last: time, slip: d.at ? null : d.slip };
}
export const learned = (feet: string, d: Dance) => d.at >= feet.length * ROUNDS;
/** Beats a minute it gets to in the end. */
export const FASTEST = 200;

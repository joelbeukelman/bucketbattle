import type { StopOf } from '@bb/schema';
import type { Cue } from './cues';

/** Board & Broth (ADR-0015): what comes along the board, and when it is under each knife. Everything is in steps. */
export type Course = StopOf<'chop'>['courses'][number];
export interface Chop extends Cue {
  /** Which vegetable, and where on it, from the front. */
  veg: number;
  mark: number;
}
/** How long the front of the first takes to get to the big knife. */
export const LEAD = 6;
/** Every cut, then the lid when the last of it is in the pot. */
export const chopsOf = (course: Course, across: number): Chop[] =>
  course
    .flatMap((v, veg) => [
      ...v.big.map((mark) => ({ at: LEAD + v.at + mark, who: 0, veg, mark })),
      ...v.small.map((mark) => ({ at: LEAD + v.at + mark + across, who: 1, veg, mark })),
      { at: LEAD + v.at + v.long + 1 + across * 2, who: 2, veg, mark: v.long },
    ])
    .sort((a, b) => a.at - b.at);
/** Where a place on a vegetable is, `t` steps in: 0 is under the big knife, 1 under the small one, 2 over the pot. */
export const alongAt = (v: Course[number], mark: number, t: number, across: number) => (t - LEAD - v.at - mark) / across;

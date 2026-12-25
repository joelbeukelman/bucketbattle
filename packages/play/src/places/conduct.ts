import type { StopOf } from '@bb/schema';

/**
 * The band room's waltz (ADR-0015): down, out, up, and the band goes exactly as fast as your hand. A round asks you to keep it even, to push it
 * on, or to let it die away. Nothing plays ahead of you, so there is no beat to miss, only one that lurches.
 */
export interface Waltz {
  /** Beats in a row. */
  at: number;
  /** When the last one was, in seconds. */
  last: number;
  /** Seconds a beat, evened out; 0 before there is one. */
  pace: number;
  /** What it was after the first bar: what faster and slower are measured from. */
  from: number;
  slip: 'beat' | 'time' | null;
}
export const RESTING: Waltz = { at: 0, last: -9, pace: 0, from: 0, slip: null };
export type Round = StopOf<'conduct'>['rounds'][number];
/** How much longer or shorter than the last few one beat may be. */
const LURCH = 1.7;
/** The quickest and slowest hands, in seconds a beat. */
const [QUICK, SLOW] = [0.2, 1.6];
/** The speed a round is after, in seconds a beat. There is always room for it, however fast you began. */
export const wanted = (to: Round['to'], from: number) => (to === 'faster' ? Math.min(from * 0.9, Math.max(QUICK * 0.8, from * 0.72)) : to === 'slower' ? Math.max(from * 1.1, Math.min(SLOW * 0.85, from * 1.35)) : from);

/** Your hand is on beat `mark`: 0 is down, 1 out, 2 up. */
export function beatOn(w: Waltz, mark: number, time: number): Waltz {
  const start = (slip: Waltz['slip']): Waltz => ({ ...RESTING, at: mark ? 0 : 1, last: time, slip });
  if (mark !== w.at % 3) return start('beat');
  if (!w.at) return { ...start(null), slip: w.slip };
  const gap = time - w.last;
  // Put the baton down for a moment: a new start, but on the beat you left it at.
  if (gap > SLOW * 1.6) return { ...RESTING, at: mark + 1, last: time };
  if (gap < QUICK * 0.6 || (w.pace && Math.max(gap / w.pace, w.pace / gap) > LURCH)) return start('time');
  const pace = w.pace ? w.pace + (gap - w.pace) * 0.45 : gap;
  return { at: w.at + 1, last: time, pace, from: w.at === 3 ? pace : w.from, slip: null };
}
/** How far there you are in this round, from 0 to 1. */
export function along(round: Round, w: Waltz): number {
  const bars = Math.max(0, w.at - 1) / (round.bars * 3);
  if (round.to === 'steady' || !w.from) return Math.min(round.to === 'steady' ? 1 : 0.2, bars);
  const goal = wanted(round.to, w.from);
  return Math.max(0, Math.min(1, bars, (w.pace - w.from) / (goal - w.from || 1)));
}
export const conducted = (round: Round, w: Waltz) => w.at > round.bars * 3 && along(round, w) >= 0.999;

/** A beat this little too late to be sent is sent all the same, in seconds. */
const NEARLY = 0.08;
/**
 * What the band plays takes `late` seconds to reach you through wireless headphones, so it can't wait for your hand. Like any band it goes by the
 * last few beats: which beat from this one it can still make in time, and in how many seconds it has to play it. Null while there is no speed yet.
 */
export function ahead(pace: number, late: number): { beats: number; wait: number } | null {
  if (!pace) return null;
  const beats = Math.max(1, Math.ceil((late - NEARLY) / pace));
  return { beats, wait: Math.max(0, beats * pace - late) };
}

/** What the band does on beat n, in semitones over C: the tuba on one, the rest on two and three, a tune over it all. */
const BASS = [0, -3, 5, -5];
const CHORD = [[4, 7], [0, 4], [9, 12], [5, 11]] as const;
const TUNE = [12, 16, 19, 21, 19, 16, 17, 21, 24, 23, 19, 14];
export const bandOn = (n: number) => {
  const [bar, beat] = [Math.floor(n / 3) % 4, n % 3];
  return { oom: beat ? null : BASS[bar]!, toots: [...(beat ? CHORD[bar]! : []), TUNE[n % 12]! - 12 * Number(TUNE[n % 12]! > 21)] };
};

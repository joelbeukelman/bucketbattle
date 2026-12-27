import { rudimentBeats, rudimentStrokes, type LessonDef } from '@bb/schema';
import { closestTaps } from './lesson';

/** What makes a pattern hard to play back, measured at its lesson's speed (ADR-0020, docs/LIBRARY.md). */
export interface Difficulty {
  /** Taps a second, both thumbs together, quiet flam taps left out. */
  speed: number;
  /** Share of taps that land between the beats. */
  offbeat: number;
  /** Share of taps on the same hand as the one before: paradiddles, gallops, doubles. */
  doubles: number;
  /** Share of taps that are flams. */
  flams: number;
  /** Share of moments with both hands at once. */
  both: number;
  /** Triplet or sextuplet grid. */
  triplet: boolean;
  /** One hand keeps a pulse that doesn't divide the beat: three against two, three against four, threes across a bar. */
  cross: boolean;
  /** Beats before the pattern repeats. */
  beats: number;
  /** Shortest gap one thumb gets, in seconds. */
  closest: number;
  /** One number, to sort by. Higher is harder. Weights are a first guess by Claude. */
  score: number;
}

type Timed = Pick<LessonDef, 'pattern' | 'stepsPerBeat' | 'bpm'>;

export function difficultyOf(lesson: Timed): Difficulty {
  const strokes = rudimentStrokes(lesson);
  const beats = rudimentBeats(lesson);
  const moments = [...new Set(strokes.map((s) => s.beat))];
  const taps = strokes.length;
  const speed = (taps / beats) * (lesson.bpm / 60);
  const offbeat = strokes.filter((s) => Math.abs(s.beat - Math.round(s.beat)) > 1e-6).length / taps;
  const order = moments.flatMap((m) => {
    const here = strokes.filter((s) => s.beat === m);
    return here.length > 1 ? [] : [here[0]!.hand];
  });
  const doubles = order.length ? order.filter((h, i) => h === order[(i + order.length - 1) % order.length]).length / order.length : 0;
  const flams = strokes.filter((s) => s.ornament === 'flam').length / taps;
  const both = moments.filter((m) => strokes.filter((s) => s.beat === m).length > 1).length / moments.length;
  const triplet = lesson.stepsPerBeat % 3 === 0;
  const cross = (['L', 'R'] as const).some((hand) => {
    const at = strokes.filter((s) => s.hand === hand && s.ornament !== 'flam').map((s) => s.beat);
    if (at.length < 3) return false;
    const gaps = at.map((b, i) => (at[(i + 1) % at.length]! - b + beats) % beats || beats);
    const counts = new Map<string, number>();
    for (const g of gaps) counts.set(g.toFixed(4), (counts.get(g.toFixed(4)) ?? 0) + 1);
    const [mode, n] = [...counts].sort((a, b) => b[1] - a[1])[0]!;
    const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-3;
    return n / gaps.length >= 0.8 && !whole(Number(mode)) && !whole(1 / Number(mode));
  });
  const score = speed + 2 * offbeat + 2 * doubles + 3 * flams + 2 * both + 2 * (cross ? 1 : 0) + (triplet ? 0.5 : 0) + (beats > 4 ? 0.5 : 0);
  return { speed, offbeat, doubles, flams, both, triplet, cross, beats, closest: closestTaps(lesson), score };
}

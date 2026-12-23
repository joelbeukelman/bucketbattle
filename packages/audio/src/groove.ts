import { FLAM, lessonNotes, SPIRITED } from '@bb/battle';
import { rudimentBeats, type LessonDef } from '@bb/schema';

export type Hand = 'L' | 'R';
export interface Hit {
  /** Place in the loop, in steps. A flam's quiet tap falls between two. */
  step: number;
  hand: Hand;
  pad: 'low' | 'high';
  /** 0 to 1. */
  loudness: number;
}
export interface Groove {
  bpm: number;
  /** Steps in the loop, and in a beat. */
  steps: number;
  stepsPerBeat: number;
  hits: Hit[];
}

const LOUD = { grace: 0.3, plain: 0.6, accent: 1 };

/** What a musician plays on the street: a lesson of their own battle, so you hear what you're walking into. Low = left hand, high = right, as in the battle. */
export function streetGroove(lesson: Pick<LessonDef, 'pattern' | 'stepsPerBeat' | 'bpm'>): Groove {
  const { bpm, stepsPerBeat } = lesson;
  const beats = rudimentBeats(lesson);
  const steps = beats * stepsPerBeat;
  const early = (FLAM * bpm * stepsPerBeat) / 60;
  const accents = lesson.pattern.includes('>');
  const hits = lessonNotes(lesson, beats).map(
    (n): Hit => ({
      step: n.grace ? (n.step - early + steps) % steps : n.step,
      hand: n.pad === 'low' ? 'L' : 'R',
      pad: n.pad,
      loudness: n.grace ? LOUD.grace : n.accent || !accents ? LOUD.accent : LOUD.plain,
    }),
  );
  return { bpm, steps, stepsPerBeat, hits };
}

export const stepSeconds = (g: Groove) => 60 / g.bpm / g.stepsPerBeat;

/** Where a hand is in the loop: seconds since its last hit, until its next, and how loud that one looks. */
export function strokeAt(g: Groove, hand: Hand, seconds: number): { since: number; until: number; next: number } {
  const step = stepSeconds(g);
  const s = (((seconds / step) % g.steps) + g.steps) % g.steps;
  const at = { since: 9, until: 9, next: LOUD.plain };
  // Without accents every hit sounds full, but isn't swung like an accent.
  const flat = !g.hits.some((h) => h.loudness === LOUD.plain);
  for (const h of g.hits) {
    if (h.hand !== hand) continue;
    const d = (s - h.step + g.steps) % g.steps;
    at.since = Math.min(at.since, d * step);
    const until = (g.steps - d) * step;
    if (until < at.until) Object.assign(at, { until, next: flat ? Math.min(h.loudness, SPIRITED) : h.loudness });
  }
  return at;
}

/** Hits with absolute times in [from, to). Used by the scheduler and by visuals. */
export function hitsBetween(g: Groove, from: number, to: number): { time: number; hit: Hit }[] {
  const step = stepSeconds(g);
  const bar = step * g.steps;
  const out: { time: number; hit: Hit }[] = [];
  for (let b = Math.floor(from / bar); b * bar < to; b++) {
    for (const hit of g.hits) {
      const time = b * bar + hit.step * step;
      if (time >= from && time < to) out.push({ time, hit });
    }
  }
  return out;
}

import { FLAM, lessonNotes, SPIRITED } from '@bb/battle';
import { BACKING_BEATS, backingNotes, rudimentBeats, type BackingDef, type BackingVoice, type LessonDef, type SetDef } from '@bb/schema';

export type Hand = 'L' | 'R';
export interface Hit {
  /** Place in the loop, in steps. A flam's quiet tap falls between two. */
  step: number;
  hand: Hand;
  pad: 'low' | 'high';
  /** 0 to 1. */
  loudness: number;
}
/** A note of a band under the drums, in steps of its groove. */
export interface BandNote {
  step: number;
  voice: BackingVoice;
  midi: number;
  /** Steps long. */
  length: number;
}
export interface Groove {
  bpm: number;
  /** Steps in the loop, and in a beat. */
  steps: number;
  stepsPerBeat: number;
  hits: Hit[];
  /** A band playing along (a performer's song, ADR-0023). */
  notes?: BandNote[];
  /** Seconds on the clock where its first step falls; 0 if left out. */
  origin?: number;
  /** Played once from `origin`, not round and round. */
  once?: boolean;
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
  const s = ((((seconds - (g.origin ?? 0)) / step) % g.steps) + g.steps) % g.steps;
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
  const out: { time: number; hit: Hit }[] = [];
  laps(g, from, to, (start, step) => {
    for (const hit of g.hits) {
      const time = start + hit.step * step;
      if (time >= from && time < to) out.push({ time, hit });
    }
  });
  return out;
}

/** The band's notes that start in [from, to), with their times and lengths in seconds. */
export function notesBetween(g: Groove, from: number, to: number): { time: number; length: number; note: BandNote }[] {
  const out: { time: number; length: number; note: BandNote }[] = [];
  if (!g.notes?.length) return out;
  laps(g, from, to, (start, step) => {
    for (const note of g.notes!) {
      const time = start + note.step * step;
      if (time >= from && time < to) out.push({ time, length: note.length * step, note });
    }
  });
  return out;
}

/** Each time round the loop that may overlap [from, to): where it starts, and how long a step is. Only the first, for a groove played once. */
function laps(g: Groove, from: number, to: number, each: (start: number, step: number) => void) {
  const step = stepSeconds(g);
  const bar = step * g.steps;
  const origin = g.origin ?? 0;
  const first = g.once ? 0 : Math.floor((from - origin) / bar);
  const last = g.once ? 0 : Infinity;
  for (let b = first; b <= last && origin + b * bar < to; b++) each(origin + b * bar, step);
}

/** Steps in a beat that every song part fits on: triplets and sixteenths alike. */
export const SONG_STEPS = 12;

/**
 * A performer's song (ADR-0023) as one long groove: their drumming section by section, each section's fill in its last bar, and the band
 * of each section under it. `bands` are all the bands there are, by id.
 */
export function songGroove(set: SetDef, bands: readonly BackingDef[]): Groove {
  const { bpm } = set;
  const hits: Hit[] = [];
  const notes: BandNote[] = [];
  const early = (FLAM * bpm * SONG_STEPS) / 60;
  const bar = 4 * SONG_STEPS;
  let at = 0;
  const drum = (pattern: string, stepsPerBeat: SetDef['grooves'][string]['stepsPerBeat'], from: number, beats: number) => {
    const part = { pattern, stepsPerBeat, bpm };
    const k = SONG_STEPS / stepsPerBeat;
    const accents = pattern.includes('>');
    for (const n of lessonNotes(part, beats))
      hits.push({
        step: from + n.step * k - (n.grace ? early : 0),
        hand: n.pad === 'low' ? 'L' : 'R',
        pad: n.pad,
        loudness: n.grace ? LOUD.grace : n.accent || !accents ? LOUD.accent : LOUD.plain,
      });
  };
  for (const section of set.sections) {
    const beats = section.bars * 4;
    const fill = section.fill ? set.grooves[section.fill] : undefined;
    const groove = section.drums ? set.grooves[section.drums] : undefined;
    if (groove) drum(groove.pattern, groove.stepsPerBeat, at, fill ? beats - 4 : beats);
    if (fill) drum(fill.pattern, fill.stepsPerBeat, at + (section.bars - 1) * bar, 4);
    const band = section.band ? bands.find((b) => b.id === section.band) : undefined;
    if (band)
      for (let lap = 0; lap < beats; lap += BACKING_BEATS)
        for (const n of backingNotes(band))
          if (lap + n.beat < beats) notes.push({ step: at + (lap + n.beat) * SONG_STEPS, voice: n.voice, midi: n.midi, length: Math.min(n.length, beats - lap - n.beat) * SONG_STEPS });
    at += section.bars * bar;
  }
  return { bpm, steps: at, stepsPerBeat: SONG_STEPS, hits, notes };
}

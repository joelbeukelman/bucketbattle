import { BACKING_BEATS, backingNotes, rudimentBeats, rudimentStrokes, type BackingDef, type BackingVoice, type CurriculumDef, type LessonDef } from '@bb/schema';
import type { BattlePlan, Hit, Note, Pad, Round } from './rhythm';

/** Left hand plays the left drum, right hand the right one. */
const DRUM = { L: 'low', R: 'high' } as const;
const other = (pad: Pad): Pad => (pad === 'low' ? 'high' : 'low');

/** How far ahead of the main hit a flam's quiet tap lands, in seconds. */
export const FLAM = 0.03;
/** One thumb repeating faster than this, in seconds, falls apart. An estimate: check it on a phone. */
export const THUMB = 0.15;

export type Tier = CurriculumDef['tiers'][number];

export interface LessonNote extends Note {
  accent: boolean;
  /** The quiet first tap of a flam. */
  grace: boolean;
}
export interface LessonRound extends Round {
  notes: LessonNote[];
}
export interface LessonPlan extends BattlePlan {
  rounds: LessonRound[];
}

type Timed = Pick<LessonDef, 'pattern' | 'stepsPerBeat' | 'bpm'>;

/** The pattern, repeated to fill `beats`. `step` counts the lesson's own grid. */
export function lessonNotes(lesson: Timed, beats: number): LessonNote[] {
  const length = rudimentBeats(lesson);
  const second = 60 / lesson.bpm;
  const strokes = rudimentStrokes(lesson);
  const notes: LessonNote[] = [];
  for (let from = 0; from < beats - 1e-9; from += length)
    for (const s of strokes) {
      const beat = from + s.beat;
      if (beat >= beats - 1e-9) break;
      const note = { step: Math.round(beat * lesson.stepsPerBeat), time: beat * second };
      const pad = DRUM[s.hand];
      if (s.ornament === 'flam') notes.push({ ...note, time: note.time - FLAM, pad: other(pad), accent: false, grace: true });
      notes.push({ ...note, pad, accent: s.accent, grace: false });
    }
  return notes;
}

/** The shortest time one thumb gets between two taps, with the pattern looping. */
export function closestTaps(lesson: Timed): number {
  const notes = lessonNotes(lesson, rudimentBeats(lesson) * 2);
  let closest = Infinity;
  for (const pad of ['low', 'high'] as const) {
    const times = notes.filter((n) => n.pad === pad).map((n) => n.time).sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) closest = Math.min(closest, times[i]! - times[i - 1]!);
  }
  return closest;
}

/** A tap can only ever be close enough to one note, however fast the pattern is. */
export const lessonWindow = (lesson: Timed) => Math.min(0.14, closestTaps(lesson) * 0.45);

/** One bar of count-in, then you trade turns with your teacher until the lesson's bars are used up. */
export function planLesson(lesson: Timed, { bars, turn }: Tier): LessonPlan {
  const beat = 60 / lesson.bpm;
  const length = turn * 4 * beat;
  const notes = lessonNotes(lesson, turn * 4);
  const window = lessonWindow(lesson);
  const rounds = Array.from({ length: Math.max(1, Math.floor(bars / (turn * 2))) }, (_, i): LessonRound => {
    const call = 4 * beat + i * 2 * length;
    return { start: i ? call : 0, call, reply: call + length, end: call + 2 * length, bars: turn, notes };
  });
  return { rounds, beat, window, end: rounds.at(-1)!.end + window };
}

/** How early (below zero) or late the taps of a round land on average, in seconds. Null when none came close. A flam's quiet tap doesn't count: with both thumbs together it is always late. */
export function drift({ window }: BattlePlan, round: LessonRound, hits: Hit[]): number | null {
  const off = hits.flatMap((h) => {
    const near = round.notes.filter((n) => n.pad === h.pad && !n.grace).map((n) => h.time - round.reply - n.time);
    const best = near.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity);
    return Math.abs(best) <= window ? [best] : [];
  });
  return off.length ? off.reduce((a, b) => a + b, 0) / off.length : null;
}

/** What makes a lesson unplayable, in words. Empty when it's fine. */
export function lessonProblems(lesson: Timed, { turn }: Tier): string[] {
  const problems: string[] = [];
  const beats = rudimentBeats(lesson);
  if ((turn * 4) % beats) problems.push(`The pattern is ${beats} beats long, which doesn’t fit evenly into a ${turn} bar turn.`);
  const closest = closestTaps(lesson);
  if (closest < THUMB - 1e-9) problems.push(`One thumb has to tap twice within ${Math.round(closest * 1000)} ms; the limit is ${THUMB * 1000}. Slow it down or spread the notes between the hands.`);
  return problems;
}

/** How hard each kind of tap is played. */
const LOUD = { grace: 0.35, plain: 0.6, accent: 1 };

/** A sound to play: a drum, a click of the metronome, or a note of the backing. */
export type Cue = { at: number } & ({ pad: Pad; loudness: number } | { click: 'bar' | 'beat' } | { voice: BackingVoice; midi: number; length: number });
/** What to play. With a `period`, it goes round for ever. */
export interface Track {
  cues: Cue[];
  period?: number;
}

const drumCues = (notes: LessonNote[], from: number): Cue[] => notes.map((n) => ({ at: from + n.time, pad: n.pad, loudness: n.grace ? LOUD.grace : n.accent ? LOUD.accent : LOUD.plain }));
const clicks = (beats: number, beat: number): Cue[] => Array.from({ length: beats }, (_, i) => ({ at: i * beat, click: i % 4 ? 'beat' : 'bar' }));

/** The backing, from `from` seconds on, round and round for `beats`. */
function backingCues(backing: BackingDef, beat: number, from: number, beats: number): Cue[] {
  const notes = backingNotes(backing);
  const cues: Cue[] = [];
  for (let lap = 0; lap < beats; lap += BACKING_BEATS)
    for (const { voice, midi, beat: at, length } of notes) if (lap + at < beats) cues.push({ at: from + (lap + at) * beat, voice, midi, length: length * beat });
  return cues;
}

/** The lesson on its own, round and round. With a backing, `beats` must be a multiple of `BACKING_BEATS`. */
export function loopTrack(lesson: Timed, beats: number, click: boolean, backing?: BackingDef): Track {
  const beat = 60 / lesson.bpm;
  return { cues: [...drumCues(lessonNotes(lesson, beats), 0), ...(click ? clicks(beats, beat) : []), ...(backing ? backingCues(backing, beat, 0, beats) : [])], period: beats * beat };
}

/** The teacher's half of a lesson. The count-in always clicks; the backing comes in after it. */
export function lessonTrack(plan: LessonPlan, click: boolean, backing?: BackingDef): Track {
  const beats = Math.round(plan.rounds.at(-1)!.end / plan.beat);
  return { cues: [...plan.rounds.flatMap((r) => drumCues(r.notes, r.call)), ...clicks(click ? beats : 4, plan.beat), ...(backing ? backingCues(backing, plan.beat, 4 * plan.beat, beats - 4) : [])] };
}

/** Who plays the track's backing, if it has one. */
export const playersOf = (track: Track): BackingVoice[] => [...new Set(track.cues.flatMap((c) => ('voice' in c ? [c.voice] : [])))];

/** The cues due from `from` up to `to`, in seconds since the start. */
export function cuesBetween({ cues, period }: Track, from: number, to: number): Cue[] {
  if (!period) return cues.filter((c) => c.at >= from && c.at < to);
  const due: Cue[] = [];
  // One lap more: a flam on the first beat belongs just before it.
  for (let lap = Math.max(0, Math.floor(from / period)); lap * period < to + FLAM; lap++) for (const c of cues) if (c.at + lap * period >= from && c.at + lap * period < to) due.push({ ...c, at: c.at + lap * period });
  return due;
}

/** The same rhythm written on another grid. Steps that would share a place keep the first one. */
export function regrid({ pattern, stepsPerBeat }: Pick<LessonDef, 'pattern' | 'stepsPerBeat'>, to: LessonDef['stepsPerBeat']): string {
  const steps = pattern.split(' ');
  const out = Array<string>((steps.length / stepsPerBeat) * to).fill('-');
  steps.forEach((s, i) => {
    const at = Math.floor((i * to) / stepsPerBeat + 1e-9);
    if (s !== '-' && out[at] === '-') out[at] = s;
  });
  return out.join(' ');
}

/** Longer repeats the pattern, shorter cuts it off. */
export function withBeats({ pattern, stepsPerBeat }: Pick<LessonDef, 'pattern' | 'stepsPerBeat'>, beats: number): string {
  const steps = pattern.split(' ');
  return Array.from({ length: beats * stepsPerBeat }, (_, i) => steps[i % steps.length]!).join(' ');
}

/** What one hand does on a step, in the order a click goes through them. */
export const HAND_STATES = ['off', 'on', 'accent', 'flam'] as const;
export type HandState = (typeof HAND_STATES)[number];
export function handState(step: string, hand: 'L' | 'R'): HandState {
  const last = step.at(-1);
  if (last !== hand && last !== 'B') return 'off';
  return step.includes('f') ? 'flam' : step[0] === '>' ? 'accent' : 'on';
}
/** Click a hand on a step to go to its next state. Both hands together have no flam: that is already two taps. */
export function cycleHand(step: string, hand: 'L' | 'R'): string {
  const other = hand === 'L' ? 'R' : 'L';
  const state = handState(step, hand);
  const both = handState(step, other) !== 'off';
  if (state === 'off') return both ? `${step[0] === '>' ? '>' : ''}B` : hand;
  if (state === 'on') return `>${both ? 'B' : hand}`;
  if (both) return other;
  return state === 'accent' ? `f${hand}` : '-';
}

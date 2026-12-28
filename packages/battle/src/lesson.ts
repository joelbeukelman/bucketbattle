import { BACKING_BEATS, backingNotes, rudimentBeats, rudimentStrokes, type BackingDef, type BackingVoice, type CurriculumDef, type LessonDef } from '@bb/schema';
import { LAG_MAX, type BattlePlan, type Hit, type Note, type Pad, type Round } from './rhythm';
import { vary, type Move } from './vary';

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
  /** How each bar of this turn differs from the pattern as written (ADR-0016); absent when it is played plain all through. */
  moves?: (Move | null)[];
  /** The whole turn as a pattern on the lesson's grid, when it is a phrase of its own. */
  pattern?: string;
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

/** How far off a tap may be: the tier's margin, or less where notes come fast. Early tiers forgive more. */
export const lessonWindow = (lesson: Timed, { margin, share }: Pick<Tier, 'margin' | 'share'>) => Math.min(margin, closestTaps(lesson) * share);

/** Beats that count you off between their turn and yours. */
const COUNT_OFF = 4;

/** Each round its own phrase (`vary`): the seed for this battle, and its earlier lessons to borrow from. */
export interface Varied {
  seed: number;
  others: readonly Timed[];
  /** Gentle changes only, as at the corner (`Tier.gentle`). */
  gentle?: boolean;
  /** The battle's next song: the second round looks ahead to it. */
  next?: Timed;
}

/** One bar of count-in, then you trade turns with your teacher until the bars are used up. Count-offs come on top. */
function trade(lesson: Timed, tier: Tier, from: number, varied?: Varied): LessonRound[] {
  const { bars, turn } = tier;
  const beat = 60 / lesson.bpm;
  const length = turn * 4 * beat;
  const plain = lessonNotes(lesson, turn * 4);
  const window = lessonWindow(lesson, tier);
  return Array.from({ length: Math.max(1, Math.floor(bars / (turn * 2))) }, (_, i): LessonRound => {
    const call = from + 4 * beat + i * (2 * length + COUNT_OFF * beat);
    const ready = call + length;
    const reply = ready + COUNT_OFF * beat;
    const round = { start: i ? call : from, call, ready, reply, end: reply + length, bars: turn, beat, window };
    if (!varied) return { ...round, notes: plain };
    const v = vary(lesson, turn * 4, i, varied.seed * 7919 + i * 131 + Math.round(from * 10), varied.others, { gentle: varied.gentle, next: varied.next });
    const grid = (v.stepsPerBeat ?? lesson.stepsPerBeat) as Timed['stepsPerBeat'];
    // A look ahead at a quicker song is timed like that song.
    const timed = v.quicker && varied.next ? Math.min(window, lessonWindow({ ...varied.next, bpm: lesson.bpm }, tier)) : window;
    return { ...round, window: timed, notes: lessonNotes({ ...lesson, pattern: v.pattern, stepsPerBeat: grid }, turn * 4), moves: v.moves, pattern: v.pattern };
  });
}
const planOf = (rounds: LessonRound[]): LessonPlan => ({ rounds, end: rounds.at(-1)!.end + rounds.at(-1)!.window + LAG_MAX });

/** With a `seed`, every turn is a phrase of its own, as in a battle (ADR-0016). */
export const planLesson = (lesson: Timed, tier: Tier, seed?: number): LessonPlan => planOf(trade(lesson, tier, 0, seed === undefined ? undefined : { seed, others: [], gentle: tier.gentle }));

/** How much slower a battle's first round is than the lesson it introduces. */
export const SLOW = 0.75;

/** A stretch of a battle with one pattern at one speed. */
export interface Stretch {
  /** Index into the battle's lessons. */
  lesson: number;
  /** The first try: slow, played as written. */
  slow: boolean;
  rounds: LessonRound[];
}

/**
 * A whole battle: the first lesson once through slowly, then every lesson as a full track. Tracks have an even
 * number of rounds, so with the slow one the total is odd and nobody ties.
 * With a `seed`, every full-speed round is a phrase of its own (ADR-0016), different each seed; the slow one stays as written.
 */
export function planBattle(lessons: readonly Timed[], tier: Tier, seed?: number): LessonPlan & { parts: Stretch[] } {
  const parts: Stretch[] = [];
  const add = (lesson: number, slow: boolean) => {
    const l = lessons[lesson]!;
    const from = parts.at(-1)?.rounds.at(-1)!.end ?? 0;
    const varied = seed === undefined ? undefined : { seed: seed + lesson * 977, others: lessons.slice(0, lesson), gentle: tier.gentle, next: lessons[lesson + 1] };
    parts.push({ lesson, slow, rounds: slow ? trade({ ...l, bpm: l.bpm * SLOW }, { ...tier, bars: tier.turn * 2 }, from) : trade(l, tier, from, varied) });
  };
  add(0, true);
  lessons.forEach((_, i) => add(i, false));
  return { ...planOf(parts.flatMap((p) => p.rounds)), parts };
}

/** One lesson slowly, with only the click: twice round, to get a missed round into your hands. */
export function planPractice(lessons: readonly Timed[], tier: Tier, lesson: number): LessonPlan & { parts: Stretch[] } {
  const l = lessons[lesson]!;
  const rounds = trade({ ...l, bpm: l.bpm * SLOW }, { ...tier, bars: tier.turn * 4 }, 0);
  return { ...planOf(rounds), parts: [{ lesson, slow: true, rounds }] };
}

/** How early (below zero) or late the taps of a round land on average, in seconds. Null when none came close. A flam's quiet tap doesn't count: with both thumbs together it is always late. */
export function drift(round: LessonRound, hits: Hit[]): number | null {
  const off = hits.flatMap((h) => {
    const near = round.notes.filter((n) => n.pad === h.pad && !n.grace).map((n) => h.time - round.reply - n.time);
    const best = near.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity);
    return Math.abs(best) <= round.window ? [best] : [];
  });
  return off.length ? off.reduce((a, b) => a + b, 0) / off.length : null;
}

/** What makes a lesson unplayable, in words. Empty when it's fine. */
export function lessonProblems(lesson: Timed, { turn }: Pick<Tier, 'turn'>): string[] {
  const problems: string[] = [];
  const beats = rudimentBeats(lesson);
  if ((turn * 4) % beats) problems.push(`The pattern is ${beats} beats long, which doesn’t fit evenly into a ${turn} bar turn.`);
  const closest = closestTaps(lesson);
  if (closest < THUMB - 1e-9) problems.push(`One thumb has to tap twice within ${Math.round(closest * 1000)} ms; the limit is ${THUMB * 1000}. Slow it down or spread the notes between the hands.`);
  return problems;
}

/** How hard each kind of tap is played. */
export const LOUD = { grace: 0.35, plain: 0.6, accent: 1 };

/** A sound to play: a drum, a click of the metronome, or a note of the backing. */
export type Cue = { at: number } & ({ pad: Pad; loudness: number } | { click: 'bar' | 'beat' | 'count' } | { voice: BackingVoice; midi: number; length: number });
/** What to play. With a `period`, it goes round for ever. */
export interface Track {
  cues: Cue[];
  period?: number;
}

/** How big a plain hit looks in a pattern without accents: there's nothing to save the arms for. */
export const SPIRITED = 0.8;
export const loudnessOf = (n: LessonNote) => (n.grace ? LOUD.grace : n.accent ? LOUD.accent : LOUD.plain);
const drumCues = (notes: LessonNote[], from: number): Cue[] => notes.map((n) => ({ at: from + n.time, pad: n.pad, loudness: loudnessOf(n) }));
const clicks = (beats: number, beat: number, from = 0): Cue[] => Array.from({ length: beats }, (_, i) => ({ at: from + i * beat, click: i % 4 ? 'beat' : 'bar' }));

/** The backing, from `from` seconds on, round and round for `beats`. Nothing rings on past them. */
function backingCues(backing: BackingDef, beat: number, from: number, beats: number): Cue[] {
  const notes = backingNotes(backing);
  const cues: Cue[] = [];
  for (let lap = 0; lap < beats; lap += BACKING_BEATS)
    for (const { voice, midi, beat: at, length } of notes) if (lap + at < beats) cues.push({ at: from + (lap + at) * beat, voice, midi, length: Math.min(length, beats - lap - at) * beat });
  return cues;
}

/** The lesson on its own, round and round. With a backing, `beats` must be a multiple of `BACKING_BEATS`. */
export function loopTrack(lesson: Timed, beats: number, click: boolean, backing?: BackingDef): Track {
  const beat = 60 / lesson.bpm;
  return { cues: [...drumCues(lessonNotes(lesson, beats), 0), ...(click ? clicks(beats, beat) : []), ...(backing ? backingCues(backing, beat, 0, beats) : [])], period: beats * beat };
}

/**
 * The backing for a whole stretch. It never stops, through the count-in, both turns and every count-off, so the player can settle into the
 * groove, and every turn, theirs and yours, starts on the top of the loop: the band's downbeat is the turn's downbeat (user, 2026-12-28).
 * A turn is a whole number of loops (two or four bars); the count-in and each one-bar count-off play the loop's last bar, which leads back
 * to its top. Before, the loop simply ran on, and a one-bar count-off put every other turn in the middle of it. Every note sits on the
 * stretch's own beat, so a change of tempo starts a new stretch.
 */
function grooveCues(backing: BackingDef, rounds: readonly LessonRound[]): Cue[] {
  const { beat } = rounds[0]!;
  const loop = BACKING_BEATS * beat;
  /** The loop with its top at `top`, round and round, from `from` up to `to`. A note cut off at `to`; one begun before `from` left out. */
  const piece = (top: number, from: number, to: number) => {
    const laps = Math.ceil((top - from) / loop - 1e-9);
    const first = top - laps * loop;
    return backingCues(backing, beat, first, Math.round((to - first) / beat)).filter((c) => c.at >= from - 1e-6);
  };
  return rounds.flatMap((r) => [
    // The count-in (or the end of the turn before): the last bar, into the top.
    ...piece(r.call, r.start, r.call),
    ...piece(r.call, r.call, r.ready),
    ...piece(r.reply, r.ready, r.reply),
    ...piece(r.reply, r.reply, r.end),
  ]);
}

/** The teacher's half of a stretch of rounds. The count-in and the count-offs always click, over the backing, which plays on throughout. */
function teach(rounds: LessonRound[], click: boolean, backing?: BackingDef): Cue[] {
  const { start, beat } = rounds[0]!;
  const end = rounds.at(-1)!.end;
  const beats = Math.round((end - start) / beat);
  const counting = (at: number) => rounds.some((r) => at > r.ready - 1e-6 && at < r.reply - 1e-6);
  return [
    ...rounds.flatMap((r) => drumCues(r.notes, r.call)),
    ...clicks(click ? beats : 4, beat, start).filter((c) => !counting(c.at)),
    ...rounds.flatMap((r) => Array.from({ length: COUNT_OFF }, (_, i): Cue => ({ at: r.ready + i * beat, click: 'count' }))),
    ...(backing ? grooveCues(backing, rounds) : []),
  ];
}

export const lessonTrack = (plan: LessonPlan, click: boolean, backing?: BackingDef): Track => ({ cues: teach(plan.rounds, click, backing) });

/** Everything they play in a battle. `backings` go with its lessons, the slow round's too, at its own tempo. */
export const battleTrack = ({ parts }: { parts: Stretch[] }, backings: readonly (BackingDef | undefined)[]): Track => ({
  cues: parts.flatMap((p) => teach(p.rounds, true, backings[p.lesson])),
});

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

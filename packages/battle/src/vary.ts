import { rudimentBeats, type LessonDef } from '@bb/schema';
import { closestTaps, regrid, withBeats } from './lesson';

type Timed = Pick<LessonDef, 'pattern' | 'stepsPerBeat' | 'bpm'>;

/**
 * A turn as a phrase, not a loop (ADR-0016). The plain way, a two-bar turn is the lesson's pattern four times over, the same every round.
 * Here each round says the pattern once as written, so you know what you're learning, then answers it: the other hand leads, the accents
 * move, a beat is left out, it starts from the middle, or it borrows a bar from an easier lesson earlier in the battle. The last bar lands.
 *
 * Nothing here makes a turn harder to play than its lesson: every change is checked so that no thumb has less time between two taps
 * than the plain pattern already asks for, so the timing window (`lessonWindow`) still fits. The second round of a lesson changes more
 * than the first, and the lessons still come in the curriculum's order, so the battle still climbs.
 */

/** Ways one bar of a phrase can differ from the pattern. */
export type Move = 'mirror' | 'accents' | 'space' | 'rotate' | 'borrow' | 'land';
/** The first round of a lesson keeps to these; the second may use any. */
const GENTLE: Move[] = ['accents', 'space', 'mirror'];
const BOLD: Move[] = ['mirror', 'rotate', 'borrow', 'accents', 'space'];

function random(seed: number) {
  let a = (seed * 2654435761 + 1013904223) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffled = <T>(all: readonly T[], next: () => number) => {
  const out = [...all];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

const isNote = (s: string) => s !== '-';
const plain = (s: string) => s.replace(/^>/, '');
const accented = (s: string) => (isNote(s) ? `>${plain(s)}` : s);
const swap = (s: string) => s.replace(/[LR]$/, (h) => (h === 'L' ? 'R' : 'L'));

/** What a bar becomes under one move, or null where the move makes no sense for it. `spb` steps a beat. */
function apply(move: Move, cell: string[], spb: number, next: () => number, borrowed: string[] | null): string[] | null {
  const notes = cell.flatMap((s, i) => (isNote(s) ? [i] : []));
  if (!notes.length) return null;
  switch (move) {
    case 'mirror':
      return cell.some((s) => /[LR]$/.test(s)) ? cell.map(swap) : null;
    case 'accents': {
      const had = notes.filter((i) => cell[i]![0] === '>');
      const bare = cell.map(plain);
      if (had.length) {
        // Each accent moves on to the next note.
        const to = new Set(had.map((i) => notes[(notes.indexOf(i) + 1) % notes.length]!));
        return bare.map((s, i) => (to.has(i) ? accented(s) : s));
      }
      // No accents yet: on every beat, or on every off-beat where there are notes there.
      const off = spb % 2 === 0 && next() < 0.5 ? spb / 2 : 0;
      const at = notes.filter((i) => i % spb === off);
      return at.length ? bare.map((s, i) => (at.includes(i) ? accented(s) : s)) : null;
    }
    case 'space': {
      // One beat, not the first, keeps only its first note.
      const beats = cell.length / spb;
      const choices = Array.from({ length: beats - 1 }, (_, b) => b + 1).filter((b) => cell.slice(b * spb, (b + 1) * spb).filter(isNote).length > 1);
      if (!choices.length) return null;
      const b = choices[Math.floor(next() * choices.length)]!;
      let kept = false;
      return cell.map((s, i) => {
        if (i < b * spb || i >= (b + 1) * spb || !isNote(s)) return s;
        if (kept) return '-';
        kept = true;
        return s;
      });
    }
    case 'rotate': {
      if (cell.length < 4 || cell.length % 2) return null;
      const half = cell.length / 2;
      return [...cell.slice(half), ...cell.slice(0, half)];
    }
    case 'borrow':
      return borrowed;
    case 'land': {
      // Halfway through, one big note on the leading hand, then quiet: the turn is over.
      const half = Math.max(spb, Math.floor(cell.length / 2 / spb) * spb);
      if (half >= cell.length) return null;
      // The hand the sticking comes round to: the other one from the last note before it.
      const before = notes.filter((i) => i < half).at(-1);
      const last = before === undefined ? null : plain(cell[before]!).replace(/^[fdz]/, '');
      const lead = last === 'L' ? 'R' : last === 'R' ? 'L' : plain(cell[notes[0]!]!).replace(/^[fdz]/, '');
      return cell.map((s, i) => (i < half ? s : i === half ? `>${lead}` : '-'));
    }
  }
}

/** The shortest gap one thumb gets anywhere in `pattern` played once through. */
function tightest(pattern: string, l: Timed) {
  return closestTaps({ ...l, pattern: `${pattern} ${Array(pattern.split(' ').length).fill('-').join(' ')}` });
}

/** A bar of an earlier lesson, on this lesson's grid, if it fits it exactly. */
function borrowFrom(others: readonly Timed[], l: Timed, length: number, next: () => number): string[] | null {
  const fits = others.filter((o) => o.pattern !== l.pattern && l.stepsPerBeat % o.stepsPerBeat === 0);
  if (!fits.length) return null;
  const o = fits[Math.floor(next() * fits.length)]!;
  const on = regrid(o, l.stepsPerBeat);
  return withBeats({ pattern: on, stepsPerBeat: l.stepsPerBeat }, length / l.stepsPerBeat).split(' ');
}

export interface Variation {
  /** The whole turn, on the lesson's grid. */
  pattern: string;
  /** What happened to each bar; null for a bar played as written. */
  moves: (Move | null)[];
}

/**
 * The pattern for one turn of `beats`. `round` 0 is a lesson's first round in a battle, 1 its second. `others` are the battle's earlier
 * lessons, to borrow from. The same `seed` always gives the same phrase.
 */
export function vary(lesson: Timed, beats: number, round: number, seed: number, others: readonly Timed[] = []): Variation {
  const spb = lesson.stepsPerBeat;
  // A bar of the phrase is the pattern, or half of it where the turn would otherwise hold only one or two: a four-beat pattern
  // in a two-bar turn says two things, not one.
  const length = rudimentBeats(lesson);
  const halve = beats / length < 4 && length >= 2 && length % 2 === 0;
  const cellSteps = Math.round((halve ? length / 2 : length) * spb);
  const whole = withBeats(lesson, beats).split(' ');
  const cells = Array.from({ length: Math.max(1, Math.round(whole.length / cellSteps)) }, (_, i) => whole.slice(i * cellSteps, (i + 1) * cellSteps));
  const limit = closestTaps(lesson) - 1e-9;
  const next = random(seed);
  const moves: (Move | null)[] = cells.map(() => null);
  const ok = (trial: string[][]) => tightest(trial.flat().join(' '), lesson) >= limit;

  /** Try moves in turn on bar `at`; keep the first that plays. */
  const change = (at: number, from: Move[]) => {
    for (const move of from) {
      const cell = apply(move, cells[at]!, spb, next, move === 'borrow' ? borrowFrom(others, lesson, cellSteps, next) : null);
      if (!cell || cell.join(' ') === cells[at]!.join(' ')) continue;
      const trial = cells.map((c, i) => (i === at ? cell : c));
      if (!ok(trial)) continue;
      cells[at] = cell;
      moves[at] = move;
      return true;
    }
    return false;
  };

  if (cells.length === 1) {
    // One bar is the whole turn: only the accents can move without losing the pattern.
    if (round > 0) change(0, ['accents']);
  } else {
    const last = cells.length - 1;
    // The pattern is always said once as written first: one bar, or two halves.
    const kept = halve ? 2 : 1;
    const middle = Array.from({ length: Math.max(0, last - kept) }, (_, i) => i + kept);
    const changes = round === 0 ? Math.min(1, middle.length) : Math.min(2, middle.length);
    // Later bars first: the phrase states the pattern, then answers it.
    const order = round === 0 ? [...middle].reverse() : shuffled(middle, next);
    let done = 0;
    for (const at of order) if (done < changes && change(at, shuffled(round === 0 ? GENTLE : BOLD, next))) done++;
    // The last bar: the first round lands; the second lands half the time and otherwise answers too, always where there is little else to change.
    if (round === 0 || (middle.length > 1 && next() < 0.5)) change(last, ['land']);
    else if (!change(last, shuffled(BOLD, next))) change(last, ['land']);
  }
  return { pattern: cells.flat().join(' '), moves };
}

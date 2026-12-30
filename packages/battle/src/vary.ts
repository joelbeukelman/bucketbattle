import { rudimentBeats, type LessonDef } from '@bb/schema';
import { closestTaps, regrid, THUMB, withBeats } from './lesson';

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
export type Move = 'mirror' | 'accents' | 'space' | 'rotate' | 'borrow' | 'land' | 'preview';
/** The first round of a lesson keeps to these; the second may use any. */
const GENTLE: Move[] = ['accents', 'space', 'mirror'];
const BOLD: Move[] = ['mirror', 'rotate', 'borrow', 'accents', 'space'];
/** The second round at a gentle tier (the corner): the gentle three, or a bar of an easier song. Nothing starts from its middle. */
const SOFT: Move[] = ['accents', 'space', 'mirror', 'borrow'];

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
    case 'preview':
      // Made from the next song, not from this bar (`preview`).
      return null;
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
  /** The whole turn, on the lesson's grid, or on `stepsPerBeat` where a preview needed a finer one. */
  pattern: string;
  /** The grid of `pattern`, where it isn't the lesson's: a preview of a song on another grid (triplets after sixteenths). */
  stepsPerBeat?: number;
  /** The preview plays the next song at its own speed, quicker than this one: time the round with the next song's window. */
  quicker?: boolean;
  /** What happened to each bar; null for a bar played as written. */
  moves: (Move | null)[];
}

/**
 * The pattern for one turn of `beats`. `round` 0 is a lesson's first round in a battle, 1 its second. `others` are the battle's earlier
 * lessons, to borrow from. The same `seed` always gives the same phrase.
 * `gentle` keeps the second round to the gentle changes too (the corner and season 1). `next` is the battle's next song: the second
 * round gives a bar of it before it lands, so each song leads into the next instead of going round again (user, 2026-12-28).
 */
export function vary(lesson: Timed, beats: number, round: number, seed: number, others: readonly Timed[] = [], { gentle = false, next: coming }: VaryOptions = {}): Variation {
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
    // A long turn (season 3's four bars of a one-beat pattern) gets more changes, so it isn't the same beat sixteen times.
    const changes = Math.min(middle.length, round === 0 ? Math.max(1, Math.ceil(middle.length / 6)) : Math.max(2, Math.ceil(middle.length / 3)));
    // Later bars first: the phrase states the pattern, then answers it.
    const order = round === 0 ? [...middle].reverse() : shuffled(middle, next);
    let done = 0;
    const later = gentle ? SOFT : BOLD;
    for (const at of order) if (done < changes && change(at, shuffled(round === 0 ? GENTLE : later, next))) done++;
    // The last bar: the first round lands; the second lands half the time and otherwise answers too, always where there is little else to change.
    if (round === 0 || (middle.length > 1 && next() < 0.5)) change(last, ['land']);
    else if (!change(last, shuffled(later, next))) change(last, ['land']);
    // The second round looks ahead: the bar before the end is the next song, then it lands.
    if (round > 0 && coming && middle.length) {
      const ahead = preview(cells, middle.at(-1)!, lesson, coming);
      if (ahead) {
        moves[middle.at(-1)!] = 'preview';
        if (moves[last] !== 'land' && moves[last] !== null) {
          const landed = apply('land', ahead.cells[last]!, ahead.grid, next, null);
          if (landed && tightest([...ahead.cells.slice(0, last), landed].flat().join(' '), { ...lesson, stepsPerBeat: ahead.grid as Timed['stepsPerBeat'] }) >= ahead.limit) {
            ahead.cells[last] = landed;
            moves[last] = 'land';
          }
        }
        return { pattern: ahead.cells.flat().join(' '), moves, quicker: ahead.quicker, ...(ahead.grid === spb ? {} : { stepsPerBeat: ahead.grid }) };
      }
    }
  }
  return { pattern: cells.flat().join(' '), moves };
}

export interface VaryOptions {
  gentle?: boolean;
  /** The battle's next song, to look ahead to. */
  next?: Timed;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Grids a phrase may be written on: the lessons' own, and twelve for sixteenths and triplets together. */
const GRIDS = [2, 3, 4, 6, 8, 12];

/**
 * The turn with bar `at` replaced by the start of the next song, on a grid both fit, at this song's tempo. First like every other change:
 * no thumb gets less time than this song already asks for, so where the next song is quicker its notes that come too fast are left out and
 * the bar brings its rhythm, sticking and accents but not its speed. Where too little would be left (plain flams before a flamacue), the
 * bar is the next song as written, and `quicker` says so: that round's timing window is then the next song's. Null where they share no grid.
 */
function preview(cells: string[][], at: number, lesson: Timed, coming: Timed) {
  const spb = lesson.stepsPerBeat;
  const grid = (spb * coming.stepsPerBeat) / gcd(spb, coming.stepsPerBeat);
  if (!GRIDS.includes(grid) || coming.pattern === lesson.pattern) return null;
  const to = grid as Timed['stepsPerBeat'];
  const on = { ...lesson, stepsPerBeat: to };
  const up = (cell: string[]) => (grid === spb ? [...cell] : regrid({ pattern: cell.join(' '), stepsPerBeat: spb }, to).split(' '));
  const beats = cells[at]!.length / spb;
  const full = withBeats({ pattern: regrid(coming, to), stepsPerBeat: to }, beats).split(' ');
  const turn = cells.map(up);
  const same = (bar: string[]) => bar.join(' ') === turn[at]!.join(' ');
  const plays = (bar: string[], limit: number) => tightest(turn.map((c, k) => (k === at ? bar : c)).flat().join(' '), on) >= limit;
  const mine = Math.max(THUMB, closestTaps(lesson)) - 1e-9;
  // Note by note, keeping each one that leaves every thumb enough time.
  const bar = full.map(() => '-');
  for (let i = 0; i < full.length; i++) {
    if (!isNote(full[i]!)) continue;
    bar[i] = full[i]!;
    if (!plays(bar, mine)) bar[i] = '-';
  }
  const kept = bar.filter(isNote).length;
  if (kept >= 2 && kept >= full.filter(isNote).length / 2 && !same(bar)) {
    turn[at] = bar;
    return { cells: turn, grid, limit: mine, quicker: false };
  }
  const theirs = Math.max(THUMB, Math.min(closestTaps(lesson), closestTaps({ ...coming, bpm: lesson.bpm }))) - 1e-9;
  if (same(full) || !plays(full, theirs)) return null;
  turn[at] = full;
  return { cells: turn, grid, limit: theirs, quicker: true };
}

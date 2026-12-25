import type { StopOf } from '@bb/schema';
import { dice } from './sets/kit';

/**
 * Extra Life's machine (ADR-0015). Visitors come down three lanes, a row every step, and land on the beat; hit the button under one as it lands.
 * Three get past you and it is over. Everything here is worked out from times on the game's own clock: 0 is the first beat of wave one.
 */
export interface Visitor {
  /** When it lands. */
  at: number;
  lane: number;
  wave: number;
}
export interface Wave {
  from: number;
  /** Seconds a step: every wave is a little quicker. */
  step: number;
}
export interface Course {
  visitors: readonly Visitor[];
  waves: readonly Wave[];
}
/** Steps in a wave, and the breath after it. */
const LONG = 16;
const REST = 4;
const WAVES = 30;
const QUICKER = 1.055;
const QUICKEST = 1.6;
export const LIVES = 3;
/** Rows it comes down before it lands. */
export const ROWS = 4;

/** The same visitors for the same seed. Each wave is a rhythm you know and one you don't; after the last, any of the harder ones. */
export function courseOf(stop: StopOf<'march'>, seed: number): Course {
  const pick = dice(1 + (seed % 2147483646));
  const { rhythms } = stop;
  const visitors: Visitor[] = [];
  const waves: Wave[] = [];
  let from = 0;
  let lanes: number[] = [];
  for (let w = 0; w < WAVES; w++) {
    const step = 30 / stop.bpm / Math.min(QUICKEST, QUICKER ** w);
    const hard = () => rhythms.length - 1 - pick(3);
    const bars = w + 1 < rhythms.length ? [w, w + 1] : [hard(), hard()];
    [...bars.map((b) => rhythms[b]!).join('')].forEach((c, n) => {
      if (c !== 'x') return;
      let lane = pick(3);
      // Never the same three times running.
      if (lanes.length === 2 && lanes.every((l) => l === lane)) lane = (lane + 1 + pick(2)) % 3;
      lanes = [...lanes.slice(-1), lane];
      visitors.push({ at: from + n * step, lane, wave: w });
    });
    waves.push({ from, step });
    from += (LONG + REST) * step;
  }
  return { visitors, waves };
}
export const waveAt = ({ waves }: Course, t: number) => Math.max(0, waves.filter((w) => t >= w.from - ROWS * w.step).length - 1);
/** When the n-th step of the march falls, counting from the first of wave one. */
export function stepTime({ waves }: Course, n: number): number {
  const w = Math.min(waves.length - 1, Math.max(0, Math.floor((n + ROWS) / (LONG + REST))));
  return waves[w]!.from + (n - w * (LONG + REST)) * waves[w]!.step;
}

export interface March {
  /** What became of each visitor so far, by its place in the course. */
  met: Readonly<Record<number, { how: 'hit' | 'missed'; at: number; paid: number }>>;
  lives: number;
  /** Hits in a row. */
  streak: number;
  score: number;
  wave: number;
  /** Nobody got past in this wave: you get a life back. */
  clean: boolean;
  /** Each button sticks for a moment after hitting nothing, until then. So hitting all three gets you nowhere. */
  stuck: readonly number[];
}
export const FRESH: March = { met: {}, lives: LIVES, streak: 0, score: 0, wave: 0, clean: true, stuck: [-9, -9, -9] };

/** Seconds early or late that still counts. Never as far as the next step. */
const windowOf = (step: number) => Math.min(0.14, step * 0.48);
const STICKS = 0.32;
/** Every eight in a row are worth ten more each, up to fifty. */
export const worth = (streak: number) => 10 * (1 + Math.min(4, Math.floor(streak / 8)));

/** You hit the button of `lane`. The same march when it is stuck. */
export function strikeAt(c: Course, m: March, lane: number, t: number): March {
  if (t < m.stuck[lane]!) return m;
  let [best, off] = [-1, Infinity];
  c.visitors.forEach((v, i) => {
    const away = Math.abs(v.at - t);
    if (v.lane === lane && !m.met[i] && away <= windowOf(c.waves[v.wave]!.step) && away < off) [best, off] = [i, away];
  });
  if (best < 0) return { ...m, streak: 0, stuck: m.stuck.map((s, l) => (l === lane ? t + STICKS : s)) };
  // Right on it is worth a bit more.
  const paid = worth(m.streak) + (off <= 0.045 ? 5 : 0);
  return { ...m, met: { ...m.met, [best]: { how: 'hit', at: t, paid } }, streak: m.streak + 1, score: m.score + paid };
}

/** Time goes by: whoever wasn't hit gets past, and a wave nobody got past in gives a life back. The same march when nothing happened. */
export function passTo(c: Course, m: March, t: number): March {
  let next = m;
  c.visitors.forEach((v, i) => {
    // A hair more than the window: a tap at the very end of it may still be on its way.
    if (next.met[i] || !next.lives || v.at + windowOf(c.waves[v.wave]!.step) + 0.04 >= t) return;
    next = { ...next, met: { ...next.met, [i]: { how: 'missed', at: t, paid: 0 } }, lives: next.lives - 1, streak: 0, clean: false };
  });
  const wave = waveAt(c, t);
  if (wave > next.wave && next.lives) next = { ...next, wave, clean: true, lives: Math.min(LIVES, next.lives + (next.clean ? 1 : 0)) };
  return next;
}
export const isOver = (c: Course, m: March) => !m.lives || Object.keys(m.met).length === c.visitors.length;

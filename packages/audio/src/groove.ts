import type { BattleConfig } from '@bb/schema';

export type Hand = 'L' | 'R';
export interface Hit {
  /** Step in the loop (16ths). */
  step: number;
  hand: Hand;
  pad: 'low' | 'high';
  accent?: boolean;
}
export interface Groove {
  bpm: number;
  steps: number;
  hits: Hit[];
}

/**
 * What a musician plays on the street: the hardest round of their own battle, so you hear what you're walking
 * into, with quiet taps filling the gaps between its notes. Low = left hand, high = right, as in the battle.
 */
export function streetGroove({ bpm, rounds }: Pick<BattleConfig, 'bpm' | 'rounds'>): Groove {
  const steps = rounds.at(-1)!.replace(/\|/g, '');
  const hits: Hit[] = [];
  for (let step = 0; step < steps.length; step++) {
    const c = steps[step];
    if (c === 'o') hits.push({ step, hand: 'L', pad: 'low', accent: true });
    else if (c === 'x') hits.push({ step, hand: 'R', pad: 'high', accent: true });
    else if (step % 2 === 0) {
      // Fill with the hand that has just rested.
      const hand = hits.at(-1)?.hand === 'R' ? 'L' : 'R';
      hits.push({ step, hand, pad: hand === 'L' ? 'low' : 'high' });
    }
  }
  return { bpm, steps: steps.length, hits };
}

export const stepSeconds = (g: Groove) => 60 / g.bpm / 4;

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 0 = stick on the bucket, 1 = fully raised. Exactly 0 at every hit, so picture and sound agree. */
export function handLift(g: Groove, hand: Hand, seconds: number): number {
  const s = (((seconds / stepSeconds(g)) % g.steps) + g.steps) % g.steps;
  let since = Infinity;
  let until = Infinity;
  for (const h of g.hits) {
    if (h.hand !== hand) continue;
    const d = (s - h.step + g.steps) % g.steps;
    since = Math.min(since, d);
    until = Math.min(until, (g.steps - d) % g.steps);
  }
  return Math.min(smooth(since / 0.9), smooth(until / 0.9));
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

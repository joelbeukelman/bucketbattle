export type Hand = 'L' | 'R';
export type Voice = 'low' | 'tap' | 'ping';
export interface Hit {
  /** Step in the bar (16ths). */
  step: number;
  hand: Hand;
  voice: Voice;
  accent?: boolean;
}
export interface Groove {
  bpm: number;
  steps: number;
  hits: Hit[];
}

/** The busker's street groove: a syncopated two-hand bucket pattern. */
export const BUCKET_GROOVE: Groove = {
  bpm: 104,
  steps: 16,
  hits: [
    { step: 0, hand: 'R', voice: 'low', accent: true },
    { step: 2, hand: 'L', voice: 'tap' },
    { step: 3, hand: 'R', voice: 'low' },
    { step: 4, hand: 'L', voice: 'tap', accent: true },
    { step: 6, hand: 'R', voice: 'low' },
    { step: 7, hand: 'L', voice: 'tap' },
    { step: 8, hand: 'R', voice: 'low' },
    { step: 10, hand: 'R', voice: 'low', accent: true },
    { step: 11, hand: 'L', voice: 'tap' },
    { step: 12, hand: 'L', voice: 'tap', accent: true },
    { step: 14, hand: 'R', voice: 'ping' },
    { step: 15, hand: 'L', voice: 'tap' },
  ],
};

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

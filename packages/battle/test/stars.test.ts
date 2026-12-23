import { describe, expect, it } from 'vitest';
import { nextStar, planPractice, SLOW, STARS, starsFor, type Tier } from '../src';

describe('stars', () => {
  it('gives one for winning, more for playing well', () => {
    expect([0, 0.61, 0.79, 0.8, 0.91, 0.92, 1].map(starsFor)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });
  it('takes more than being roughly on time to get the third', () => {
    // Every note hit, none of them perfectly, is worth 0.75.
    expect(starsFor(0.75)).toBe(1);
    expect(nextStar(0.75)).toBe(STARS[1]);
    expect(nextStar(0.85)).toBe(STARS[2]);
    expect(nextStar(0.95)).toBeNull();
  });
});

describe('practice', () => {
  const lessons = [{ pattern: 'R - L - R - L -', stepsPerBeat: 2 as const, bpm: 100 }, { pattern: 'R - R - L - L -', stepsPerBeat: 2 as const, bpm: 120 }];
  const tier = { bars: 8, turn: 2 } as Tier;
  it('plays only the lesson you missed, as slowly as the first round of a battle', () => {
    const plan = planPractice(lessons, tier, 1);
    expect(plan.parts.map((p) => [p.lesson, p.slow])).toEqual([[1, true]]);
    expect(plan.rounds.length).toBe(2);
    expect(plan.rounds[0]!.beat).toBeCloseTo(60 / (120 * SLOW));
    expect(plan.rounds[0]!.start).toBe(0);
  });
});

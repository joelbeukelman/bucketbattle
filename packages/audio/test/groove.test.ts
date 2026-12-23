import { describe, expect, it } from 'vitest';
import { handLift, hitsBetween, stepSeconds, streetGroove } from '../src/groove';

const g = streetGroove({ pattern: '>R L R R >L R L L', stepsPerBeat: 4, bpm: 84 });

describe('groove', () => {
  it('plays the lesson, accents louder', () => {
    expect(g.hits.map((h) => h.hand).join('')).toBe('RLRRLRLL');
    expect(g.hits.filter((h) => h.loudness === 1).map((h) => h.step)).toEqual([0, 4]);
  });
  it('a flam starts with a quiet tap of the other hand, even around the loop', () => {
    const flams = streetGroove({ pattern: 'fR - fL -', stepsPerBeat: 2, bpm: 60 });
    const [grace, main] = flams.hits;
    expect([grace!.hand, main!.hand, main!.step]).toEqual(['L', 'R', 0]);
    expect(flams.steps - grace!.step).toBeCloseTo(0.06);
    expect(grace!.loudness).toBeLessThan(main!.loudness);
  });

  it('puts the stick on the bucket exactly at each hit', () => {
    for (const h of g.hits) expect(handLift(g, h.hand, h.step * stepSeconds(g))).toBeCloseTo(0);
  });
  it('raises each stick between hits', () => {
    for (const hand of ['L', 'R'] as const) {
      const peak = Math.max(...Array.from({ length: 160 }, (_, i) => handLift(g, hand, (i / 10) * stepSeconds(g))));
      expect(peak).toBeGreaterThan(0.9);
    }
  });
  it('schedules every hit once across adjoining windows and bar lines', () => {
    const bar = stepSeconds(g) * g.steps;
    let n = 0;
    for (let i = 0; i < 100; i++) n += hitsBetween(g, (i * bar * 3) / 100, ((i + 1) * bar * 3) / 100).length;
    expect(n).toBe(g.hits.length * 3);
  });
  it('never asks one hand to play two things at once', () => {
    const seen = g.hits.map((h) => `${h.hand}${h.step}`);
    expect(new Set(seen).size).toBe(seen.length);
  });
});

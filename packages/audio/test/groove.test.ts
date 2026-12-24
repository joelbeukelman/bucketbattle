import { describe, expect, it } from 'vitest';
import { strokeAt, hitsBetween, stepSeconds, streetGroove } from '../src/groove';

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

  it('knows when each hand hits, and how hard', () => {
    for (const h of g.hits) {
      const at = h.step * stepSeconds(g);
      expect(strokeAt(g, h.hand, at).since).toBeCloseTo(0);
      expect(strokeAt(g, h.hand, at - 0.05)).toMatchObject({ until: expect.closeTo(0.05), next: h.loudness });
    }
  });
  it('without accents, no hit is swung like one', () => {
    const even = streetGroove({ pattern: 'R L', stepsPerBeat: 2, bpm: 80 });
    expect(strokeAt(even, 'R', 0.1).next).toBeLessThan(1);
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

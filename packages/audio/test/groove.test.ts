import { describe, expect, it } from 'vitest';
import { handLift, hitsBetween, stepSeconds, streetGroove } from '../src/groove';

const rounds = ['o...o...o...o...', 'o...x...o.o.x...|o..xo...o.x.x...'];
const g = streetGroove({ bpm: 84, rounds });

describe('groove', () => {
  it('plays the last round of the battle, louder than the fills around it', () => {
    const line = Array(g.steps).fill('.');
    for (const h of g.hits) if (h.accent) line[h.step] = h.pad === 'low' ? 'o' : 'x';
    expect(line.join('')).toBe(rounds[1]!.replace('|', ''));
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

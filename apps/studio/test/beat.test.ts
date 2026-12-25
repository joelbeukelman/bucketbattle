import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { StopDef, type StopOf, type StopPlay } from '@bb/schema';
import { cueSteps, everies, setDrift, swapWant, turnBuild, turnFoot, turnLayer, turnMark, turnRhythm, turnStroke } from '../src/rooms/beat';

const stops = StopDef.array().parse(JSON.parse(readFileSync('assets/data/stops.json', 'utf8')));
const of = <P extends StopPlay>(play: P) => structuredClone(stops.find((s) => s.play === play)) as StopOf<P>;

describe('clicking a beat together', () => {
  it('goes from rest to knock to gap, and never to a bar without either', () => {
    const s = of('build');
    turnBuild(s, 1);
    expect([s.knock, s.gaps]).toEqual([[0, 1, 4], [2, 5, 6]]);
    turnBuild(s, 1);
    expect([s.knock, s.gaps]).toEqual([[0, 4], [1, 2, 5, 6]]);
    // A fifth gap is one too many, so this knock turns into a rest.
    turnBuild(s, 0);
    expect([s.knock, s.gaps]).toEqual([[4], [1, 2, 5, 6]]);
    turnBuild(s, 4);
    expect(s.knock).toEqual([4]);
  });
  it('keeps three strokes in a rhythm, in order', () => {
    const s = of('scratch');
    s.calls[0] = [0, 2, 4];
    turnStroke(s, 0, 2);
    expect(s.calls[0]).toEqual([0, 2, 4]);
    turnStroke(s, 0, 3);
    turnStroke(s, 0, 0);
    expect(s.calls[0]).toEqual([2, 3, 4]);
  });
  it('swaps two under the drips, but never into the order you have', () => {
    const s = of('drip');
    const [a, b, c, d] = s.things.map((t) => t.id) as [string, string, string, string];
    s.wants = [[b, a, c, d]];
    swapWant(s, 0, 0, a);
    expect(s.wants[0]).toEqual([b, a, c, d]);
    swapWant(s, 0, 0, d);
    expect(s.wants[0]).toEqual([d, a, c, b]);
    expect(everies(6)).toEqual([1, 2, 3, 6]);
  });
  it('leaves a step between two marks, and a drum that needs you', () => {
    const chop = of('chop');
    const v = chop.courses[0]![0]!;
    Object.assign(v, { long: 6, big: [1, 3] });
    for (const mark of [2, 4, 0, 6]) turnMark(chop, 0, 0, 'big', mark);
    expect(v.big).toEqual([1, 3]);
    turnMark(chop, 0, 0, 'big', 5);
    expect(v.big).toEqual([1, 3, 5]);
    const lock = of('lock');
    lock.rounds[0]![0]!.per = 1;
    for (const [to, gets] of [[1.02, 1.12], [0.97, 0.88], [1.25, 1.25]] as const) {
      setDrift(lock, 0, 0, to);
      expect(lock.rounds[0]![0]!.drift).toBe(gets);
    }
  });
  it('can be clicked anywhere, any number of times, and still be played', () => {
    let seed = 7;
    const any = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (const file of stops) {
      const s = structuredClone(file);
      for (let i = 0; i < 300; i++) {
        const [step, thing] = [any(s.steps), s.things[any(s.things.length)]!.id];
        if (s.play === 'build') turnBuild(s, step);
        if ('layers' in s) turnLayer(s, thing, step);
        if (s.play === 'scratch') turnStroke(s, any(s.calls.length), step);
        if (s.play === 'drip') swapWant(s, any(s.wants.length), any(s.things.length), thing);
        if (s.play === 'film') {
          const { cues } = s.reels[any(s.reels.length)]!;
          const n = any(cues.length);
          const free = cueSteps(cues, n);
          expect(free).toContain(cues[n]![0]);
          cues[n] = [free[any(free.length)]!, thing];
        }
        if (s.play === 'chop') {
          const c = any(s.courses.length);
          turnMark(s, c, any(s.courses[c]!.length), any(2) ? 'big' : 'small', any(8));
        }
        if (s.play === 'lock') {
          const r = any(s.rounds.length);
          setDrift(s, r, any(s.rounds[r]!.length), 0.7 + any(61) / 100);
        }
        if (s.play === 'march') turnRhythm(s, any(s.rhythms.length), step);
        if (s.play === 'steps') turnFoot(s, any(s.rounds.length), step);
        expect(StopDef.safeParse(s).error?.issues[0]?.message).toBeUndefined();
      }
    }
  });
});

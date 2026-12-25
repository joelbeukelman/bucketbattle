import { describe, expect, it } from 'vitest';
import type { StopOf, StopPlay } from '@bb/schema';
import { EMPTY, purseFrom } from '../src/purse';
import { learned, STILL, tapFoot, type Dance, type Foot } from '../src/places/dance';
import { courseOf, FRESH, isOver, passTo, stepTime, strikeAt, waveAt, type March } from '../src/places/march';
import { allInks, blank, isBlank, marked, numberOf } from '../src/places/poster';
import { leaveBeat, leftAt, loopOf, stops } from '../src/places/stop';

const stopOf = <P extends StopPlay>(play: P) => stops.find((s) => s.play === play) as StopOf<P>;

describe('Extra Life (march)', () => {
  const stop = stopOf('march');
  const course = courseOf(stop, 7);
  /** Plays every visitor up to `until`, `off` seconds late, leaving out the ones in `skip`. */
  const run = (until: number, off = 0, skip: number[] = []) => {
    let m: March = FRESH;
    course.visitors.slice(0, until).forEach((v, i) => {
      m = passTo(course, m, v.at + off);
      if (!skip.includes(i)) m = strikeAt(course, m, v.lane, v.at + off);
    });
    return passTo(course, m, course.visitors[until - 1]!.at + 0.4);
  };
  const first = course.visitors.filter((v) => v.wave === 0).length;

  it('brings the same visitors for the same seed, on the beat, never three times down one lane', () => {
    expect(courseOf(stop, 7)).toEqual(course);
    expect(courseOf(stop, 8).visitors).not.toEqual(course.visitors);
    for (const { at, wave } of course.visitors) {
      const { from, step } = course.waves[wave]!;
      expect((at - from) / step).toBeCloseTo(Math.round((at - from) / step), 6);
    }
    course.visitors.slice(2).forEach((v, i) => expect(v.lane === course.visitors[i]!.lane && v.lane === course.visitors[i + 1]!.lane).toBe(false));
  });
  it('gets quicker every wave, up to a point, and the march keeps up', () => {
    const steps = course.waves.map((w) => w.step);
    expect([...steps].sort((a, b) => b - a)).toEqual(steps);
    expect(steps[0]! / steps.at(-1)!).toBeCloseTo(1.6, 5);
    expect(stepTime(course, 0)).toBe(0);
    expect(stepTime(course, 20)).toBeCloseTo(course.waves[1]!.from, 6);
    for (let n = -9; n < 300; n++) expect(stepTime(course, n + 1)).toBeGreaterThan(stepTime(course, n));
  });
  it('pays for each, more for a streak and for being right on it', () => {
    expect(run(1).score).toBe(15);
    expect(run(1, 0.09).score).toBe(10);
    expect(run(9, 0.09).score).toBe(8 * 10 + 20);
  });
  it('is over after three, and a wave nobody got past in gives one back', () => {
    expect(run(3, 0, [0, 1, 2])).toMatchObject({ lives: 0, score: 0 });
    expect(isOver(course, run(3, 0, [0, 1, 2]))).toBe(true);
    const second = course.visitors.filter((v) => v.wave === 1).length;
    expect(run(first + 1, 0, [0]).lives).toBe(2);
    expect(run(first + second + 1, 0, [0]).lives).toBe(3);
    expect(waveAt(course, course.visitors[first]!.at)).toBe(1);
  });
  it('hitting everything gets you nowhere', () => {
    let m: March = FRESH;
    for (let t = -1; t < 20; t += 0.05) {
      m = passTo(course, m, t);
      if (m.lives) for (const lane of [0, 1, 2]) m = strikeAt(course, m, lane, t);
    }
    expect(m.lives).toBe(0);
    expect(m.score).toBeLessThan(stop.goal);
  });
  it('puts a score on the board from the goal up', () => {
    expect(leaveBeat(EMPTY, stop, [String(stop.goal - 1)])).toBe(EMPTY);
    const one = leaveBeat(EMPTY, stop, [String(stop.goal)]);
    const two = leaveBeat(one, stop, ['990']);
    expect([one.earned, two.earned]).toEqual([stop.tips, stop.tips]);
    expect(leftAt(stop, purseFrom(JSON.parse(JSON.stringify(two))))).toEqual(['990']);
    expect(leftAt(stop, purseFrom({ stops: { arcade: ['done'] } }))).toBeNull();
  });
});

describe('Heel & Toe (steps)', () => {
  const stop = stopOf('steps');
  const feet = stop.rounds.at(-1)!.feet;
  const walk = (steps: string, gaps: (n: number) => number = () => 0.3) => {
    let [d, t]: [Dance, number] = [STILL, 50];
    [...steps].forEach((f, n) => (d = tapFoot(feet, 0.3, d, f as Foot, (t += gaps(n)))));
    return d;
  };
  it('ends on a paradiddle, learned twice round', () => {
    expect(feet).toBe('RLRRLRLL');
    expect(learned(feet, walk(feet))).toBe(false);
    expect(learned(feet, walk(feet + feet))).toBe(true);
    // As fingers do it.
    expect(learned(feet, walk(feet + feet, (n) => 0.3 + (n % 3) * 0.04 - 0.04))).toBe(true);
  });
  it('the wrong foot starts it again, and can be the first of the next go', () => {
    expect(walk('RLRL')).toMatchObject({ at: 0, slip: 'foot' });
    expect(walk('RLRRR')).toMatchObject({ at: 1, slip: 'foot' });
    expect(walk('L')).toMatchObject({ at: 0, slip: 'foot' });
  });
  it('and so does stopping, or running', () => {
    expect(walk('RLRR', (n) => (n === 3 ? 0.6 : 0.3))).toMatchObject({ at: 1, slip: 'time' });
    expect(walk('RL', () => 0.1)).toMatchObject({ at: 0, slip: 'time' });
  });
  it('keeps your best speed, and what was saved before there was one', () => {
    expect(leftAt(stop, purseFrom({ stops: { 'shoe-repair': ['done'] } }))).toEqual(['done']);
    const fast = leaveBeat(leaveBeat(EMPTY, stop, ['done', '88']), stop, ['done', '96']);
    expect(fast).toMatchObject({ earned: stop.tips, stops: { 'shoe-repair': ['done', '96'] } });
    expect(leaveBeat(fast, stop, ['done', 'fast'])).toBe(fast);
  });
});

describe('Bold Type (layer)', () => {
  const stop = stopOf('layer');
  const beat = marked(marked(marked(blank(stop), 0, 0), 1, 6), 2, 15);
  it('keeps every mark where it was made, and takes it off again', () => {
    expect(beat).toEqual(['1000000000000000', '0000001000000000', '0000000000000001']);
    expect(marked(beat, 1, 6, false)[1]).toBe(blank(stop)[1]);
    expect([isBlank(blank(stop)), isBlank(beat), allInks(beat), allInks(marked(blank(stop), 0, 3))]).toEqual([true, false, true, false]);
  });
  it('plays what it prints', () => {
    const { sounds } = loopOf(stop, beat);
    expect([sounds[0], sounds[6], sounds[15], sounds[1]]).toEqual([['press'], ['roller'], ['trimmer'], []]);
  });
  it('is left with all three inks, and every beat has its own number', () => {
    expect(leaveBeat(EMPTY, stop, blank(stop))).toBe(EMPTY);
    const done = leaveBeat(EMPTY, stop, beat);
    expect(leftAt(stop, purseFrom(JSON.parse(JSON.stringify(done))))).toEqual(beat);
    expect(numberOf(beat)).not.toBe(numberOf(marked(beat, 0, 4)));
  });
});

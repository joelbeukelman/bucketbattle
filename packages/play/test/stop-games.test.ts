import { describe, expect, it } from 'vitest';
import type { StopOf, StopPlay } from '@bb/schema';
import { EMPTY, purseFrom } from '../src/purse';
import { learned, STILL, tapFoot, type Dance, type Foot } from '../src/places/dance';
import { courseOf, FRESH, isOver, passTo, stepTime, strikeAt, waveAt, type March } from '../src/places/march';
import { allInks, blank, isBlank, marked, numberOf } from '../src/places/poster';
import { alongAt, chopsOf } from '../src/places/board';
import { allMet, cueAt, fine, gone, type Met } from '../src/places/cues';
import { ahead, CLOSE, HELD, kick, letGo, push, thumps, type Drum } from '../src/places/spin';
import { BANDS, SHAGGY, stroke, type Trim } from '../src/places/trim';
import { ahead as bandAhead, along, beatOn, conducted, RESTING, wanted, type Round, type Waltz } from '../src/places/conduct';
import { flip, pull, SHUT, strokes, teeth, type Zip } from '../src/places/scratch';
import { LINES } from '../src/places/sets/neon-shop';
import { follow, lengths, passed, placeAt } from '../src/places/trace';
import { echo, leaveBeat, leftAt, loopOf, stops } from '../src/places/stop';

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

describe('the band room (conduct)', () => {
  /** Beats round and round, each `gap(n)` seconds after the last. */
  const wave = (n: number, gap: (n: number) => number, w: Waltz = RESTING) => {
    let t = 1;
    for (let i = 0; i < n; i++) w = beatOn(w, i % 3, (t += gap(i)));
    return w;
  };
  const steady: Round = { to: 'steady', bars: 3 };
  const [faster, slower]: Round[] = [{ to: 'faster', bars: 4 }, { to: 'slower', bars: 4 }];
  it('follows any speed, as long as it does not lurch', () => {
    for (const s of [0.25, 0.45, 0.9, 1.4]) expect(conducted(steady, wave(10, (i) => s * (i % 2 ? 1.15 : 0.9)))).toBe(true);
    expect(conducted(steady, wave(9, () => 0.5))).toBe(false);
    expect(wave(6, (i) => (i === 5 ? 1.1 : 0.5))).toMatchObject({ slip: 'time', at: 0 });
    expect(beatOn(wave(4, () => 0.5), 2, 3.5)).toMatchObject({ slip: 'beat' });
  });
  it('putting the baton down is no slip', () => expect(beatOn(wave(7, () => 0.5), 1, 60)).toMatchObject({ at: 2, slip: null, pace: 0 }));
  it('wants to be pushed on, or let go, from wherever you started', () => {
    for (const s of [0.24, 0.5, 1.3]) {
      expect(conducted(faster, wave(20, () => s))).toBe(false);
      expect(wanted('faster', s)).toBeLessThan(s);
      expect(wanted('slower', s)).toBeGreaterThan(s);
      expect(conducted(faster, wave(26, (i) => Math.max(0.15, s * 0.95 ** i)))).toBe(true);
      expect(conducted(slower, wave(26, (i) => Math.min(1.6, s * 1.05 ** i)))).toBe(true);
    }
    expect(along(faster, wave(20, (i) => 0.5 * 1.03 ** i))).toBe(0);
  });
});

describe('Glow & Co. (trace)', () => {
  it('has a line for every sign, inside its own part of the wall', () => {
    expect(Object.keys(LINES).sort()).toEqual(stopOf('trace').things.map((t) => t.id).sort());
    for (const { points, bends } of Object.values(LINES)) {
      expect(bends.at(-1)).toBe(points.length - 1);
      for (const [x, y] of points) expect(Math.abs(x) < 0.33 && y > -0.05 && y < 0.62).toBe(true);
    }
  });
  it.each(Object.entries(LINES))('%s lights all the way under a finger, or from bend to bend by taps', (_, line) => {
    const { all, bends } = lengths(line);
    let s = 0;
    for (let d = 0; d <= all; d += 0.03) {
      const [x, y] = placeAt(line, d);
      // A hand is never right on it.
      const next = follow(line, s, [x + 0.02, y - 0.02]);
      expect(next).toBeGreaterThanOrEqual(s);
      s = next;
    }
    expect(all - s).toBeLessThan(0.09);
    s = 0;
    for (const d of bends) expect((s = follow(line, s, placeAt(line, d), true))).toBeCloseTo(d, 2);
    expect(passed(line, 0, all)).toHaveLength(bends.length);
  });
  it('waits where it is when the finger strays, or skips ahead', () => {
    const line = LINES.bolt!;
    expect(follow(line, 0.2, [0.5, 0.5])).toBe(0.2);
    expect(follow(line, 0.05, placeAt(line, 0.9))).toBeLessThan(0.3);
  });
});

describe('Second Wind (scratch)', () => {
  it('a stroke is when your hand turned round, not when it got there', () => {
    let zip: Zip = SHUT;
    const heard: number[] = [];
    // Down for 0.2 s, held for 0.3, up for 0.2: a point every 10 ms while it moves.
    const hand = (t: number) => (t < 0.2 ? t * 4 : t < 0.5 ? 0.8 : 0.8 - (t - 0.5) * 4);
    for (let t = 0; t <= 0.7; t += 0.01) {
      const p = pull(zip, hand(t), 10 + t);
      zip = p.zip;
      if (p.stroke !== null) heard.push(p.stroke);
    }
    expect(heard).toHaveLength(2);
    expect(heard[0]).toBeCloseTo(10, 1);
    expect(heard[1]).toBeCloseTo(10.5, 1);
  });
  it('a shaking hand is nothing', () => {
    let zip: Zip = SHUT;
    for (let i = 0; i < 40; i++) {
      const p = pull(zip, 0.5 * Number(i > 1) + (i % 2) * 0.06, i / 60);
      zip = p.zip;
      expect(p.stroke === null || i === 2).toBe(true);
    }
  });
  it('taps go all the way, down and then up; and every call can be said back', () => {
    expect(flip(SHUT, 1)).toMatchObject({ z: 1, way: 1 });
    expect(flip(flip(SHUT, 1), 2)).toMatchObject({ z: 0, way: -1 });
    expect(teeth(0, 1)).toBe(12);
    for (const call of stopOf('scratch').calls) {
      expect(echo(strokes(call), 0.3, call.map((n) => ({ id: 'zip', at: 5 + n * 0.33 })))).toBe('yes');
      expect(echo(strokes(call), 0.3, call.map((_, i) => ({ id: 'zip', at: 5 + (i === 1 ? 1.9 : i) * 0.4 })))).toBe('no');
    }
  });
});

describe('the Glasshouse (drip)', () => {
  const stop = stopOf('drip');
  it('what stands where is the beat', () => {
    const start = stop.things.map((t) => t.id);
    expect(loopOf(stop, start).sounds[0]).toHaveLength(4);
    expect(loopOf(stop, start)).not.toEqual(loopOf(stop, stop.wants[0]!));
    expect(new Set(stop.every).size).toBe(stop.every.length);
    expect(leaveBeat(EMPTY, stop, [...start.slice(0, 3), start[0]!])).toBe(EMPTY);
    // Left over from when it was another game: not a beat, and not paid twice.
    const old = purseFrom({ earned: 10, stops: { greenhouse: ['done'] } });
    expect(leftAt(stop, old)).toBeNull();
    expect(leaveBeat(old, stop, start)).toMatchObject({ earned: 10, stops: { greenhouse: start } });
  });
});

describe('cues: the Majestic (film) and Board & Broth (chop)', () => {
  const cues = [{ at: 4, who: 0 }, { at: 6, who: 1 }, { at: 7, who: 0 }];
  it('takes the nearest one of its kind, once, and only near its moment', () => {
    expect(cueAt(cues, {}, 0, 4.4, 0.3)).toBe(0);
    expect(cueAt(cues, {}, 0, 5.4, 0.3)).toBeNull();
    expect(cueAt(cues, {}, 1, 4, 0.3)).toBeNull();
    expect(cueAt(cues, { 0: true }, 0, 4.1, 0.3)).toBeNull();
    expect(cueAt([{ at: 4, who: 0 }, { at: 5, who: 0 }], {}, 0, 4.6, 0.3)).toBe(1);
  });
  it('one that went by is missed; seven in ten is fine', () => {
    const met: Met = gone(cues, { 0: true }, 6.9, 0.3);
    expect(met).toEqual({ 0: true, 1: false });
    expect(gone(cues, met, 6.9, 0.3)).toBe(met);
    expect(allMet(cues, met)).toBe(false);
    expect(fine(cues, { 0: true, 1: true, 2: true })).toBe(true);
    expect(fine(cues, { 0: true, 1: true, 2: false })).toBe(false);
  });
  it('no two cuts with one hand are too close to tell apart, and each is under its knife then', () => {
    const stop = stopOf('chop');
    for (const course of stop.courses) {
      const chops = chopsOf(course, stop.across);
      for (const who of [0, 1, 2]) {
        const mine = chops.filter((c) => c.who === who);
        mine.forEach((c, i) => i && expect((c.at - mine[i - 1]!.at) * (30 / stop.bpm)).toBeGreaterThan(0.35));
        for (const c of mine.filter(() => who < 2)) expect(alongAt(course[c.veg]!, c.mark, c.at, stop.across)).toBeCloseTo(who);
      }
    }
  });
});

describe("Marlow's (trim)", () => {
  const go = (n: number, gap: number, t: Trim = SHAGGY, from = 10) => {
    for (let i = 0; i < n; i++) t = stroke(t, i % BANDS, from + i * gap, 3);
    return t;
  };
  it('six down, six up, three puffs, at any even speed', () => {
    for (const gap of [0.25, 0.6, 1.4]) {
      let t = go(BANDS, gap);
      expect(t).toMatchObject({ tool: 1, slip: false });
      t = go(BANDS, gap, t, 40);
      expect(t.tool).toBe(2);
      expect(go(3, gap, t, 80).tool).toBe(3);
    }
  });
  it('a lurch does not take, and nothing is lost', () => {
    const t = stroke(go(3, 0.5), 3, 10 + 1 + 1.4, 3);
    expect(t.slip).toBe(true);
    expect(t.comb.filter(Boolean)).toHaveLength(3);
    expect(stroke(t, 3, 12.9, 3)).toMatchObject({ slip: false });
  });
  it('a stroke where you have been does the nearest strip instead, and stopping to look is fine', () => {
    const t = stroke(stroke(SHAGGY, 2, 1, 3), 2, 30, 3);
    expect(t.comb.filter(Boolean)).toHaveLength(2);
    expect(t.slip).toBe(false);
  });
});

describe('Spin Cycle (lock)', () => {
  /** Turn by turn, a kick on each of the first drum's thumps, `late` turns behind it. Then hands off. */
  const run = (d: Drum, kicks: number, late: number) => {
    let lead = 0;
    let stay = 0;
    let longest = 0;
    const each = 1 / 100;
    for (let n = 0; n < 1400; n++) {
      lead += each;
      d = push(d, each * d.per * d.rate);
      if (kicks && Math.floor(lead - late) > Math.floor(lead - late - each)) (d = kick(d, lead)), kicks--;
      stay = Math.abs(ahead(d, lead)) <= CLOSE ? stay + each : 0;
      longest = Math.max(longest, stay);
    }
    return longest;
  };
  // The file's, and the furthest and nearest the studio allows.
  const all = [...stopOf('lock').rounds.flat(), ...[0.7, 0.88, 1.12, 1.3].map((drift) => ({ thing: 'dryer', per: 1, drift })), ...[0.7, 0.94, 1.06, 1.3].map((drift) => ({ thing: 'coins', per: 2, drift }))];
  it.each(all.map((d) => [`${d.thing} at ${d.drift}`, d] as const))('%s never locks by itself, and does after a few kicks, a little late or not', (_, { per, drift }) => {
    const loose: Drum = { per, rate: drift, phase: 0.35 };
    expect(run(loose, 0, 0)).toBeLessThan(HELD);
    for (const late of [0, 0.04, -0.04]) expect(run(loose, 4, late)).toBeGreaterThan(HELD);
  });
  it('a hand on it does the same, if you let go in the right place', () => {
    expect(letGo({ per: 1, rate: 1.13, phase: 3.05 }, 3).rate).toBeCloseTo(1.039);
    expect(letGo({ per: 1, rate: 1.13, phase: 3.4 }, 3).rate).toBe(1.13);
  });
});

describe('through wireless headphones', () => {
  it('a drum in Spin Cycle is heard exactly as long before its thump as the headphones are late', () => {
    for (const per of [1, 2]) for (const rate of [0.88, 1, 1.13]) {
      const [early, step] = [0.12, 0.004];
      const [played, seen]: [number[], number[]] = [[], []];
      for (let n = 0; n < 1500; n++) {
        const [was, now]: Drum[] = [n, n + 1].map((k) => ({ per, rate, phase: 0.35 + k * step * per * rate })) as [Drum, Drum];
        if (thumps(was!, now!, early)) played.push(n * step);
        if (thumps(was!, now!)) seen.push(n * step);
      }
      expect(seen.length).toBeGreaterThan(4);
      seen.forEach((at, i) => expect(Math.abs(at - played[i]! - early)).toBeLessThanOrEqual(step * 1.01));
    }
  });
  it('the band aims at the next beat it can make, however late they are', () => {
    // No speed yet: nothing to go by.
    expect(bandAhead(0, 0.3)).toBeNull();
    for (const late of [0, 0.15, 0.28, 0.5]) for (let pace = 0.2; pace < 1.6; pace += 0.05) {
      const { beats, wait } = bandAhead(pace, late)!;
      expect(beats).toBeGreaterThan(0);
      expect(wait).toBeGreaterThanOrEqual(0);
      // Played then, it arrives on that beat, or so little after it that nobody minds.
      expect(Math.abs(wait + late - beats * pace)).toBeLessThanOrEqual(0.0801);
      // Never two of them under way at once.
      expect(wait).toBeLessThanOrEqual(pace);
    }
  });
});

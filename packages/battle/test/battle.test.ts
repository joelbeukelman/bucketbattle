import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BackingDef, CurriculumDef, GrooveDef, lessonsOf, RudimentDef, WorldDef } from '@bb/schema';
import { battleResult, battleTrack, partAt, planBattle, roundOfHit, scoreRound, SLOW, winsNeeded, type Hit } from '../src';

const read = (f: string) => JSON.parse(readFileSync(`assets/data/rudiments/${f}.json`, 'utf8'));
const curriculum = CurriculumDef.parse(read('curriculum'));
const lessons = lessonsOf(curriculum, [...RudimentDef.array().parse(read('pas-40')), ...GrooveDef.array().parse(read('grooves'))]);
const backings = BackingDef.array().parse(read('backing'));

// Slowly at 90 bpm, then two rounds at 120: a bar lasts 2 seconds.
const tier = { bars: 4, turn: 1 };
const quarters = { pattern: 'L R', stepsPerBeat: 2 as const, bpm: 120 };
const plan = planBattle([{ ...quarters, pattern: 'L - R -' }], tier);
const track = plan.rounds[1]!;
const play = (shift = 0): Hit[] => track.notes.map((n) => ({ pad: n.pad, time: track.reply + n.time + shift }));

describe('planBattle', () => {
  it('starts slowly, counts in again when the speed changes, and always has an odd number of rounds', () => {
    const slow = 8 / 3;
    const at = 3 * slow;
    const want = [[0, slow, 2 * slow, 3 * slow], [at, at + 2, at + 4, at + 6], [at + 6, at + 6, at + 8, at + 10]];
    plan.rounds.forEach((r, i) => [r.start, r.call, r.reply, r.end].forEach((t, k) => expect(t).toBeCloseTo(want[i]![k]!)));
    expect([1, 3, 6, at + 1, at + 7, at + 11].map((t) => partAt(plan, t).part)).toEqual(['count', 'call', 'reply', 'count', 'call', 'over']);
    for (const n of [1, 2, 3]) expect(planBattle(Array(n).fill(quarters), tier).rounds.length % 2).toBe(1);
  });
});

describe('scoreRound', () => {
  const score = (hits: Hit[]) => scoreRound(track, hits);
  it('rewards timing', () => {
    expect(score(play()).score).toBe(1);
    expect(score(play(0.1)).marks).toEqual(['good', 'good', 'good', 'good']);
    expect(score(play(0.2)).score).toBe(0);
    expect(score([]).score).toBe(0);
  });
  it('needs the right drum', () => expect(score(play().map((h) => ({ ...h, pad: 'low' }))).marks).toEqual(['perfect', 'miss', 'perfect', 'miss']));
  it('taps before your turn belong to no round, but an eager first note does', () => {
    expect(roundOfHit(plan, track.reply - 1)).toBe(-1);
    expect(roundOfHit(plan, track.reply - 0.1)).toBe(1);
  });
});

it('most rounds wins', () => {
  expect(battleResult([1, 0.6, 0], 0.6)).toMatchObject({ won: true, rounds: 2 });
  expect(battleResult([1, 0.59, 0], 0.6).won).toBe(false);
});

describe('shipped battles', () => {
  const setlists = curriculum.courses.flatMap((c) => curriculum.tiers.map((t, i) => [`${c.characterId}, tier ${i}`, t, lessons.filter((l) => l.characterId === c.characterId && l.tier === i)] as const)).filter(([, , mine]) => mine.length);
  it.each(setlists)('%s: every round can be won by playing it right and not by mashing', (_, t, mine) => {
    const p = planBattle(mine, t);
    p.rounds.forEach((r, i) => {
      const perfect = r.notes.map((n): Hit => ({ pad: n.pad, time: r.reply + n.time }));
      expect(perfect.every((h) => roundOfHit(p, h.time) === i)).toBe(true);
      expect(scoreRound(r, perfect).score).toBe(1);
      const mash: Hit[] = [];
      for (let at = r.reply; at < r.end; at += 0.1) mash.push({ pad: 'low', time: at }, { pad: 'high', time: at });
      expect(scoreRound(r, mash).score).toBeLessThan(0.6);
    });
  });
  it('the band sits out the slow round and every count-in', () => {
    const mine = lessons.filter((l) => l.characterId === '00-busker');
    const p = planBattle(mine, curriculum.tiers[0]!);
    const cues = battleTrack(p, mine.map((l) => backings.find((b) => b.id === l.id))).cues;
    expect(p.parts.map((x) => [x.lesson, x.slow])).toEqual([[0, true], [0, false], [1, false], [2, false]]);
    expect(p.rounds[0]!.beat * SLOW).toBeCloseTo(p.rounds[1]!.beat);
    for (const { slow, rounds } of p.parts) {
      const [from, to] = [rounds[0]!.start, rounds.at(-1)!.end];
      const notes = cues.filter((c) => 'voice' in c && c.at >= from - 1e-6 && c.at < to - 1e-6);
      if (slow) expect(notes).toEqual([]);
      else expect(Math.min(...notes.map((n) => n.at))).toBeCloseTo(rounds[0]!.call);
    }
  });
  it('level 2: anyone in any order, then Rudy after 3 wins and Dot after 5', () => {
    const { encounters } = WorldDef.parse(JSON.parse(readFileSync('assets/data/worlds/level-02.json', 'utf8')));
    const need = (won: string[]) => Object.fromEntries(encounters.map((e) => [e.label, winsNeeded(encounters, e, new Set(won.map((n) => encounters.find((x) => x.label === n)!.id)))]));
    expect(need([])).toEqual({ Rudy: 3, Deuce: 0, Bap: 0, Casey: 0, Dot: 5, Click: 0 });
    expect(need(['Bap', 'Click', 'Casey'])).toMatchObject({ Rudy: 0, Dot: 2 });
    expect(need(['Bap', 'Click', 'Casey', 'Deuce', 'Rudy']).Dot).toBe(0);
  });
});

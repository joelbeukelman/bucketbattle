import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BattleConfig, MusicianDef, WorldDef } from '@bb/schema';
import { battleResult, partAt, planBattle, roundOfHit, scoreRound, winsNeeded, type Hit } from '../src';

const config = BattleConfig.parse({ bpm: 120, rounds: ['o...x...o...x...', 'o.x.o.x.o.x.o.x.|o...............', 'o...............'] });
const plan = planBattle(config);
const play = (i: number, shift = 0): Hit[] => plan.rounds[i]!.notes.map((n) => ({ pad: n.pad, time: plan.rounds[i]!.reply + n.time + shift }));

describe('planBattle', () => {
  it('counts in for a bar, plays the pattern, then leaves the same time for the answer', () => {
    // 120 bpm: a bar lasts 2 seconds.
    expect(plan.rounds.map((r) => [r.start, r.call, r.reply, r.end])).toEqual([[0, 2, 4, 6], [6, 8, 12, 16], [16, 18, 20, 22]]);
    expect([1, 3, 5, 23].map((t) => partAt(plan, t).part)).toEqual(['count', 'call', 'reply', 'over']);
  });
  it('refuses patterns that are not whole bars, and battles that could tie', () => {
    expect(BattleConfig.safeParse({ bpm: 90, rounds: ['o..'] }).success).toBe(false);
    expect(BattleConfig.safeParse({ bpm: 90, rounds: [config.rounds[0], config.rounds[2]] }).success).toBe(false);
  });
});

describe('scoreRound', () => {
  const score = (hits: Hit[]) => scoreRound(plan, plan.rounds[0]!, hits);
  it('rewards timing', () => {
    expect(score(play(0)).score).toBe(1);
    expect(score(play(0, 0.1)).marks).toEqual(['good', 'good', 'good', 'good']);
    expect(score(play(0, 0.2)).score).toBe(0);
    expect(score([]).score).toBe(0);
  });
  it('needs the right drum', () => expect(score(play(0).map((h) => ({ ...h, pad: 'low' }))).marks).toEqual(['perfect', 'miss', 'perfect', 'miss']));
  it('mashing both pads loses', () => {
    const mash = Array.from({ length: 20 }, (_, i): Hit[] => [{ pad: 'low', time: 4 + i * 0.1 }, { pad: 'high', time: 4 + i * 0.1 }]).flat();
    expect(score(mash).score).toBeLessThan(config.pass);
  });
  it('taps before your turn belong to no round, but an eager first note does', () => {
    expect(roundOfHit(plan, 3)).toBe(-1);
    expect(roundOfHit(plan, 3.9)).toBe(0);
  });
});

it('most rounds wins', () => {
  expect(battleResult([1, 0.6, 0], 0.6)).toMatchObject({ won: true, rounds: 2 });
  expect(battleResult([1, 0.59, 0], 0.6).won).toBe(false);
});

describe('shipped battles', () => {
  const musicians = readdirSync('assets/data/musicians').map((f) => MusicianDef.parse(JSON.parse(readFileSync(`assets/data/musicians/${f}`, 'utf8'))));
  it.each(musicians.map((m) => [m.id, m] as const))('%s can be won by playing it right and not by mashing', (_, m) => {
    const p = planBattle(m.battle);
    for (const r of p.rounds) {
      expect(scoreRound(p, r, r.notes.map((n) => ({ pad: n.pad, time: r.reply + n.time }))).score).toBe(1);
      const mash: Hit[] = [];
      for (let t = r.reply; t < r.end; t += 0.1) mash.push({ pad: 'low', time: t }, { pad: 'high', time: t });
      expect(scoreRound(p, r, mash).score).toBeLessThan(m.battle.pass);
    }
  });
  it('level 2: anyone in any order, then Rudy after 3 wins and Click after 5', () => {
    const { encounters } = WorldDef.parse(JSON.parse(readFileSync('assets/data/worlds/level-02.json', 'utf8')));
    const need = (won: string[]) => Object.fromEntries(encounters.map((e) => [e.label, winsNeeded(encounters, e, new Set(won.map((n) => encounters.find((x) => x.label === n)!.id)))]));
    expect(need([])).toEqual({ Rudy: 3, Deuce: 0, Bap: 0, Casey: 0, Dot: 0, Click: 5 });
    expect(need(['Bap', 'Dot', 'Casey'])).toMatchObject({ Rudy: 0, Click: 2 });
    expect(need(['Bap', 'Dot', 'Casey', 'Deuce', 'Rudy']).Click).toBe(0);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BattleResult } from '@bb/battle';
import { winnings } from '../src/battle/Result';
import { fansOf } from '../src/career';
import { EMPTY, purseFrom, tipsOf } from '../src/purse';
import { POCKET, readSaves, SAVE_KEY, useSaves } from '../src/saves';
import { resetGame, useGame } from '../src/store';

const game = (g: object) => readSaves(JSON.stringify({ games: [{ id: 'g', who: POCKET, world: 'w', ...g }] }), null).games[0]!;
const result = (score: number) => ({ score }) as BattleResult;

describe('tips for stars', () => {
  it('pay 25 for each new star, whatever the tier, and nothing for the same one again', () => {
    resetGame();
    const paid = (id: string, score: number) => {
      const w = winnings(id, result(score), useGame.getState());
      useGame.getState().win(id, score);
      expect(tipsOf(useGame.getState())).toBe(w.tips.to);
      return w.tips.to - w.tips.from;
    };
    expect(paid('a', 0.7)).toBe(25);
    expect(paid('a', 0.7)).toBe(0);
    expect(paid('a', 0.95)).toBe(50);
    expect(paid('a', 0.85)).toBe(0);
    expect(paid('a@3', 0.85)).toBe(50);
  });

  it('are paid once to a save from before there were tips', () => {
    const old = game({ won: ['a', 'b', 'c'], best: { a: 0.95, b: 0.85 } });
    expect(old.purse).toEqual(EMPTY);
    expect(tipsOf(old)).toBe(150);
    expect(tipsOf(game(old))).toBe(150);
    const [first] = readSaves(null, JSON.stringify({ world: 'w', won: ['a', 'b'] })).games;
    expect(tipsOf(first!)).toBe(50);
  });

  it('add up with what was earned and spent, and spending leaves the fans alone', () => {
    const g = game({ won: ['a'], best: { a: 1 }, purse: { earned: 25, spent: 40 } });
    expect(tipsOf(g)).toBe(60);
    expect(fansOf(g)).toBe(105);
    expect(tipsOf(game({ won: ['a'], purse: { spent: 100 } }))).toBe(0);
  });
});

describe('what you own', () => {
  const disk = new Map<string, string>();
  beforeEach(() => {
    disk.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) });
    useSaves.setState({ games: [], characters: [], draft: null, muted: false, kept: true });
  });

  it('reads back as it was saved, and goes along to the next level', () => {
    const purse = { earned: 12, spent: 70, sticks: { takeout: { tune: true, show: false, color: 'soy' } } };
    const { start, update } = useSaves.getState();
    const id = start(POCKET, 'one');
    expect(useSaves.getState().games[0]!.purse).toEqual(EMPTY);
    update(id, { purse });
    update(id, { world: 'two' });
    expect(readSaves(disk.get(SAVE_KEY)!, null).games[0]).toMatchObject({ world: 'two', purse });
  });

  it('survives a damaged save as far as it can', () => {
    for (const bad of [undefined, null, 'x', [], { earned: -5, spent: 'lots', sticks: ['a'] }, { earned: null, sticks: 7 }]) expect(purseFrom(bad)).toEqual(EMPTY);
    expect(purseFrom({ earned: 3.7, sticks: { dragon: { tune: 1, show: true, color: 4 }, 'Not an id': {}, gone: null } })).toEqual({ earned: 3, spent: 0, records: [], stops: {}, busked: [], sticks: { dragon: { tune: false, show: true, color: null } } });
  });
});

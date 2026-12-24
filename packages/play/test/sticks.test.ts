import { describe, expect, it } from 'vitest';
import { StickDef } from '@bb/schema';
import { gearFrom, PLAIN, playerDrums, REWARDS } from '../src/career';
import { EMPTY, purseFrom } from '../src/purse';
import { readSaves } from '../src/saves';
import { colorsOf, lookOfPair, owns, PAIRS, pairOf, PLAIN_PAIR, recolor } from '../src/sticks';

const bought = purseFrom({ sticks: { dragon: { color: 'ink' }, tuesday: {}, gold: {} } });
const drum = { kind: 'bucket-stack', color: '#2fc6b8' } as const;

describe('the stick catalogue', () => {
  it('has pairs to buy, the plain one, and the three won with fans', () => {
    expect(new Set(PAIRS.map((p) => p.id)).size).toBe(PAIRS.length);
    expect(PAIRS.filter((p) => p.from === 'start')).toHaveLength(1);
    expect(PAIRS.filter((p) => p.from === 'shop').length).toBeGreaterThanOrEqual(18);
    expect(PAIRS.filter((p) => p.from === 'fans').map((p) => p.id).sort()).toEqual(REWARDS.filter((r) => r.kind === 'sticks').map((r) => r.id).sort());
    expect(PAIRS.filter((p) => p.from === 'story').map((p) => p.id)).toEqual(['tuesday']);
  });

  it('refuses a price on a pair that is not for sale, and a shop pair without one', () => {
    expect(StickDef.safeParse({ ...pairOf('gold'), price: 10 }).success).toBe(false);
    expect(StickDef.safeParse({ ...pairOf('dragon'), price: undefined }).success).toBe(false);
    expect(StickDef.safeParse({ ...pairOf('dragon'), damage: 2 }).success).toBe(false);
  });

  it('gives you only what you bought, and nobody the Tuesday Sticks', () => {
    expect(['dragon', 'puff', 'tuesday', 'gold', 'mud'].filter((id) => owns(id, bought))).toEqual(['dragon']);
    expect(gearFrom({ sticks: 'dragon' }, bought).sticks).toBe('dragon');
    for (const sticks of ['puff', 'tuesday', 'mud']) expect(gearFrom({ sticks }, bought).sticks).toBe('plain');
    const { games } = readSaves(JSON.stringify({ games: [{ id: 'g', world: 'w', gear: { sticks: 'dragon' }, purse: bought }] }), null);
    expect(games[0]!.gear.sticks).toBe('dragon');
  });

  it('keeps drafts from the studio out of the game', () => {
    expect(StickDef.safeParse({ ...pairOf('plain'), id: 'new', from: 'draft' }).success).toBe(true);
    expect(StickDef.safeParse({ ...pairOf('dragon'), from: 'draft' }).success).toBe(false); // still has a price
    for (const p of PAIRS.filter((p) => p.from === 'draft')) expect(owns(p.id, purseFrom({ sticks: { [p.id]: {} } }))).toBe(false);
  });

  it('comes in its first colours until you pick others', () => {
    const dragon = pairOf('dragon')!;
    expect(colorsOf(dragon, EMPTY).id).toBe('jade');
    expect(colorsOf(dragon, bought).id).toBe('ink');
    expect(colorsOf(dragon, recolor(bought, 'dragon', 'nonsense')).id).toBe('jade');
    const walnut = recolor(EMPTY, 'plain', 'walnut');
    expect(colorsOf(PLAIN_PAIR, walnut).id).toBe('walnut');
    expect(owns('plain', walnut)).toBe(false);
    // Painting a pair keeps its upgrades.
    expect(recolor(purseFrom({ sticks: { dragon: { tune: true } } }), 'dragon', 'cloud').sticks.dragon).toEqual({ tune: true, show: false, color: 'cloud' });
  });

  it('changes nothing about a drum but the sticks on it', () => {
    const plain = playerDrums(drum, PLAIN, bought);
    for (const p of PAIRS.filter((p) => owns(p.id, bought))) expect(playerDrums(drum, { ...PLAIN, sticks: p.id }, bought)).toEqual({ ...plain, sticks: lookOfPair(p, bought) });
  });
});

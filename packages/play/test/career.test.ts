import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { EXTRAS, WARDROBE } from '@bb/characters';
import { WorldDef } from '@bb/schema';
import { fansOf, GEAR, gearFrom, locked, nextReward, opened, PLAIN, playerDrums, rankAt, RANKS, REWARDS, starCount, starsOf } from '../src/career';
import { EMPTY } from '../src/purse';
import { readSaves } from '../src/saves';
import { resetGame, useGame } from '../src/store';

const worlds = readdirSync('assets/data/worlds').map((f) => WorldDef.parse(JSON.parse(readFileSync(`assets/data/worlds/${f}`, 'utf8'))));
const all = worlds.flatMap((w) => w.tiers.flatMap((t, i) => w.encounters.filter((e) => !e.tiers || e.tiers.includes(t)).map((e) => (i ? `${e.id}@${t}` : e.id))));
const perfect = (score: number) => ({ won: all, best: Object.fromEntries(all.map((id) => [id, score])) });

describe('stars and fans', () => {
  it('count the best result of each battle, later tiers for more', () => {
    const c = { won: ['a', 'a@3'], best: { a: 0.95, 'a@3': 0.85, lost: 1 } };
    expect(starCount(c)).toBe(5);
    expect(fansOf(c)).toBe(3 * 35 + 2 * 105);
  });

  it('a win saved before scores were kept is worth one star', () => {
    expect(starsOf('a', { won: new Set(['a']), best: {} })).toBe(1);
    const { games } = readSaves(JSON.stringify({ games: [{ id: 'g', who: 'pocket', world: 'w', won: ['a', 'b'] }] }), null);
    expect(starCount(games[0]!)).toBe(2);
    expect(games[0]!.gear).toEqual(PLAIN);
  });

  it('playing again only pays when it goes better', () => {
    resetGame();
    const { win } = useGame.getState();
    win('a', 0.85);
    const first = useGame.getState();
    win('a', 0.7);
    expect(useGame.getState()).toBe(first);
    win('a', 0.95);
    expect(fansOf(useGame.getState())).toBe(105);
  });

  it('damaged saves keep their good scores', () => {
    const { games } = readSaves(JSON.stringify({ games: [{ id: 'g', world: 'w', won: ['a'], best: { a: 0.9, b: 'x', c: 7 }, gear: { sticks: 'gold', paint: 'mud' } }] }), null);
    expect(games[0]!.best).toEqual({ a: 0.9 });
    expect(games[0]!.gear).toEqual({ ...PLAIN, sticks: 'gold' });
    expect(gearFrom(null)).toEqual(PLAIN);
  });
});

describe('rewards', () => {
  it('exist, in order, and each prize in the wardrobe has one', () => {
    expect(REWARDS.map((r) => r.fans)).toEqual([...REWARDS.map((r) => r.fans)].sort((a, b) => a - b));
    const wear = [...Object.values(WARDROBE).flat(), ...EXTRAS].filter((c) => c.prize).map((c) => c.id);
    expect(REWARDS.filter((r) => r.kind === 'wear').map((r) => r.id).sort()).toEqual(wear.sort());
    for (const slot of ['sticks', 'paint', 'sound'] as const) expect(REWARDS.filter((r) => r.kind === slot).map((r) => r.id).sort()).toEqual(GEAR[slot].slice(1).map((g) => g.id).sort());
  });

  it('can all be won, and most of them with one star a battle', () => {
    expect(nextReward(fansOf(perfect(1)))).toBeUndefined();
    expect(opened(0, fansOf(perfect(0.6))).length).toBeGreaterThan(REWARDS.length / 2);
    expect(rankAt(fansOf(perfect(1)))).toBe(RANKS.length - 1);
  });

  it('stay shut until then', () => {
    expect(locked('sticks', 'gold', 499)).toBe(500);
    expect(locked('sticks', 'gold', 500)).toBe(0);
    expect(locked('wear', 'beanie', 0)).toBe(0);
  });

  it('no level asks for more stars than there are', () => {
    for (const w of worlds) expect(w.nextStars).toBeLessThan(all.length * 3);
  });

  it('change how the drum looks and sounds, not which drum it is', () => {
    const drum = worlds[0]!.playerInstrument;
    expect(playerDrums(drum, PLAIN, EMPTY)).toMatchObject({ kind: drum.kind, kit: drum.kind, colors: { low: drum.color } });
    expect(playerDrums(drum, { sticks: 'gold', paint: 'electric', sound: 'big' }, EMPTY)).toMatchObject({ kind: drum.kind, kit: 'double-bucket', sticks: { shape: 'metal' } });
  });
});

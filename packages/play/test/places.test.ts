import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WorldDef } from '@bb/schema';
import { checkWorld, layoutWorld, resolvePoint } from '@bb/world';
import { EMPTY, purseFrom } from '../src/purse';
import { owns, pairOf } from '../src/sticks';
import { buy, planRoom, WALL } from '../src/places/shop';
import { resetGame, useGame } from '../src/store';

const world = WorldDef.parse(JSON.parse(readFileSync('assets/data/worlds/level-02.json', 'utf8')));

describe('buying sticks (ADR-0012)', () => {
  it('takes the price once and keeps the colours you chose', () => {
    const after = buy(purseFrom({ earned: 200 }), 'dragon', 'ink', 200);
    expect(after).toMatchObject({ earned: 200, spent: 150, sticks: { dragon: { tune: false, show: false, color: 'ink' } } });
    expect(owns('dragon', after)).toBe(true);
    expect(buy(after, 'dragon', 'jade', 200)).toBe(after);
  });
  it('sells nothing you cannot pay, and nothing that is not for sale', () => {
    expect(buy(EMPTY, 'dragon', 'ink', 149)).toBe(EMPTY);
    for (const id of ['tuesday', 'gold', 'plain', 'nothing']) expect(buy(EMPTY, id, 'x', 9999)).toBe(EMPTY);
  });
  it('hangs up everything for sale and the Tuesday Sticks', () => {
    expect(WALL.filter((p) => p.price)).toHaveLength(WALL.length - 1);
    expect(WALL.at(-1)).toBe(pairOf('tuesday'));
  });
});

describe('the room', () => {
  it.each([[370, 520], [343, 330], [434, 320], [480, 360], [634, 400], [440, 560], [800, 520], [570, 700], [690, 780]])('has pairs big enough to tap on %i by %i, all in view and none over another', (w, h) => {
    const { pegs, cell, view } = planRoom(w, h);
    expect(Math.min(...cell) * Math.min(w / view.width, h / view.height)).toBeGreaterThanOrEqual(44);
    expect(pegs).toHaveLength(WALL.length);
    pegs.forEach(([x, y], i) => {
      expect(Math.abs(x - view.x) + cell[0] / 2).toBeLessThanOrEqual(view.width / 2 + 1e-6);
      expect(Math.abs(y - view.y) + cell[1] / 2).toBeLessThanOrEqual(view.height / 2 + 1e-6);
      for (const [ox, oy] of pegs.slice(0, i)) expect(Math.abs(x - ox) > cell[0] - 1e-6 || Math.abs(y - oy) > cell[1] - 1e-6).toBe(true);
    });
  });
});

describe('places on a map (ADR-0014)', () => {
  it('the drum shop is at the door of the music store', () => {
    const layout = layoutWorld(world);
    const door = layout.props.find((p) => p.kind === 'music-door')!;
    const [x, z] = resolvePoint(layout, world.places[0]!.position);
    expect(Math.hypot(x - door.x, z - door.z)).toBeLessThan(2);
  });
  it('a door nobody can reach, or an id used twice, is a mistake in the map', () => {
    const broken = structuredClone(world);
    broken.places[0]!.position = { block: [2, 3], offset: [45, 9] };
    broken.places[0]!.id = broken.encounters[0]!.id;
    const said = checkWorld(broken).map((i) => i.message).join('\n');
    expect(said).toMatch(/Drum shop/);
    expect(said).toMatch(/share an id/);
  });
  it('you go in one place at a time, and not in the middle of something', () => {
    resetGame();
    useGame.getState().visit('a');
    expect(useGame.getState().visiting).toEqual({ id: 'a', stage: 'in' });
    useGame.getState().visit('b');
    expect(useGame.getState().visiting!.id).toBe('a');
    resetGame();
    expect(useGame.getState().visiting).toBeNull();
  });
});

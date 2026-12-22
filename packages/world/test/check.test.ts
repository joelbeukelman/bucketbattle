import { describe, expect, it } from 'vitest';
import { WorldDef } from '@bb/schema';
import level01 from '../../../assets/data/worlds/level-01.json';
import level02 from '../../../assets/data/worlds/level-02.json';
import { anchorPoint, checkWorld, layoutWorld, resolvePoint } from '../src';

const world = WorldDef.parse(level01);
const edit = (fn: (w: WorldDef) => void) => {
  const w = structuredClone(world);
  fn(w);
  return checkWorld(w);
};

describe('checkWorld', () => {
  it.each([['1', level01], ['2', level02]])('finds no problems in level %s', (_, raw) => expect(checkWorld(WorldDef.parse(raw))).toEqual([]));

  it('level 2 is level 1 moved a block north: the streets they share match, and it starts on the busker corner', () => {
    const next = WorldDef.parse(level02);
    expect(next.blocks.slice(1)).toEqual(world.blocks.slice(0, 2));
    const [row, col] = (world.encounters[0]!.position as { block: [number, number] }).block;
    expect(next.spawn.position).toEqual({ ...world.encounters[0]!.position, block: [row + 1, col] });
  });

  it('catches a boss nobody can unlock', () => {
    expect(edit((w) => (w.encounters[0]!.boss = { wins: 1 }))[0]?.message).toMatch(/never be unlocked/);
  });

  it('warns when a musician is behind a tree, seen from the camera', () => {
    const tree = layoutWorld(world).trees[0]!;
    expect(edit((w) => (w.encounters[0]!.position = [tree.x - 3, tree.z - 3])).map((i) => i.message)).toContain('Gallon is hidden by a tree (W2)');
  });

  it('catches a start point inside a building or off the map', () => {
    expect(edit((w) => (w.spawn.position = { block: [2, 0], offset: [24, 20] }))[0]?.message).toMatch(/inside a building/);
    expect(edit((w) => (w.spawn.position = [-20, 5]))[0]?.message).toMatch(/off the map/);
  });

  it('catches overlapping pinned lots', () => {
    const issues = edit((w) => (w.blocks[1]![1]!.lots.push({ kind: 'building', rect: [2, 2, 3, 3], stories: 2 })));
    expect(issues).toContainEqual({ level: 'error', message: 'Pinned lots overlap', block: [1, 1] });
  });

  it('warns about repeated neighbours (W3) and central towers (W11)', () => {
    expect(edit((w) => (w.blocks[2]![1]!.theme = 'garden')).map((i) => i.message)).toContainEqual(expect.stringMatching(/W3/));
    expect(edit((w) => (w.blocks[1]![2]!.theme = 'towers')).map((i) => i.message)).toContainEqual(expect.stringMatching(/W11/));
  });
});

describe('anchorPoint', () => {
  it('round-trips through resolvePoint, including points out in the street', () => {
    const layout = layoutWorld(world);
    for (const [x, z] of [[40, 30], [12.5, 60], [5, 5], [layout.bounds.w - 2, layout.bounds.d - 2]] as const)
      expect(resolvePoint(layout, anchorPoint(layout, x, z))).toEqual([x, z]);
  });
});

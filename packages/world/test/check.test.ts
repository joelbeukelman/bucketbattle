import { describe, expect, it } from 'vitest';
import { WorldDef } from '@bb/schema';
import level01 from '../../../assets/data/worlds/level-01.json';
import { anchorPoint, checkWorld, layoutWorld, resolvePoint } from '../src';

const world = WorldDef.parse(level01);
const edit = (fn: (w: WorldDef) => void) => {
  const w = structuredClone(world);
  fn(w);
  return checkWorld(w);
};

describe('checkWorld', () => {
  it('finds no problems in level 1', () => expect(checkWorld(world)).toEqual([]));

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

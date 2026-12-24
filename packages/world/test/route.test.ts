import { describe, expect, it } from 'vitest';
import { WorldDef } from '@bb/schema';
import level01 from '../../../assets/data/worlds/level-01.json';
import level02 from '../../../assets/data/worlds/level-02.json';
import { clearLine, layoutWorld, resolvePoint, route } from '../src';

const R = 0.52;
describe('route', () => {
  const bounds = { x: 0, z: 0, w: 40, d: 40 };
  it('goes straight where it can', () => expect(route([5, 5], [30, 8], R, [], bounds)).toEqual([[30, 8]]));

  it('goes round a building, and up to one you tap on', () => {
    const solids = [{ x: 10, z: 0, w: 10, d: 30 }];
    const way = route([5, 5], [25, 5], R, solids, bounds);
    expect(way.length).toBeGreaterThan(1);
    expect(way.at(-1)).toEqual([25, 5]);
    [[5, 5] as [number, number], ...way].reduce((a, b) => (expect(clearLine(a, b, R, solids)).toBe(true), b));
    expect(route([5, 5], [11, 5], R, solids, bounds).at(-1)![0]).toBeLessThan(10);
  });

  it('gets as near as it can when there is no way in', () => {
    const solids = [{ x: 20, z: 0, w: 2, d: 40 }];
    expect(route([5, 5], [35, 5], R, solids, bounds).at(-1)![0]).toBeGreaterThan(17);
  });

  it.each([['1', level01], ['2', level02]])('finds the way to everybody on level %s, quickly', (_, raw) => {
    const world = WorldDef.parse(raw);
    const layout = layoutWorld(world);
    const at = resolvePoint(layout, world.spawn.position);
    for (const e of world.encounters) {
      const to = resolvePoint(layout, e.position);
      const way = route(at, to, R, layout.colliders, layout.bounds);
      expect(Math.hypot(way.at(-1)![0] - to[0], way.at(-1)![1] - to[1]), e.id).toBeLessThan(2);
      way.reduce((a, b) => (expect(clearLine(a, b, R, layout.colliders)).toBe(true), b), at);
    }
    const t = performance.now();
    for (let i = 0; i < 10; i++) route(at, [layout.bounds.x + layout.bounds.w - 2, layout.bounds.z + 2], R, layout.colliders, layout.bounds);
    expect((performance.now() - t) / 10).toBeLessThan(40);
  });
});

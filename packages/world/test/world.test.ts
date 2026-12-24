import { describe, expect, it } from 'vitest';
import { WorldDef } from '@bb/schema';
import level01 from '../../../assets/data/worlds/level-01.json';
import level02 from '../../../assets/data/worlds/level-02.json';
import { createMapProjection, generateLots, layoutWorld, resolveCircle, resolvePoint } from '../src';

const world = WorldDef.parse(level01);

describe('level-01 world data', () => {
  it('validates against the schema', () => {
    expect(world.blocks).toHaveLength(3);
    expect(world.blocks[0]).toHaveLength(4);
  });

  it('rejects a lot that overflows its block', () => {
    const bad = structuredClone(level01) as any;
    bad.blocks[0][1].lots[0].rect = [8, 0, 7, 6];
    expect(WorldDef.safeParse(bad).success).toBe(false);
  });
});

describe('generateLots', () => {
  it('is deterministic for the same seed', () => {
    const block = world.blocks[1]![0]!;
    expect(generateLots(block, world.blockSize)).toEqual(generateLots(block, world.blockSize));
  });

  it('covers every interior tile exactly once', () => {
    const [bw, bd] = world.blockSize;
    for (const row of world.blocks)
      for (const block of row) {
        const count = Array(bw * bd).fill(0);
        for (const { rect: [x, z, w, d] } of generateLots(block, world.blockSize))
          for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) count[j * bw + i]++;
        expect(count.every((n) => n === 1)).toBe(true);
      }
  });

  it('respects maxStories (W11)', () => {
    const block = world.blocks[2]![1]!;
    for (const lot of generateLots(block, world.blockSize)) if (lot.kind === 'building') expect(lot.stories).toBeLessThanOrEqual(3);
  });
});

describe('layoutWorld', () => {
  const layout = layoutWorld(world);

  it('keeps every block inside the world bounds', () => {
    for (const b of layout.blocks) {
      expect(b.outer.x).toBeGreaterThanOrEqual(0);
      expect(b.outer.x + b.outer.w).toBeLessThanOrEqual(layout.bounds.w);
      expect(b.outer.z + b.outer.d).toBeLessThanOrEqual(layout.bounds.d);
    }
  });

  it('puts spawn and encounters on walkable ground, not inside buildings', () => {
    const points = [world.spawn.position, ...world.encounters.map((e) => e.position)].map((p) => resolvePoint(layout, p));
    for (const [x, z] of points) {
      const inside = layout.colliders.some((r) => x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d);
      expect(inside).toBe(false);
    }
  });

  it('places the school and music landmarks with roof signs (W10)', () => {
    const signs = layout.blocks.flatMap((b) => b.lots).flatMap((l) => (l.kind === 'building' && l.roofSign ? [l.roofSign] : []));
    expect(signs).toEqual(expect.arrayContaining(['SCHOOL', 'VINYL', 'HOME']));
  });
});

describe('street dressing', () => {
  const layout = layoutWorld(world);

  it('is deterministic', () => expect(layoutWorld(world).props).toEqual(layout.props));

  it('stays inside the instance budget (W6 detail is boxes, 12 triangles each)', () => {
    expect(layout.facades.length).toBeGreaterThan(1000);
    expect(layout.facades.length).toBeLessThan(12000);
  });

  it('dresses the other two sides too, on the outside of the walls and without touching the front', () => {
    expect(layout.backs.length).toBeGreaterThan(500);
    expect(layout.facades.length + layout.backs.length).toBeLessThan(20000);
    const lots = layout.blocks.flatMap((b) => b.lots).filter((l) => l.kind === 'building');
    for (const p of layout.backs) {
      const deep = (r: (typeof lots)[number]['rect']) => Math.min(p.x - r.x, r.x + r.w - p.x, p.z - r.z, r.z + r.d - p.z);
      expect(Math.max(...lots.map((l) => deep(l.rect)))).toBeLessThan(0.5);
    }
  });

  it('leaves room around the spawn and every musician', () => {
    const points = [world.spawn.position, ...world.encounters.map((e) => e.position)].map((p) => resolvePoint(layout, p));
    for (const [x, z] of points) expect(layout.colliders.some((r) => x > r.x - 0.6 && x < r.x + r.w + 0.6 && z > r.z - 0.6 && z < r.z + r.d + 0.6)).toBe(false);
  });

  it('never parks a car on a crosswalk', () => {
    for (const car of layout.props.filter((p) => p.kind === 'car'))
      for (const m of layout.markings.filter((k) => k.kind === 'crosswalk'))
        expect(Math.abs(car.x - (m.x + m.w / 2)) < 2.1 + m.w / 2 && Math.abs(car.z - (m.z + m.d / 2)) < 0.95 + m.d / 2).toBe(false);
  });
});

describe.each([['level-01', level01], ['level-02', level02]])('open lots in %s', (_, json) => {
  const def = WorldDef.parse(json);
  const layout = layoutWorld(def);

  it('furnishes the yard, skate park and court', () => {
    const kinds = new Set(layout.props.map((p) => p.kind));
    for (const k of ['clock-tower', 'quarter-pipe', 'court-paint', 'hoop', 'fence', 'school-bus'] as const) expect(kinds).toContain(k);
  });

  it('keeps every musician reachable on foot from the spawn', () => {
    const step = 0.5;
    const free = (x: number, z: number) => {
      const [px, pz] = resolveCircle(x, z, 0.45, layout.colliders, layout.bounds);
      return Math.hypot(px - x, pz - z) < 0.01;
    };
    const [sx, sz] = resolvePoint(layout, def.spawn.position);
    const cols = Math.ceil(layout.bounds.w / step);
    const rows = Math.ceil(layout.bounds.d / step);
    const seen = new Uint8Array(cols * rows);
    const queue = [[Math.round(sx / step), Math.round(sz / step)]];
    while (queue.length) {
      const [i, j] = queue.pop()! as [number, number];
      if (i < 0 || j < 0 || i >= cols || j >= rows || seen[j * cols + i] || !free(i * step, j * step)) continue;
      seen[j * cols + i] = 1;
      queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    for (const e of def.encounters) {
      const [x, z] = resolvePoint(layout, e.position);
      const near = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([a, b]) => seen[Math.round((z + b!) / step) * cols + Math.round((x + a!) / step)]);
      expect(near, e.id).toBe(true);
    }
  });
});

describe('resolveCircle', () => {
  const bounds = { x: 0, z: 0, w: 100, d: 100 };
  const wall = { x: 10, z: 10, w: 10, d: 10 };

  it('pushes a circle out of a rect edge', () => {
    const [x] = resolveCircle(9.8, 15, 0.5, [wall], bounds);
    expect(x).toBeCloseTo(9.5);
  });

  it('exits through the nearest edge when the centre is inside', () => {
    const [, z] = resolveCircle(15, 19, 0.5, [wall], bounds);
    expect(z).toBeCloseTo(20.5);
  });
});

describe('map projection', () => {
  it('round-trips world → map → world, with rotation', () => {
    const proj = createMapProjection({ x: 0, z: 0, w: 200, d: 100 }, { w: 160, h: 160 }, Math.PI / 4);
    const [mx, my] = proj.toMap(37, 81);
    const [x, z] = proj.toWorld(mx, my);
    expect(x).toBeCloseTo(37);
    expect(z).toBeCloseTo(81);
  });
});

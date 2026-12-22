import { describe, expect, it } from 'vitest';
import { WorldDef } from '@bb/schema';
import level01 from '../../../assets/data/worlds/level-01.json';
import level02 from '../../../assets/data/worlds/level-02.json';
import { checkWorld, groundsFor, layoutWorld, resolvePoint, type OpenLot } from '../src';

const lot = (feature: OpenLot['feature'], w: number, d: number): OpenLot => ({ kind: 'open', feature, seed: 1, rect: { x: 100, z: 50, w, d } });
const kinds = (l: OpenLot) => groundsFor(l).props.map((p) => p.kind);

describe('groundsFor', () => {
  it('dresses the court, the skate park and the yard', () => {
    expect(kinds(lot('court', 24, 24)).filter((k) => k === 'hoop')).toHaveLength(2);
    expect(kinds(lot('skate', 24, 24))).toEqual(expect.arrayContaining(['quarter-pipe', 'funbox', 'grind-rail', 'ledge']));
    expect(kinds(lot('plaza', 20, 24))).toEqual(expect.arrayContaining(['clock-tower', 'flagpole', 'picnic-table']));
    expect(kinds(lot('park', 48, 24))).toEqual([]);
  });

  it('puts two courts on a whole block', () => {
    expect(kinds(lot('court', 48, 24)).filter((k) => k === 'court-paint')).toHaveLength(2);
  });

  it('stays inside lots of any size the map editor can make', () => {
    for (const feature of ['court', 'skate', 'plaza'] as const)
      for (let w = 4; w <= 48; w += 4)
        for (let d = 4; d <= 24; d += 4) {
          const { props, trees } = groundsFor(lot(feature, w, d));
          for (const p of [...props, ...trees]) {
            expect(p.x >= 100 && p.x <= 100 + w && p.z >= 50 && p.z <= 50 + d).toBe(true);
            if ('span' in p && p.span) expect(p.span.every((n) => n >= 0)).toBe(true);
          }
        }
  });
});

describe('levels with dressed grounds', () => {
  for (const data of [level01, level02]) {
    const world = WorldDef.parse(data);
    it(`${world.name}: no errors, everyone reachable`, () => {
      const layout = layoutWorld(world);
      expect(checkWorld(world, layout).filter((i) => i.level === 'error')).toEqual([]);
    });
  }

  it('reports a musician who is walled in', () => {
    const world = WorldDef.parse(level02);
    const layout = layoutWorld(world);
    const e = world.encounters.find((m) => m.label === 'Bap')!;
    const [x, z] = resolvePoint(layout, e.position);
    const r = 7;
    const walls = [
      { x: x - r, z: z - r, w: r * 2, d: 0.5 },
      { x: x - r, z: z + r, w: r * 2, d: 0.5 },
      { x: x - r, z: z - r, w: 0.5, d: r * 2 },
      { x: x + r, z: z - r, w: 0.5, d: r * 2 + 0.5 },
    ];
    expect(checkWorld(world, { ...layout, colliders: [...layout.colliders, ...walls] }).map((i) => i.message)).toContain("Bap can't be reached on foot");
  });

  it('lets a musician moved onto a ramp keep the spot', () => {
    const moved = structuredClone(level02) as any;
    moved.encounters.find((e: any) => e.label === 'Deuce').position.offset = [21.8, 10.6]; // the funbox
    const layout = layoutWorld(WorldDef.parse(moved));
    expect(layout.props.some((p) => p.kind === 'funbox')).toBe(false);
  });
});

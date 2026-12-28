import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WorldDef } from '@bb/schema';
import { groundAt, layoutWorld, type PlacedProp } from '@bb/world';
import { buildProp, PropKit } from '../src/scene/props';
import { fineTree, fineTrunk } from '../src/scene/fine-props';

const level = (id: string) => layoutWorld(WorldDef.parse(JSON.parse(readFileSync(new URL(`../../../assets/data/worlds/${id}.json`, import.meta.url), 'utf8'))));
const tris = (k: PropKit) => {
  const { lit, glow } = k.build();
  return ((lit.attributes.position?.count ?? 0) + (glow.attributes.position?.count ?? 0)) / 3;
};
const one = (kind: PlacedProp['kind'], fine: boolean, v = 0.3) => {
  const k = new PropKit();
  k.soft = true;
  k.fine = fine;
  buildProp(k, { kind, x: 0, y: 0, z: 0, facing: 0, v });
  return k;
};

describe('street furniture close up (ADR-0021)', () => {
  // The close-up builds are drawn on a handful of blocks at once; each stays inside its share.
  const MOST: Partial<Record<PlacedProp['kind'], number>> = { car: 640, lamp: 360, signal: 300, hydrant: 420, 'trash-can': 280, 'newspaper-box': 180, bench: 420, planter: 320 };

  it('has a close-up build, more detailed than the far one and inside its share, for every kind that has one', () => {
    for (const [kind, most] of Object.entries(MOST) as [PlacedProp['kind'], number][])
      for (const v of [0.1, 0.5, 0.9]) {
        const [far, near] = [tris(one(kind, false, v)), tris(one(kind, true, v))];
        expect(near, kind).toBeGreaterThan(far);
        expect(near, kind).toBeLessThanOrEqual(most);
      }
  });

  it('gives soft normals of unit length, and keeps a box corner a corner', () => {
    const k = new PropKit();
    k.soft = true;
    k.box(1, 1, 1, '#ffffff', [0, 0, 0]);
    k.rbox(1, 1, 1, '#ffffff', [3, 0, 0], undefined, 0.2);
    const { lit } = k.build();
    const n = lit.attributes.normal!;
    for (let i = 0; i < n.count; i++) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 4);
    // The plain box's 12 triangles keep their flat sides.
    for (let i = 0; i < 36; i++) expect(Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i)))).toBeCloseTo(1, 4);
    // The cut box's corners lean between its sides: rounded.
    let between = 0;
    for (let i = 36; i < n.count; i++) if (Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))) < 0.95) between++;
    expect(between).toBeGreaterThan(0);
  });

  it('keeps small parts out of the shadow pass', () => {
    const k = one('car', true);
    const { lit, casts } = k.build();
    expect(casts).toBeGreaterThan(0);
    expect(casts).toBeLessThan(lit.attributes.position!.count);
  });

  it('builds a close-up tree', () => {
    const [top, trunk] = [new PropKit(), new PropKit()];
    top.soft = trunk.soft = true;
    fineTree(top);
    fineTrunk(trunk, '#6b5444');
    expect(tris(top) + tris(trunk)).toBeLessThan(800);
  });

  it('adds at most so much to a level if every block were close up', () => {
    for (const id of ['level-01', 'level-02']) {
      const layout = level(id);
      const [far, near] = [false, true].map((fine) => {
        const k = new PropKit();
        k.soft = true;
        k.fine = fine;
        layout.props.forEach((p) => buildProp(k, p));
        return tris(k);
      });
      expect(near - far, id).toBeLessThan(70_000);
    }
  });
});

describe('what is underfoot', () => {
  it('is soft in parks and gardens and hard on the street', () => {
    const layout = level('level-02');
    const green = layout.blocks.flatMap((b) => b.lots).find((l) => l.kind === 'open' && (l.feature === 'park' || l.feature === 'garden'))!;
    expect(green).toBeDefined();
    expect(groundAt(layout, green.rect.x + green.rect.w / 2, green.rect.z + green.rect.d / 2)).toBe('soft');
    const street = layout.streets[0]!.rect;
    expect(groundAt(layout, street.x + street.w / 2, street.z + street.d / 2)).toBe('hard');
  });
});

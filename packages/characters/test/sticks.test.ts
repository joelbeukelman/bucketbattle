import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { StickDef, StickShape, type StickLook } from '@bb/schema';
import { buildStick, type StickDetail } from '../src';
import file from '../../../assets/data/sticks.json';

const pairs = StickDef.array().parse(file);
const looks = pairs.flatMap((p) => p.colors.map((c): [string, StickLook] => [`${p.id} ${c.id}`, { shape: p.shape, colors: c.of }]));
const triangles = (g: THREE.BufferGeometry) => g.attributes.position!.count / 3;
/** Two are always in hand, and the heaviest outfits leave little room: see wardrobe.test.ts. */
const MOST: Record<StickDetail, number> = { hand: 1100, battle: 130, street: 48 };

describe('sticks', () => {
  it('builds every shape a pair can have', () => {
    expect(new Set(pairs.map((p) => p.shape))).toEqual(new Set(StickShape.options));
  });

  it.each(looks)('%s stays light, whole and the same every time', (_, look) => {
    for (const [detail, most] of Object.entries(MOST) as [StickDetail, number][]) {
      const g = buildStick(look, detail);
      expect(triangles(g), detail).toBeLessThanOrEqual(most);
      for (const a of Object.values(g.attributes)) expect(Array.from(a.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(buildStick(look, detail).attributes.position!.array)).toEqual(Array.from(g.attributes.position!.array));
      // From about the tip to about the butt, and never so wide that it hides a drum.
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(min.y).toBeGreaterThan(-0.8);
      expect(min.y).toBeLessThan(0.15);
      expect(max.y).toBeGreaterThan(9.5);
      expect(max.y).toBeLessThan(11);
      expect(Math.max(-min.x, max.x, -min.z, max.z)).toBeLessThan(1.7);
    }
  });

  it('faces outwards, so nothing is see-through from the front', () => {
    for (const [name, look] of looks) for (const detail of Object.keys(MOST) as StickDetail[]) {
      const p = buildStick(look, detail).attributes.position!;
      // The volume inside a closed shape is positive only when its facets face out.
      let volume = 0;
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < p.count; i += 3) volume += a.fromBufferAttribute(p, i).dot(b.fromBufferAttribute(p, i + 1).cross(c.fromBufferAttribute(p, i + 2))) / 6;
      expect(volume, `${name} ${detail}`).toBeGreaterThan(0.5);
    }
  });
});

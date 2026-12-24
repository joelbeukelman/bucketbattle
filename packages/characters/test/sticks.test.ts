import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { StickDef, StickShape, type StickLook } from '@bb/schema';
import { buildStick, STICK_PARTS, type StickDetail } from '../src';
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

  it('is as slim as a real one', () => {
    // A 5A is 28 times as long as it is wide. Novelties may be fatter, but never clubs.
    const width = (y0: number, y1: number, g: THREE.BufferGeometry) => {
      const p = g.attributes.position!;
      let r = 0;
      for (let i = 0; i < p.count; i++) if (p.getY(i) >= y0 && p.getY(i) <= y1) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)));
      return r * 2;
    };
    for (const [name, look] of looks) {
      const g = buildStick(look, 'hand');
      const slim = 10 / width(3, 9.9, g);
      if (look.shape === 'plain') expect(slim, name).toBeGreaterThan(24);
      else if (!['timber', 'pixel'].includes(look.shape)) expect(slim, name).toBeGreaterThan(11);
    }
  });

  it('can be made thinner or thicker, never longer', () => {
    const size = (width?: number) => new THREE.Box3().setFromBufferAttribute(buildStick({ ...looks[0]![1], width }, 'hand').attributes.position as THREE.BufferAttribute).getSize(new THREE.Vector3());
    expect(size(1.4).x / size().x).toBeCloseTo(1.4);
    expect(size(1.4).y).toBeCloseTo(size().y);
  });

  it('names every colour of every shape', () => {
    for (const p of pairs) for (const c of p.colors) expect(STICK_PARTS[p.shape].length, p.id).toBeLessThanOrEqual(c.of.length);
  });

  it('faces outwards, so nothing is see-through from the front', () => {
    for (const [name, look] of looks) for (const detail of Object.keys(MOST) as StickDetail[]) {
      const p = buildStick(look, detail).attributes.position!;
      // The volume inside a closed shape is positive only when its facets face out.
      let volume = 0;
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < p.count; i += 3) volume += a.fromBufferAttribute(p, i).dot(b.fromBufferAttribute(p, i + 1).cross(c.fromBufferAttribute(p, i + 2))) / 6;
      expect(volume, `${name} ${detail}`).toBeGreaterThan(0.2);
    }
  });
});

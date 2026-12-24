import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CharacterDef } from '@bb/schema';
import * as THREE from 'three';
import { buildCharacter } from '../src';
import { REST, setFace } from '../src/face';

const cast = readdirSync('assets/data/characters').map((f) => CharacterDef.parse(JSON.parse(readFileSync(`assets/data/characters/${f}`, 'utf8'))));

/** Where the points that differ between two faces are, in character space. */
function points(def: CharacterDef, face: Partial<typeof REST>) {
  const { root, rig } = buildCharacter(def, 'hero', 'apose');
  setFace(rig, { ...REST, ...face });
  const mesh = root.children.find((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh && (o.geometry.attributes.position as THREE.BufferAttribute).updateRanges.length > 0)!;
  const p = mesh.geometry.attributes.position as THREE.BufferAttribute;
  const { start, count } = p.updateRanges[0]!;
  return { all: [...(p.array as Float32Array)], lips: [...(p.array as Float32Array).slice(start, start + count)], start, count };
}

describe('lips', () => {
  it.each(cast.map((c) => [c.name, c] as const))('%s: every expression is drawn, and only the mouth moves', (_, def) => {
    const rest = points(def, {});
    for (const face of [{ smile: 1 }, { smile: -1 }, { smile: 1, open: 1 }, { open: 1 }]) {
      const now = points(def, face);
      expect(now.lips.every(Number.isFinite)).toBe(true);
      expect(now.lips).not.toEqual(rest.lips);
      const outside = (a: number[]) => [...a.slice(0, now.start), ...a.slice(now.start + now.count)];
      expect(outside(now.all)).toEqual(outside(rest.all));
      // It opens by the mouth, not by a jump: nothing leaves the face.
      now.lips.forEach((v, i) => expect(Math.abs(v - rest.lips[i]!)).toBeLessThan(def.body.height * 0.06));
    }
  });
  it('a smile lifts the corners and widens the mouth, a frown drops them', () => {
    const def = cast.find((c) => c.name === 'Bap')!;
    const corner = (smile: number) => {
      const { lips } = points(def, { smile });
      const at = lips.reduce((best, x, i) => (i % 3 === 0 && x > lips[best]! ? i : best), 0);
      return { x: lips[at]!, y: lips[at + 1]! };
    };
    expect(corner(1).y).toBeGreaterThan(corner(0).y);
    expect(corner(1).x).toBeGreaterThan(corner(0).x * 1.15);
    expect(corner(-1).y).toBeLessThan(corner(0).y);
  });
});

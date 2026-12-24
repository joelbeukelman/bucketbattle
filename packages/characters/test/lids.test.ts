import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CharacterDef } from '@bb/schema';
import { buildCharacter } from '../src';
import { MOODS, REST, setFace } from '../src/face';

const cast = readdirSync('assets/data/characters').map((f) => CharacterDef.parse(JSON.parse(readFileSync(`assets/data/characters/${f}`, 'utf8'))));

describe('eyelids', () => {
  it.each(cast.map((c) => [c.name, c] as const))('%s: lids move on the eye, never up over the brow', (_, def) => {
    for (const rendition of ['hero', 'map'] as const) {
      const { rig } = buildCharacter(def, rendition, 'apose');
      const [eye, lid, cheek] = [rig.LeftEye, rig.LeftLid, rig.LeftCheek].map((b) => b.userData.rest.y as number) as [number, number, number];
      const r = (eye - cheek) / 1.12;
      // It hangs from the resting lid, inside the eye, and only ever closes downwards.
      expect(lid).toBeLessThan(eye + r);
      expect(lid).toBeGreaterThan(eye - r * 0.3);
      for (const face of [...Object.values(MOODS), { shut: 1 }, { squint: 1 }]) {
        setFace(rig, { ...REST, ...face });
        expect(rig.LeftLid.position.y).toBe(lid);
        expect(rig.LeftLid.scale.y).toBeLessThanOrEqual(1);
        expect(rig.LeftCheek.scale.x).toBeLessThanOrEqual(1);
      }
    }
  });
});

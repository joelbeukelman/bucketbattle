import { describe, expect, it } from 'vitest';
import { buildCrowdBody } from '@bb/characters';
import { BODIES, bodyFor } from '../src/scene/bodies';
import { EXTRAS, lookOfExtra } from '../src/scene/extras';
import { packBody } from '../src/scene/folk-pack';
import { lookOfPerson } from '../src/scene/people';

describe('full bodies for the street (ADR-0018)', () => {
  it('has a body for every age and hairstyle, and every kind of person gets one', () => {
    for (const age of ['child', 'teen', 'adult', 'elder'] as const)
      for (const hair of [0, 1, 2, 3]) expect(BODIES[bodyFor(age, hair)], `${age} ${hair}`).toMatchObject({ age, hair });
    for (const def of EXTRAS.people) for (let seed = 0; seed < 6; seed++) expect(BODIES[lookOfExtra(def, seed).body!]!.age).toBe(def.age);
    expect(lookOfPerson(3).body).toBeGreaterThanOrEqual(0);
  });

  it('builds every body in both builds, inside its budget, with colours that come apart', { timeout: 60000 }, () => {
    for (const { id, character } of BODIES)
      for (const [rendition, most] of [['hero', 10000], ['map', 2000]] as const) {
        const body = buildCrowdBody(character, rendition, rendition === 'map' ? 2 / 1.32 : 1);
        expect(body.triangles, `${id} ${rendition}`).toBeLessThan(most);
        // Standing up, hands at the hips, eyes in the head.
        expect(body.crown).toBeGreaterThan(1.1);
        expect(body.hands.right.y).toBeLessThan(body.shoulder[0]);
        expect(body.eyes.y).toBeGreaterThan(body.shoulder[0]);
        const w = body.geometry.attributes.aW!.array as Float32Array;
        // Some of it is skin, some top, some trousers, some hair, and nothing takes more than its whole colour.
        for (let slot = 0; slot < 4; slot++) {
          let most = 0;
          for (let i = slot; i < w.length; i += 4) most = Math.max(most, w[i]!);
          expect(most, `${id} ${rendition} slot ${slot}`).toBeGreaterThan(0.9);
          expect(most).toBeLessThan(1.2);
        }
        // What crosses from the worker is all there.
        const packed = packBody(body);
        expect(packed.position.length / 3).toBe(packed.limb.length / 2);
        expect(packed.base.length).toBe(packed.position.length);
        body.geometry.dispose();
      }
  });
});

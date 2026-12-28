import { describe, expect, it } from 'vitest';
import { buildCrowdBody, SECOND_COLOUR } from '@bb/characters';
import { BODIES, bodyFor, wornBy } from '../src/scene/bodies';
import { EXTRAS, gait, lookOfExtra } from '../src/scene/extras';
import { packBody } from '../src/scene/folk-pack';
import { lookOfPerson } from '../src/scene/people';

describe('full bodies for the street (ADR-0018)', () => {
  it('has a body for every age and hairstyle, and every kind of person gets one', () => {
    for (const age of ['child', 'teen', 'adult', 'elder'] as const)
      for (const hair of [0, 1, 2, 3]) expect(BODIES[bodyFor(age, hair)], `${age} ${hair}`).toMatchObject({ age, hair });
    for (const def of EXTRAS.people) for (let seed = 0; seed < 6; seed++) expect(BODIES[lookOfExtra(def, seed).body!]!.age).toBe(def.age);
    expect(lookOfPerson(3).body).toBeGreaterThanOrEqual(0);
  });

  it('dresses people in more than one outfit for each age and hair, and joggers in running kit (ADR-0026)', () => {
    for (const age of ['child', 'teen', 'adult', 'elder'] as const)
      for (const hair of [0, 1, 2, 3]) {
        const outfits = new Set(Array.from({ length: 8 }, (_, seed) => bodyFor(age, hair, 'watch', seed)));
        expect(outfits.size, `${age} ${hair}`).toBeGreaterThanOrEqual(2);
        for (const b of outfits) expect(BODIES[b]!.activities).toBeUndefined();
      }
    const jogger = EXTRAS.people.find((p) => p.activity === 'jog')!;
    for (let seed = 0; seed < 12; seed++) {
      const look = lookOfExtra(jogger, seed);
      expect(BODIES[look.body!]!.activities, `jogger ${seed}`).toContain('jog');
      // A headband the body already wears isn't worn twice.
      if (wornBy(look.body!).headband) expect(look.wear! & 4).toBe(0);
    }
    // Everyone gets a second colour that isn't their top.
    for (const def of EXTRAS.people) for (let seed = 0; seed < 4; seed++) {
      const look = lookOfExtra(def, seed);
      if (new Set(def.things ?? ['x', 'y']).size > 1) expect(look.thing, def.id).not.toBe(look.top);
    }
    expect(lookOfPerson(5).thing).not.toBe(lookOfPerson(5).top);
  });

  it('walks with the arm opposite the leg, runs leaning in with the elbows bent', () => {
    for (let t = 0.05; t < 2; t += 0.17) {
      const walk = gait('watch', t, 1.3, 0, true);
      // The left leg's swing and the left arm's go opposite ways (below 0 is forward for both).
      if (Math.abs(walk.legs) > 0.1) expect(Math.sign(walk.arms[0])).toBe(-Math.sign(walk.legs));
      const run = gait('jog', t, 2.8, 0, true);
      if (Math.abs(run.legs) > 0.1) expect(Math.sign(run.arms[0] + 0.22)).toBe(-Math.sign(run.legs));
      expect(run.arms[2]).toBeGreaterThan(1.2);
      expect(run.run).toBeGreaterThan(0.1);
      // Walking is highest with the feet together; running, in the air with them apart.
      if (Math.abs(walk.legs) < 0.05) expect(walk.bob).toBeGreaterThan(0.03);
      if (Math.abs(run.legs) > 0.65) expect(run.bob).toBeGreaterThan(0.05);
    }
    expect(gait('jog', 1, 2.8, 0, false).run).toBe(0);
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
        // Wherever the body says the second colour, some of it takes each person's; nothing more than its whole colour.
        const accent = body.geometry.attributes.aAccent!.array as Float32Array;
        const uses = JSON.stringify(character).includes(SECOND_COLOUR);
        expect(Math.max(...accent), `${id} ${rendition} second colour`).toBeGreaterThan(uses ? 0.9 : -1);
        expect(Math.max(...accent)).toBeLessThan(uses ? 1.2 : 0.01);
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
        expect(packed.accent.length).toBe(packed.position.length / 3);
        // The elbow is between the shoulder and the hand.
        expect(packed.elbow[0]).toBeLessThan(body.shoulder[0]);
        expect(packed.elbow[0]).toBeGreaterThan(body.hands.right.y);
        body.geometry.dispose();
      }
  });
});

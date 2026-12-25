import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BackingDef, CharacterDef, CurriculumDef, EnvironmentDef, GrooveDef, lessonsOf, MusicianDef, RudimentDef, WorldDef } from '@bb/schema';
import { createPlayWorld } from '../src/play-world';
import { onKerb } from '../src/battle/kerb';
import { EXTRAS, extraFor, lookOfExtra, petFor } from '../src/scene/extras';
import { along, leadOf, loungersOf, roundsOf, stepStreet, walkersOf } from '../src/scene/street-life';

const read = <T>(dir: string, parse: (raw: unknown) => T) =>
  readdirSync(`assets/data/${dir}`).map((f) => parse(JSON.parse(readFileSync(`assets/data/${dir}/${f}`, 'utf8'))));
const rudiments = (f: string) => JSON.parse(readFileSync(`assets/data/rudiments/${f}.json`, 'utf8'));
const curriculum = CurriculumDef.parse(rudiments('curriculum'));
const sources = {
  curriculum,
  lessons: lessonsOf(curriculum, [...RudimentDef.array().parse(rudiments('pas-40')), ...GrooveDef.array().parse(rudiments('grooves'))]),
  backings: BackingDef.array().parse(rudiments('backing')),
  environments: read('environments', (r) => EnvironmentDef.parse(r)),
  musicians: read('musicians', (r) => MusicianDef.parse(r)),
  characters: read('characters', (r) => CharacterDef.parse(r)),
};
const plays = read('worlds', (r) => WorldDef.parse(r)).map((world) => createPlayWorld({ world, ...sources }));

describe('extras (ADR-0017)', () => {
  it('the library has every age, plenty to do, and dogs and cats', () => {
    expect(new Set(EXTRAS.people.map((p) => p.age))).toEqual(new Set(['child', 'teen', 'adult', 'elder']));
    expect(new Set(EXTRAS.people.map((p) => p.activity)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(EXTRAS.pets.map((p) => p.kind))).toEqual(new Set(['dog', 'cat']));
    expect(new Set(EXTRAS.people.map((p) => p.id)).size).toBe(EXTRAS.people.length);
    // Dogs walk with people; somebody must be able to walk them.
    expect(EXTRAS.pets.some((p) => p.where.includes('walk'))).toBe(true);
    expect(EXTRAS.pets.some((p) => p.where.includes('stoop'))).toBe(true);
  });

  it('a crowd is a mix: forty people at a corner are of many kinds and ages', () => {
    const crowd = Array.from({ length: 40 }, (_, i) => extraFor('corner', i * 7 + 3));
    expect(new Set(crowd.map((l) => l.kind.id)).size).toBeGreaterThanOrEqual(8);
    expect(new Set(crowd.map((l) => l.kind.age)).size).toBe(4);
    // Nothing that only passes by stands in a crowd.
    expect(crowd.every((l) => !['skate', 'jog', 'stroller'].includes(l.kind.activity))).toBe(true);
  });

  it('children are small with big heads; elders stoop; everyone keeps their colours', () => {
    const child = lookOfExtra(EXTRAS.people.find((p) => p.age === 'child')!, 4);
    const elder = lookOfExtra(EXTRAS.people.find((p) => p.age === 'elder')!, 4);
    expect(child.size).toBeLessThan(0.7);
    expect(child.head).toBeGreaterThan(1.2);
    expect(elder.stoop).toBeGreaterThan(0.1);
    expect(lookOfExtra(EXTRAS.people[0]!, 9)).toEqual(lookOfExtra(EXTRAS.people[0]!, 9));
    expect(petFor('walk', 3)).toEqual(petFor('walk', 3));
  });

  it.each(plays.map((p) => [p.world.id, p] as const))('%s: people walk round every block on the pavement, clear of what stands there', (_, play) => {
    const src = { layout: play.layout, sidewalk: play.world.sidewalk, keepOut: play.encounters.map((e) => e.at) };
    const rounds = roundsOf(src);
    expect(rounds).toHaveLength(play.layout.blocks.length);
    let blocked = 0;
    let total = 0;
    for (const r of rounds)
      for (const [x, z] of r.pts) {
        expect(onKerb(play.layout, x, z)).toBe(true);
        total++;
        if (play.layout.colliders.some((c) => x > c.x && x < c.x + c.w && z > c.z && z < c.z + c.d)) blocked++;
      }
    // Now and then a pavement is full from side to side; nobody should walk through things for long.
    expect(blocked / total).toBeLessThan(0.03);
    // Never through a drummer.
    for (const r of rounds) for (const [x, z] of r.pts) for (const [ex, ez] of src.keepOut) expect(Math.hypot(x - ex, z - ez)).toBeGreaterThan(0.8);
    const walkers = walkersOf(rounds, 1);
    expect(walkers.length).toBeGreaterThanOrEqual(Math.min(22, rounds.length * 2));
    const loungers = loungersOf(src, 1);
    // They walk.
    const before = walkers.map((w) => w.s);
    for (let i = 0; i < 60; i++) stepStreet(walkers, loungers, 1 / 30, i / 30, { x: -100, z: -100 }, false);
    expect(walkers.filter((w, i) => w.s !== before[i]!).length).toBeGreaterThan(walkers.length * 0.6);
    // A dog stays near its walker, on a lead from the hand to the collar.
    for (const w of walkers.filter((w) => w.pet)) {
      expect(Math.hypot(w.pet!.x - w.x, w.pet!.z - w.z)).toBeLessThan(2.2);
      const lead = leadOf(w)!;
      expect(Math.hypot(lead[0] - lead[3], lead[2] - lead[5])).toBeLessThan(2.4);
    }
    expect(along(rounds[0]!, rounds[0]!.length + 1).x).toBeCloseTo(along(rounds[0]!, 1).x, 5);
  });
});

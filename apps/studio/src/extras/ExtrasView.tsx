import { useEffect, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { EnvironmentDef, ExtraDef, PetDef } from '@bb/schema';
import { armsFor, EXTRAS, lookOfExtra, lookOfPet, PACE, People, Pets, type Detail, type Look, type PetStance, type Stance } from '@bb/play';
import { Room } from '../shared/Room';

/** How far apart they stand, in metres. */
const GAP = 1.1;
/** A row for each age, then the animals. */
const AGES: ExtraDef['age'][] = ['child', 'teen', 'adult', 'elder'];
/** How they are drawn: the battle build, the street build the drummers have, or the simple people that stand in far off. */
export type Build = 'hero' | 'map' | 'simple';
const DETAIL: Record<Build, Detail> = {
  hero: { hero: 64, heroPx: 0, map: 64, mapPx: 0, triangles: Infinity },
  map: { hero: 0, heroPx: Infinity, map: 64, mapPx: 0, triangles: Infinity },
  simple: { hero: 0, heroPx: Infinity, map: 0, mapPx: Infinity, triangles: 0 },
};

type Shown = { person: Stance & { look: Look; kind: ExtraDef; phase: number } } | { pet: PetStance & { phase: number } };

/** Everyone in the library standing in rows, or one kind several times over in its colours. `walk`: on the spot, as they go along the street. */
function Lineup({ kind, pet, walk, build }: { kind: string | null; pet: string | null; walk: boolean; build: Build }) {
  const shown = useMemo<Shown[]>(() => {
    const person = (def: ExtraDef, seed: number, x: number, z: number): Shown => ({
      person: { x, y: 0, z, heading: 0, scale: 1, armL: 0, armR: 0, legs: 0, look: lookOfExtra(def, seed), kind: def, phase: seed * 1.7 },
    });
    const animal = (def: PetDef, seed: number, x: number, z: number): Shown => ({
      pet: { x, y: 0, z, heading: 0.5, scale: 1, legs: 0, wag: 0, look: 0, pose: def.kind === 'cat' ? 1 : 0, pet: lookOfPet(def, seed), phase: seed },
    });
    const one = EXTRAS.people.find((p) => p.id === kind);
    if (one) return Array.from({ length: 5 }, (_, i) => person(one, i * 13 + 1, (i - 2) * GAP, 0));
    const onePet = EXTRAS.pets.find((p) => p.id === pet);
    if (onePet) {
      const many = onePet.coats.length * onePet.patches.length > 3 ? 5 : 3;
      return Array.from({ length: many }, (_, i) => animal(onePet, i * 7 + 1, (i - (many - 1) / 2) * GAP * 0.9, 0));
    }
    return [
      ...AGES.flatMap((age, row) => {
        const kinds = EXTRAS.people.filter((p) => p.age === age);
        return kinds.map((def, i) => person(def, i + row * 5, (i - (kinds.length - 1) / 2) * GAP, -row * 1.6));
      }),
      ...EXTRAS.pets.map((def, i) => animal(def, i, (i - (EXTRAS.pets.length - 1) / 2) * GAP * 0.8, 1.4)),
    ];
  }, [kind, pet]);
  const people = useMemo(() => new People(64, true, DETAIL[build]), [build]);
  const pets = useMemo(() => new Pets(32), []);
  useEffect(() => () => (people.dispose(), pets.dispose()), [people, pets]);
  useFrame(({ clock, camera, size }) => {
    const t = clock.elapsedTime;
    people.view(camera, size.height);
    people.begin();
    pets.begin();
    for (const s of shown) {
      if ('person' in s) {
        const p = s.person;
        const activity = p.kind.activity;
        const moving = walk && activity !== 'watch';
        const swing = moving ? Math.sin(t * PACE[activity] * 4.4 + p.phase) : 0;
        const idle = Math.sin(t * 1.1 + p.phase) * 0.08;
        p.legs = activity === 'skate' ? 0 : swing * (activity === 'jog' ? 0.85 : 0.6);
        // A skater stands on the board; the board hangs below the feet.
        p.y = (activity === 'skate' ? 0.13 * p.look.size : 0) + Math.abs(swing) * 0.04;
        [p.armL, p.armR] = armsFor(activity, moving ? -swing * 0.55 : idle, moving ? swing * 0.55 : -idle, swing);
        people.add(p);
      } else {
        const d = s.pet;
        d.legs = walk && d.pet.def.kind === 'dog' ? Math.sin(t * 10 + d.phase) * 0.6 : 0;
        d.wag = Math.sin(t * (d.pet.def.kind === 'cat' ? 1.4 : 8) + d.phase) * 0.5;
        d.look = Math.sin(t * 0.5 + d.phase) * 0.6;
        pets.add(d);
      }
    }
    people.end();
    pets.end();
  });
  return (
    <>
      <primitive object={people.object} dispose={null} />
      <primitive object={pets.mesh} dispose={null} />
    </>
  );
}

export function ExtrasView({ kind, pet, walk, build, environment }: { kind: string | null; pet: string | null; walk: boolean; build: Build; environment: EnvironmentDef }) {
  const all = !kind && !pet;
  return (
    <Canvas key={all ? 'all' : 'one'} shadows dpr={[1, 2]} camera={{ fov: 30, position: all ? [0, 7, 15] : [0, 1.6, 6.5], near: 0.05, far: 200 }}>
      <Room environment={environment} />
      <Lineup kind={kind} pet={pet} walk={walk} build={build} />
      <OrbitControls target={all ? [0, 0.6, -1.6] : [0, 0.7, 0]} enablePan minDistance={0.6} maxDistance={40} makeDefault />
    </Canvas>
  );
}

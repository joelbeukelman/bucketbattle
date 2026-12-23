import { createContext, useContext, type ReactNode } from 'react';
import type { BackingDef, BattleConfig, CharacterDef, CurriculumDef, EncounterDef, EnvironmentDef, LessonDef, MusicianDef, WorldDef } from '@bb/schema';
import { layoutWorld, resolvePoint, type WorldLayout } from '@bb/world';

/** What a musician battles you with here. */
export interface Setlist extends BattleConfig {
  tier: CurriculumDef['tiers'][number];
  /** Their lessons at this level's tier, in order. */
  lessons: LessonDef[];
  /** The band for each lesson, where there is one. */
  backings: (BackingDef | undefined)[];
}

export interface PlacedEncounter extends EncounterDef {
  at: [number, number];
  character: CharacterDef;
  battle: Setlist;
}

/** Everything the scene and HUD read: one map, in one environment, with its cast resolved. */
export interface PlayWorld {
  world: WorldDef;
  environment: EnvironmentDef;
  layout: WorldLayout;
  spawn: [number, number];
  encounters: PlacedEncounter[];
  /** The character you play (`role: 'player'`). */
  player: CharacterDef;
}

export interface PlaySources {
  world: WorldDef;
  environments: EnvironmentDef[];
  musicians: MusicianDef[];
  characters: CharacterDef[];
  curriculum: CurriculumDef;
  /** Every lesson of the curriculum, patterns filled in (`lessonsOf`). */
  lessons: LessonDef[];
  backings: BackingDef[];
  /** Play the map in this environment instead of its own (`WorldDef.environment`). */
  environmentId?: string;
}

/** Links data files into a PlayWorld. Broken links fail loudly, before anything renders. */
export function createPlayWorld({ world, environments, musicians, characters, curriculum, lessons, backings, environmentId = world.environment }: PlaySources): PlayWorld {
  const environment = environments.find((e) => e.id === environmentId);
  if (!environment) throw new Error(`no environment "${environmentId}"`);
  const player = characters.find((c) => c.role === 'player');
  if (!player) throw new Error('no character has the role "player"');
  const tier = curriculum.tiers[world.tier];
  if (!tier) throw new Error(`the curriculum has no tier ${world.tier}`);
  const layout = layoutWorld(world);
  return {
    world,
    environment,
    player,
    layout,
    spawn: resolvePoint(layout, world.spawn.position),
    encounters: world.encounters.map((e) => {
      const musician = musicians.find((m) => m.id === e.musicianId);
      const character = characters.find((c) => c.id === musician?.characterId);
      if (!musician || !character) throw new Error(`no character for musician "${e.musicianId}"`);
      const mine = lessons.filter((l) => l.characterId === character.id && l.tier === world.tier);
      if (!mine.length) throw new Error(`${character.id} teaches nothing in tier ${world.tier}`);
      const battle = { ...musician.battle, tier, lessons: mine, backings: mine.map((l) => backings.find((b) => b.id === l.id)) };
      return { ...e, at: resolvePoint(layout, e.position), character, battle };
    }),
  };
}

const Ctx = createContext<PlayWorld | null>(null);

export function PlayProvider({ value, children }: { value: PlayWorld; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlay(): PlayWorld {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePlay needs a PlayProvider');
  return v;
}

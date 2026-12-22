import { createContext, useContext, type ReactNode } from 'react';
import type { BattleConfig, CharacterDef, EncounterDef, EnvironmentDef, MusicianDef, WorldDef } from '@bb/schema';
import { layoutWorld, resolvePoint, type WorldLayout } from '@bb/world';

export interface PlacedEncounter extends EncounterDef {
  at: [number, number];
  character: CharacterDef;
  battle: BattleConfig;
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
  /** Play the map in this environment instead of its own (`WorldDef.environment`). */
  environmentId?: string;
}

/** Links data files into a PlayWorld. Broken links fail loudly, before anything renders. */
export function createPlayWorld({ world, environments, musicians, characters, environmentId = world.environment }: PlaySources): PlayWorld {
  const environment = environments.find((e) => e.id === environmentId);
  if (!environment) throw new Error(`no environment "${environmentId}"`);
  const player = characters.find((c) => c.role === 'player');
  if (!player) throw new Error('no character has the role "player"');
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
      return { ...e, at: resolvePoint(layout, e.position), character, battle: musician.battle };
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

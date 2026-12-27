import { createContext, useContext, type ReactNode } from 'react';
import { winsNeeded } from '@bb/battle';
import type { BackingDef, BattleConfig, CharacterDef, CurriculumDef, EncounterDef, EnvironmentDef, LessonDef, MusicianDef, PlaceDef, StopDef, WorldDef } from '@bb/schema';
import { layoutWorld, resolvePoint, type WorldLayout } from '@bb/world';
import { stops as stopFile } from './places/stop';

/** What a musician battles you with here. */
export interface Setlist extends BattleConfig {
  tier: CurriculumDef['tiers'][number];
  /** Their lessons at this level's tier, in order. */
  lessons: LessonDef[];
  /** The band for each lesson, where there is one. */
  backings: (BackingDef | undefined)[];
}

/** One battle: a musician's lessons of one tier, under the name it has in saved progress. */
export interface Song {
  id: string;
  tier: number;
  battle: Setlist;
}

export interface PlacedEncounter extends EncounterDef {
  at: [number, number];
  character: CharacterDef;
  battle: Setlist;
  /** Every battle of theirs so far, one per tier. The last is the one above. */
  songs: Song[];
  /** Their seasons are over: beaten, they play their old battles again, and a win here counts for nobody (ADR-0020). */
  retired: boolean;
}

/** Somewhere to go in, with its door in metres. */
export interface PlacedPlace extends PlaceDef {
  at: [number, number];
  keeper: CharacterDef;
  /** What you do in it, unless it sells things (ADR-0015). */
  stop?: StopDef;
}

/** Everything the scene and HUD read: one map, in one environment, with its cast resolved. */
export interface PlayWorld {
  world: WorldDef;
  /** The one of `world.tiers` being played. */
  tier: number;
  environment: EnvironmentDef;
  layout: WorldLayout;
  spawn: [number, number];
  encounters: PlacedEncounter[];
  places: PlacedPlace[];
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
  /** What you do at the side stops; `stops.json` if left out. */
  stops?: StopDef[];
  /** Who you play as; the cast's own player if left out. */
  player?: CharacterDef;
  /** One of `world.tiers`; the first if left out. */
  tier?: number;
  /** Play the map in this environment instead of its own (`WorldDef.environment`). */
  environmentId?: string;
}

/** Names one battle in saved progress. The first tier keeps the plain id, as it was before levels had several. */
export const battleId = (world: WorldDef, id: string, tier: number) => (tier === world.tiers[0] ? id : `${id}@${tier}`);

/** Will they battle you if you ask? A boss who won't take you on yet still plays your old battles. */
export const takesYouOn = (all: PlacedEncounter[], e: PlacedEncounter, won: ReadonlySet<string>) => !winsNeeded(all, e, won) || e.songs.length > 1;

/** The tiers (seasons, ADR-0020) a musician battles in. */
export const tiersOf = (world: WorldDef, e: Pick<EncounterDef, 'tiers'>) => world.tiers.filter((t) => !e.tiers || e.tiers.includes(t));

/** The tier a player has reached: the first with somebody in it left to beat, or the last. */
export const tierReached = (world: WorldDef, won: readonly string[]) =>
  world.tiers.find((t) => !world.encounters.filter((e) => tiersOf(world, e).includes(t)).every((e) => won.includes(battleId(world, e.id, t)))) ?? world.tiers.at(-1)!;

/** Moving up a tier keeps the city: a new layout would rebuild all of it. */
const layouts = new WeakMap<WorldDef, WorldLayout>();
function layoutOf(world: WorldDef): WorldLayout {
  const layout = layouts.get(world) ?? layoutWorld(world);
  layouts.set(world, layout);
  return layout;
}

/** Links data files into a PlayWorld. Broken links fail loudly, before anything renders. */
export function createPlayWorld({ world, environments, musicians, characters, curriculum, lessons, backings, stops = stopFile, player = characters.find((c) => c.role === 'player'), tier = world.tiers[0]!, environmentId = world.environment }: PlaySources): PlayWorld {
  const environment = environments.find((e) => e.id === environmentId);
  if (!environment) throw new Error(`no environment "${environmentId}"`);
  if (!player) throw new Error('no character has the role "player"');
  const layout = layoutOf(world);
  return {
    world,
    tier,
    environment,
    player,
    layout,
    spawn: resolvePoint(layout, world.spawn.position),
    // Someone whose first season hasn't come yet isn't in town. Someone whose seasons are over stays, beaten, and plays them again.
    encounters: world.encounters.flatMap((e): PlacedEncounter[] => {
      const musician = musicians.find((m) => m.id === e.musicianId);
      const character = characters.find((c) => c.id === musician?.characterId);
      if (!musician || !character) throw new Error(`no character for musician "${e.musicianId}"`);
      const reached = world.tiers.slice(0, Math.max(0, world.tiers.indexOf(tier)) + 1);
      const songs = tiersOf(world, e)
        .filter((t) => reached.includes(t))
        .map((t): Song => {
          const length = curriculum.tiers[t];
          if (!length) throw new Error(`the curriculum has no tier ${t}`);
          const mine = lessons.filter((l) => l.characterId === character.id && l.tier === t && !l.encore);
          if (!mine.length) throw new Error(`${character.id} teaches nothing in tier ${t}`);
          return { id: battleId(world, e.id, t), tier: t, battle: { ...musician.battle, tier: length, lessons: mine, backings: mine.map((l) => backings.find((b) => b.id === l.song)) } };
        });
      if (!songs.length) return [];
      const { id, battle } = songs.at(-1)!;
      return [{ ...e, id, at: resolvePoint(layout, e.position), character, battle, songs, retired: songs.at(-1)!.tier !== tier }];
    }),
    places: world.places.map((p) => {
      const keeper = characters.find((c) => c.id === p.keeperId && c.role === 'shopkeeper');
      if (!keeper) throw new Error(`no shopkeeper "${p.keeperId}" for "${p.id}"`);
      return { ...p, at: resolvePoint(layout, p.position), keeper, stop: stops.find((s) => s.id === p.kind) };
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

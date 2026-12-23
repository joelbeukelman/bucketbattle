import { useMemo } from 'react';
import { createPlayWorld, type PlayWorld } from '@bb/play';
import { characters, environments, lessons, worlds } from './docs';
import { backings, curriculum, musicians } from './data';

/** A map as currently edited, with the drafts of its environment, cast and lessons. Null plus a reason if the data doesn't link up. */
export function usePlayWorld(worldId: string, environmentId?: string, tier?: number): { play: PlayWorld | null; error: string } {
  const { def: world } = worlds.useDoc(worldId);
  const envs = environments.useAll();
  const cast = characters.useAll();
  const taught = lessons.useAll();
  return useMemo(() => {
    try {
      return { play: createPlayWorld({ world, environments: envs, characters: cast, musicians, curriculum, lessons: taught, backings, environmentId, tier }), error: '' };
    } catch (e) {
      return { play: null, error: (e as Error).message };
    }
  }, [world, envs, cast, taught, environmentId, tier]);
}

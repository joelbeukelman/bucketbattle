import { useMemo } from 'react';
import { createPlayWorld, type PlayWorld } from '@bb/play';
import { characters, environments, worlds } from './docs';
import { musicians } from './data';

/** A map as currently edited, with the drafts of its environment and cast. Null plus a reason if the data doesn't link up. */
export function usePlayWorld(worldId: string, environmentId?: string): { play: PlayWorld | null; error: string } {
  const { def: world } = worlds.useDoc(worldId);
  const envs = environments.useAll();
  const cast = characters.useAll();
  return useMemo(() => {
    try {
      return { play: createPlayWorld({ world, environments: envs, characters: cast, musicians, environmentId }), error: '' };
    } catch (e) {
      return { play: null, error: (e as Error).message };
    }
  }, [world, envs, cast, environmentId]);
}

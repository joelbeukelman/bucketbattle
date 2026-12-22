import { useEffect, useMemo } from 'react';
import { buildCharacter, type BuiltCharacter, type Pose } from '@bb/characters';
import type { CharacterDef } from '@bb/schema';
import { usePlay } from '../play-world';
import { applyHeroLight } from './city-material';

/** The street version of a character with its hero light on (F2); released on unmount. */
export function useStreetCharacter(def: CharacterDef, pose: Pose): BuiltCharacter {
  const { rimColor } = usePlay().environment.finish;
  const { built, release } = useMemo(() => {
    const built = buildCharacter(def, 'map', pose);
    return { built, release: applyHeroLight(built.root, rimColor) };
  }, [def, pose, rimColor]);
  useEffect(() => () => {
    release();
    built.dispose();
  }, [built, release]);
  return built;
}

import { useEffect, useMemo } from 'react';
import { buildCharacter, type BuiltCharacter, type Pose } from '@bb/characters';
import type { CharacterDef, Rendition } from '@bb/schema';
import { mood } from '../quality';
import { applyHeroLight } from './city-material';

/** Build a character once for the game: hero light on, geometry released on unmount. */
export function useCharacter(def: CharacterDef, rendition: Rendition, pose: Pose): BuiltCharacter {
  const built = useMemo(() => {
    const b = buildCharacter(def, rendition, pose);
    applyHeroLight(b.root, mood.rim);
    return b;
  }, [def, rendition, pose]);
  useEffect(() => () => built.dispose(), [built]);
  return built;
}

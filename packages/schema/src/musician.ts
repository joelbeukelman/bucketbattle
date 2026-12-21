import { z } from 'zod';
import { AssetId } from './world';

/**
 * Who stands at an encounter: links `EncounterDef.musicianId` to a character model.
 * Battle fields (tier, bpmRange, patternSet, dialogue; ARCHITECTURE §5) join in the battle phase.
 */
export const MusicianDef = z.object({
  id: AssetId,
  /** `CharacterDef.id`, i.e. the file name in assets/data/characters. */
  characterId: z.string(),
});
export type MusicianDef = z.infer<typeof MusicianDef>;

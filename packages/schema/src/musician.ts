import { z } from 'zod';
import { AssetId } from './world';

/**
 * How strict a musician is. What they play is their course in `rudiments/curriculum.json`: the lessons of the
 * tier the level has reached (`WorldDef.tiers`).
 */
export const BattleConfig = z
  .object({
    /** Share of a round's points that wins it. */
    pass: z.number().min(0.1).max(1).default(0.6),
  })
  .strict();
export type BattleConfig = z.infer<typeof BattleConfig>;

/** Who stands at an encounter and how they battle: links `EncounterDef.musicianId` to a character model. */
export const MusicianDef = z.object({
  id: AssetId,
  /** `CharacterDef.id`, i.e. the file name in assets/data/characters. */
  characterId: z.string(),
  battle: BattleConfig,
});
export type MusicianDef = z.infer<typeof MusicianDef>;

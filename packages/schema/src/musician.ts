import { z } from 'zod';
import { AssetId } from './world';

/** Bars of 16 sixteenth-note steps joined with `|`: `o` low drum, `x` high drum, `.` rest. */
export const Pattern = z
  .string()
  .regex(/^[.ox]{16}(\|[.ox]{16})*$/, 'expected bars of 16 steps, using . o x, joined with |')
  .refine((p) => /[ox]/.test(p), 'a pattern needs at least one note');

/** Call-and-response battle, tuned in data (ARCHITECTURE §6, ADR-0006). Each round is a pattern they play and you play back. */
export const BattleConfig = z.object({
  bpm: z.number().min(50).max(180),
  rounds: z
    .array(Pattern)
    .min(1)
    .refine((r) => r.length % 2 === 1, 'use an odd number of rounds, so a battle is never tied'),
  /** How far off the beat a tap may be and still count. */
  windowMs: z.number().min(40).max(250).default(140),
  /** Share of a round's points that wins it. */
  pass: z.number().min(0.1).max(1).default(0.6),
});
export type BattleConfig = z.infer<typeof BattleConfig>;

/** Who stands at an encounter and how they battle: links `EncounterDef.musicianId` to a character model. */
export const MusicianDef = z.object({
  id: AssetId,
  /** `CharacterDef.id`, i.e. the file name in assets/data/characters. */
  characterId: z.string(),
  battle: BattleConfig,
});
export type MusicianDef = z.infer<typeof MusicianDef>;

import type { EncounterDef } from '@bb/schema';

/** `retired`: their seasons are over (ADR-0020), so beating them again opens nobody. */
export type Season = EncounterDef & { retired?: boolean };

/** How many more battles on this map must be won before this one opens. 0 = open, and a boss you have beaten stays open. */
export function winsNeeded(encounters: Season[], encounter: EncounterDef, won: ReadonlySet<string>): number {
  if (!encounter.boss || won.has(encounter.id)) return 0;
  return Math.max(0, encounter.boss.wins - encounters.filter((e) => !e.retired && won.has(e.id)).length);
}

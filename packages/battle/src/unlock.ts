import type { EncounterDef } from '@bb/schema';

/** How many more battles on this map must be won before this one opens. 0 = open. */
export function winsNeeded(encounters: EncounterDef[], encounter: EncounterDef, won: ReadonlySet<string>): number {
  if (!encounter.boss) return 0;
  return Math.max(0, encounter.boss.wins - encounters.filter((e) => won.has(e.id)).length);
}

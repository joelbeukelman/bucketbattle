import { ExtraBody } from '@bb/schema';
import file from '../../../../assets/data/extras.json';

/** The bodies street people are drawn with, close up (ADR-0018, `bodies` in `assets/data/extras.json`). */
export const BODIES: readonly ExtraBody[] = ExtraBody.array().parse(file.bodies ?? []);

/** A body for this age and hairstyle (0 short, 1 long, 2 round, 3 cap), or -1 if there is none. */
export function bodyFor(age: ExtraBody['age'], hair: number): number {
  const exact = BODIES.findIndex((b) => b.age === age && b.hair === hair);
  if (exact >= 0) return exact;
  return BODIES.findIndex((b) => b.age === age);
}

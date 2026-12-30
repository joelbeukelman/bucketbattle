import { ExtraBody, type ExtraDef } from '@bb/schema';

type ExtraActivity = ExtraDef['activity'];
import file from '../../../../assets/data/extras.json';

/** The bodies street people are drawn with, close up (ADR-0018, `bodies` in `assets/data/extras.json`). */
export const BODIES: readonly ExtraBody[] = ExtraBody.array().parse(file.bodies ?? []);

/**
 * A body for this age and hairstyle (0 short, 1 long, 2 round, 3 cap), or -1 if there is none. Bodies made for what they are doing come
 * first (a jogger's running kit); among the rest, `seed` picks, so the same person always has the same outfit.
 */
export function bodyFor(age: ExtraBody['age'], hair: number, activity?: ExtraActivity, seed = 0): number {
  const fits = (b: ExtraBody) => (b.activities ? !!activity && b.activities.includes(activity) : true);
  const pick = (all: number[]) => (all.length ? all[Math.abs(Math.floor(seed)) % all.length]! : -1);
  const of = (test: (b: ExtraBody) => boolean) => BODIES.flatMap((b, i) => (test(b) ? [i] : []));
  const made = of((b) => b.age === age && b.hair === hair && !!activity && !!b.activities?.includes(activity));
  if (made.length) return pick(made);
  const exact = of((b) => b.age === age && b.hair === hair && !b.activities);
  if (exact.length) return pick(exact);
  return pick(of((b) => b.age === age && fits(b)));
}

/** Which worn things a body already has, so a person on it doesn't wear a second pair of glasses (WEARS bits, people-parts.ts). */
export function wornBy(body: number): { glasses: boolean; backpack: boolean; headband: boolean } {
  const c = BODIES[body]?.character;
  const has = (kind: string) => !!c?.accessories.some((a) => a.kind === kind);
  return { glasses: has('glasses') || has('sunglasses'), backpack: has('backpack'), headband: c?.hat.kind === 'headband' };
}

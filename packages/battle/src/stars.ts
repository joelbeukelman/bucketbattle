/** How much of the beat a win must match for its first, second and third star (ADR-0009). First guesses: check them on a phone. */
export const STARS = [0, 0.8, 0.92] as const;
export type Stars = 0 | 1 | 2 | 3;

/** What a won battle is worth. A loss is worth nothing, however close. */
export const starsFor = (score: number) => STARS.filter((at) => score >= at).length as Stars;
/** The score that brings one more star; null when there are none left. */
export const nextStar = (score: number): number | null => STARS.find((at) => score < at) ?? null;

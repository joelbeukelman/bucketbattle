import { z } from 'zod';

/** One grid step: `R`/`L` a stroke, `B` both hands at once, `-` a rest. Before the hand: `>` accent, then `f` flam, `d` drag or `z` buzz. */
const STEP = /^(?:-|>?B|>?[fdz]?[RL])$/;

/** Grid steps in a beat: 4 = sixteenths, 3 = triplets, 6 = sextuplets, 8 = thirty-seconds. */
const StepsPerBeat = z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(6), z.literal(8)]);
/** Steps separated by spaces. */
const Sticking = z.string().refine((p) => p.split(' ').every((s) => STEP.test(s)), 'expected steps like R, >L, B, fR, dL, zR or -');
const wholeBeats = (r: { pattern: string; stepsPerBeat: number }) => r.pattern.split(' ').length % r.stepsPerBeat === 0;
const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/**
 * A drum rudiment, written once through (docs/RUDIMENTS.md). One that swaps hands is written out leading with each
 * hand, so repeating the pattern is always correct.
 */
export const RudimentDef = z
  .object({
    /** Its number on the Percussive Arts Society's list of 40. */
    n: z.number().int().min(1).max(40),
    id: Slug,
    name: z.string(),
    family: z.enum(['roll', 'diddle', 'flam', 'drag']),
    stepsPerBeat: StepsPerBeat,
    pattern: Sticking,
    /** What it is, in words a new drummer understands. */
    feel: z.string(),
    note: z.string().optional(),
  })
  .refine(wholeBeats, 'the pattern must fill whole beats');
export type RudimentDef = z.infer<typeof RudimentDef>;

/** A pattern that isn't on the list of 40: subdivisions, syncopation, cross-rhythms. */
export const GrooveDef = z
  .object({ id: Slug, name: z.string(), stepsPerBeat: StepsPerBeat, pattern: Sticking, feel: z.string() })
  .refine(wholeBeats, 'the pattern must fill whole beats');
export type GrooveDef = z.infer<typeof GrooveDef>;

/** Who teaches what, when. `teaches` holds ids of rudiments and grooves. */
export const CurriculumDef = z.object({
  /** Tier 0 is the bucket corner. Bars of backing track, and how many of them are your turn at a time. */
  tiers: z.array(z.object({ bars: z.number().int().positive(), turn: z.number().int().positive() })).min(1),
  lessons: z.array(
    z.object({
      /** `CharacterDef.id`. */
      characterId: z.string(),
      tier: z.number().int().min(0),
      bpm: z.number().min(50).max(180),
      teaches: z.array(Slug).min(1),
    }),
  ),
});
export type CurriculumDef = z.infer<typeof CurriculumDef>;

export interface Stroke {
  hand: 'L' | 'R';
  /** Beats from the start of the pattern. */
  beat: number;
  accent: boolean;
  /** Quiet strokes squeezed in just before it by the other hand (flam 1, drag 2), or a pressed buzz. */
  ornament?: 'flam' | 'drag' | 'buzz';
}

const ORNAMENT = { f: 'flam', d: 'drag', z: 'buzz' } as const;

export function rudimentStrokes({ pattern, stepsPerBeat }: Pick<RudimentDef, 'pattern' | 'stepsPerBeat'>): Stroke[] {
  return pattern.split(' ').flatMap((s, i): Stroke[] => {
    if (s === '-') return [];
    const at = { beat: i / stepsPerBeat, accent: s[0] === '>' };
    if (s.at(-1) === 'B') return [{ hand: 'L', ...at }, { hand: 'R', ...at }];
    const mark = /[fdz]/.exec(s)?.[0] as keyof typeof ORNAMENT | undefined;
    return [{ hand: s.at(-1) as 'L' | 'R', ...at, ...(mark && { ornament: ORNAMENT[mark] }) }];
  });
}

export const rudimentBeats = (r: Pick<RudimentDef, 'pattern' | 'stepsPerBeat'>) => r.pattern.split(' ').length / r.stepsPerBeat;

import { z } from 'zod';

/** One grid step: `R`/`L` a stroke, `-` a rest. Before the hand: `>` accent, then `f` flam, `d` drag or `z` buzz. */
const STEP = /^(?:-|>?[fdz]?[RL])$/;

/**
 * A drum rudiment, written once through (docs/RUDIMENTS.md). One that swaps hands is written out leading with each
 * hand, so repeating the pattern is always correct.
 */
export const RudimentDef = z
  .object({
    /** Its number on the Percussive Arts Society's list of 40. */
    n: z.number().int().min(1).max(40),
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    name: z.string(),
    family: z.enum(['roll', 'diddle', 'flam', 'drag']),
    /** Grid steps in a beat: 4 = sixteenths, 3 = triplets, 6 = sextuplets, 8 = thirty-seconds. */
    stepsPerBeat: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(6), z.literal(8)]),
    /** Steps separated by spaces. */
    pattern: z.string().refine((p) => p.split(' ').every((s) => STEP.test(s)), 'expected steps like R, >L, fR, dL, zR or -'),
    /** What it is, in words a new drummer understands. */
    feel: z.string(),
    note: z.string().optional(),
  })
  .refine((r) => r.pattern.split(' ').length % r.stepsPerBeat === 0, 'the pattern must fill whole beats');
export type RudimentDef = z.infer<typeof RudimentDef>;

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
    const mark = /[fdz]/.exec(s)?.[0] as keyof typeof ORNAMENT | undefined;
    return [{ hand: s.at(-1) as 'L' | 'R', beat: i / stepsPerBeat, accent: s[0] === '>', ...(mark && { ornament: ORNAMENT[mark] }) }];
  });
}

export const rudimentBeats = (r: Pick<RudimentDef, 'pattern' | 'stepsPerBeat'>) => r.pattern.split(' ').length / r.stepsPerBeat;

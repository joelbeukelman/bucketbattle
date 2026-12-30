import { z } from 'zod';

/** One grid step: `R`/`L` a stroke, `B` both hands at once, `-` a rest. Before the hand: `>` accent, then `f` flam, `d` drag or `z` buzz. */
const STEP = /^(?:-|>?B|>?[fdz]?[RL])$/;

/** Grid steps in a beat: 4 = sixteenths, 3 = triplets, 6 = sextuplets, 8 = thirty-seconds. */
const StepsPerBeat = z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(6), z.literal(8)]);
/** Steps separated by spaces. */
const Sticking = z.string().refine((p) => p.split(' ').every((s) => STEP.test(s)), 'expected steps like R, >L, B, fR, dL, zR or -');
const wholeBeats = (r: { pattern: string; stepsPerBeat: number }) => r.pattern.split(' ').length % r.stepsPerBeat === 0;
const Bpm = z.number().min(50).max(180);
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

/** Who teaches what, when. */
export const CurriculumDef = z.object({
  /** Tier 0 is the bucket corner; 1 to 3 are the school yard's three seasons (ADR-0020). Bars in a lesson after the count-in, and how many of them are one turn. */
  tiers: z
    .array(
      z.object({
        bars: z.number().int().positive(),
        turn: z.number().int().positive(),
        /** Seconds a tap may be off and still count. Wide at first, sharper with every tier. */
        margin: z.number().min(0.05).max(0.2),
        /** Where notes come fast, the margin is at most this share of the gap between two on one drum. */
        share: z.number().min(0.3).max(0.6),
        /** Every round answers the pattern with the gentle changes only, and bars borrowed from easier songs: no turn starts from its middle. The corner (user, 2026-12-28). */
        gentle: z.boolean().optional(),
      }),
    )
    .min(1),
  /** One per teacher, in the order they are listed. */
  courses: z.array(
    z.object({
      /** `CharacterDef.id`. */
      characterId: z.string(),
      focus: z.string(),
      about: z.string(),
      /**
       * `pattern` is the id of a rudiment or groove. `song` is the band it plays over, by the id of the pattern that song was
       * written for (`backing.json`); its own if left out. A new groove can borrow a song that fits it (ADR-0020).
       * An `encore` is ready to play and kept in the studio, but no battle uses it yet.
       */
      lessons: z.array(z.object({ pattern: Slug, tier: z.number().int().min(0), bpm: Bpm, song: Slug.optional(), encore: z.boolean().optional() }).strict()).min(1),
    }),
  ),
});
export type CurriculumDef = z.infer<typeof CurriculumDef>;

/** One lesson with its pattern filled in: what the studio edits and the player plays. Taps only: no drags or buzzes. */
export const LessonDef = z
  .object({
    /** The id of its rudiment or groove. */
    id: Slug,
    /** The band it plays over: the id of the pattern its song in `backing.json` was written for. */
    song: Slug,
    /** Kept for later: no battle plays it yet (ADR-0020). */
    encore: z.boolean().default(false),
    characterId: z.string(),
    tier: z.number().int().min(0),
    bpm: Bpm,
    name: z.string().min(1).max(40),
    stepsPerBeat: StepsPerBeat,
    pattern: Sticking.refine((p) => !/[dz]/.test(p), 'fingers can’t play drags or buzzes').refine((p) => /[RLB]/.test(p), 'a lesson needs at least one note'),
    feel: z.string().max(200),
  })
  .refine(wholeBeats, 'the pattern must fill whole beats');
export type LessonDef = z.infer<typeof LessonDef>;

/** Every lesson, course by course. */
export const lessonsOf = ({ courses }: CurriculumDef, patterns: readonly (RudimentDef | GrooveDef)[]): LessonDef[] =>
  courses.flatMap(({ characterId, lessons }) =>
    lessons.map(({ pattern: id, tier, bpm, song = id, encore = false }) => {
      const p = patterns.find((x) => x.id === id);
      if (!p) throw new Error(`${characterId} teaches "${id}", which is not a rudiment or a groove`);
      return LessonDef.parse({ id, song, encore, characterId, tier, bpm, name: p.name, stepsPerBeat: p.stepsPerBeat, pattern: p.pattern, feel: p.feel });
    }),
  );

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

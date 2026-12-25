import { z } from 'zod';
import { PlaceKind } from './world';

/** Things in a shop that make a sound, synthesised in `packages/audio`. */
export const StopSound = z.enum(['knock', 'fridge', 'register', 'can', 'bell', 'slicer', 'bag']);
export type StopSound = z.infer<typeof StopSound>;

/**
 * A side stop where you build a beat out of what is lying around (ADR-0015): one bar with somebody's knock in it and gaps for you to fill.
 * There is no wrong answer. Everything said is here, so the story can change without touching code.
 */
export const StopDef = z
  .object({
    /** The kind of place it happens in. */
    id: PlaceKind,
    bpm: z.number().min(60).max(160),
    /** Eighth notes in the bar. */
    steps: z.number().int().min(4).max(16),
    /** Steps the shopkeeper knocks on. */
    knock: z.array(z.number().int().min(0)).min(1),
    /** Steps that are yours. */
    gaps: z.array(z.number().int().min(0)).min(2).max(4),
    /** Paid once, the first time you leave a beat behind. */
    tips: z.number().int().positive(),
    things: z.array(z.object({ id: z.string().regex(/^[a-z-]+$/), name: z.string().max(18), sound: StopSound, /** How it sounds, in letters. */ word: z.string().max(6) }).strict()).min(3),
    says: z.object({ hello: z.string().max(110), going: z.string().max(110), full: z.string().max(110), after: z.string().max(110) }).strict(),
  })
  .strict()
  .refine((s) => [...s.knock, ...s.gaps].every((n) => n < s.steps) && new Set([...s.knock, ...s.gaps]).size === s.knock.length + s.gaps.length, 'every step belongs to one of you, inside the bar');
export type StopDef = z.infer<typeof StopDef>;

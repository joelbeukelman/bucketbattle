import { z } from 'zod';

/** One grid step, as in a lesson: `R`/`L` a stroke, `B` both hands, `-` a rest, `>` an accent, `f` a flam. */
const STEP = /^(?:-|>?B|>?f?[RL])$/;
const Sticking = z.string().refine((p) => p.split(' ').every((s) => STEP.test(s)), 'expected steps like R, >L, B, fR or -');
const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** A drum part a bar or more long, written like a lesson. Low (`L`) is the low drum, high (`R`) the high one. */
export const SetGroove = z
  .object({ stepsPerBeat: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(6)]), pattern: Sticking })
  .strict()
  .refine((g) => g.pattern.split(' ').length % (g.stepsPerBeat * 4) === 0, 'a part must fill whole bars');
export type SetGroove = z.infer<typeof SetGroove>;

/**
 * A street performer's own song to play along with (ADR-0023): 16 to 32 bars of their drumming over their band, in sections, so it goes
 * somewhere instead of going round. Bands are the lessons' own (`backing.json`); a section without one is drums alone.
 */
export const SetDef = z
  .object({
    characterId: z.string(),
    title: z.string(),
    bpm: z.number().min(50).max(180),
    grooves: z.record(Slug, SetGroove),
    sections: z
      .array(
        z
          .object({
            /** Bars long, an even number: every band goes round in two. */
            bars: z.number().int().min(2).max(16).refine((n) => n % 2 === 0, 'bands go round in two bars'),
            /** Which groove plays, round and round; none is a rest. */
            drums: Slug.nullable(),
            /** The id of the band (a lesson's song) under it; none is drums alone. */
            band: z.string().nullable(),
            /** A one-bar groove that takes the place of the section's last bar. */
            fill: Slug.optional(),
          })
          .strict(),
      )
      .min(2),
  })
  .strict()
  .refine((s) => [16, 24, 32].includes(s.sections.reduce((n, x) => n + x.bars, 0)), 'a song is 16, 24 or 32 bars')
  .refine((s) => s.sections.every((x) => (!x.drums || s.grooves[x.drums]) && (!x.fill || s.grooves[x.fill])), 'every section names grooves the song has')
  .refine((s) => s.sections.every((x) => !x.fill || s.grooves[x.fill]!.pattern.split(' ').length === s.grooves[x.fill]!.stepsPerBeat * 4), 'a fill is one bar');
export type SetDef = z.infer<typeof SetDef>;

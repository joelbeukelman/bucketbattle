import { z } from 'zod';

/** The FM band, which is also the width of the radio's dial. */
export const FM = [87.5, 108] as const;

/** One channel of the radio you carry around the map. */
export const StationDef = z
  .object({
    id: z.string().regex(/^[a-z-]+$/),
    name: z.string().max(18),
    /** What it sounds like, in a few words. */
    style: z.string().max(28),
    frequency: z.number().min(FM[0]).max(FM[1]),
    color: z.string().regex(/^#[0-9a-f]{6}$/),
    /** Played in turn, forever. `file` is `assets/radio/<file>.mp3`; `suno` is the song's id on suno.com. */
    tracks: z.array(z.object({ file: z.string(), suno: z.string().uuid() }).strict()).min(1),
  })
  .strict();
export type StationDef = z.infer<typeof StationDef>;

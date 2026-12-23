import { z } from 'zod';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTE = /^([A-G]#?)([0-7])$/;
/** `A4` is 69. */
export function midiOf(note: string): number {
  const [, name, octave] = NOTE.exec(note) ?? [];
  const at = NAMES.indexOf(name!);
  if (at < 0) throw new Error(`"${note}" is not a note`);
  return at + (Number(octave) + 1) * 12;
}

/** Every backing loop is two bars long, so it fits every turn length. */
export const BACKING_BEATS = 8;

/** Steps separated by spaces: a note (`A1`), notes together (`G3+C4+E4`), `=` hold the last one, `-` silence. */
const Part = z.string().refine((p) => p.split(' ').every((s, i, all) => s === '-' || (s === '=' ? i > 0 && all[i - 1] !== '-' : s.split('+').every((n) => NOTE.test(n) && NAMES.includes(NOTE.exec(n)![1]!)))), 'expected steps like A1, G3+C4, = or -');

/**
 * Who can play a backing. `bass` is a double bass and `pick` an overdriven electric one; `keys` is a piano; `guitar` is a distorted
 * power chord, written as its lowest note, and `chug` the same chord muted with the palm.
 */
export const BackingVoice = z.enum(['bass', 'keys', 'pick', 'guitar', 'chug']);
export type BackingVoice = z.infer<typeof BackingVoice>;

/** A small band to play a lesson over. Written in beats, so it follows the lesson's speed. Never drums: those are the player's. */
export const BackingDef = z
  .object({
    /** The lesson's id. */
    id: z.string(),
    stepsPerBeat: z.union([z.literal(3), z.literal(4)]),
    bass: Part.optional(),
    keys: Part.optional(),
    pick: Part.optional(),
    guitar: Part.optional(),
    chug: Part.optional(),
  })
  .strict()
  .refine((b) => voicesOf(b).length > 0, 'nobody is playing')
  .refine((b) => voicesOf(b).every((v) => b[v]!.split(' ').length === BACKING_BEATS * b.stepsPerBeat), `each part must be ${BACKING_BEATS} beats long`);
export type BackingDef = z.infer<typeof BackingDef>;

export const voicesOf = (b: { [V in BackingVoice]?: string }): BackingVoice[] => BackingVoice.options.filter((v) => b[v]);

export interface BackingNote {
  voice: BackingVoice;
  midi: number;
  /** In beats. */
  beat: number;
  length: number;
}

export function backingNotes(backing: BackingDef): BackingNote[] {
  const { stepsPerBeat } = backing;
  return voicesOf(backing).flatMap((voice) => {
    const steps = backing[voice]!.split(' ');
    return steps.flatMap((s, i) => {
      if (s === '-' || s === '=') return [];
      let end = i + 1;
      while (steps[end] === '=') end++;
      return s.split('+').map((n) => ({ voice, midi: midiOf(n), beat: i / stepsPerBeat, length: (end - i) / stepsPerBeat }));
    });
  });
}

import { z } from 'zod';
import { CharacterDef } from './character';

const Id = z.string().regex(/^[a-z0-9-]+$/);
const Hex = z.string().regex(/^#[0-9a-f]{6}$/);

/** How old someone looks. A child's head is bigger for their size; an elder stoops a little. */
export const ExtraAge = z.enum(['child', 'teen', 'adult', 'elder']);
/**
 * What they are doing: what is in their hands, how their arms hang, how they move. `watch` is standing and listening, as everyone did
 * before. `dog` walks a pet on a lead; `jog` and `skate` only ever pass by.
 */
export const ExtraActivity = z.enum(['watch', 'phone', 'coffee', 'shopping', 'book', 'ball', 'balloon', 'cane', 'stroller', 'skate', 'jog', 'dog']);
/** Things worn, any number of them. */
export const ExtraWear = z.enum(['backpack', 'glasses', 'headband']);
/** Where they turn up: in the crowd at a drummer's corner, walking the pavements, or both. */
export const ExtraWhere = z.enum(['corner', 'street']);

/** One kind of person in the city (ADR-0017). Many people are made from one of these, each in their own colours. */
export const ExtraDef = z
  .object({
    id: Id,
    name: z.string().max(40),
    age: ExtraAge,
    activity: ExtraActivity,
    wear: z.array(ExtraWear).default([]),
    where: z.array(ExtraWhere).min(1),
    /** How often, against the others in the same place. */
    weight: z.number().positive().default(1),
    /** Hairstyles they may have: 0 short, 1 long, 2 round, 3 cap. All four if left out. */
    hair: z.array(z.number().int().min(0).max(3)).min(1).optional(),
    /** Colours to pick from, instead of everybody's. */
    tops: z.array(Hex).min(1).optional(),
    legs: z.array(Hex).min(1).optional(),
    hairColors: z.array(Hex).min(1).optional(),
    /** What they carry, pushed or worn comes in these. */
    things: z.array(Hex).min(1).optional(),
  })
  .strict();
export type ExtraDef = z.infer<typeof ExtraDef>;

/** One kind of animal. A breed is a shape: how long and how tall against a middling dog, ears and tail. */
export const PetDef = z
  .object({
    id: Id,
    name: z.string().max(40),
    kind: z.enum(['dog', 'cat']),
    /** Nose to tail, against a middling dog. */
    length: z.number().min(0.4).max(1.8),
    /** Ground to back. */
    height: z.number().min(0.4).max(1.8),
    ears: z.enum(['floppy', 'pointy']),
    tail: z.enum(['up', 'down', 'long']),
    coats: z.array(Hex).min(1),
    /** A second colour on the face, chest and feet. */
    patches: z.array(Hex).min(1),
    weight: z.number().positive().default(1),
    /** Walked on a lead, sitting by someone in a crowd, or lying about on its own by a door. */
    where: z.array(z.enum(['walk', 'corner', 'stoop'])).min(1),
  })
  .strict();
export type PetDef = z.infer<typeof PetDef>;

/**
 * A body the people in the street are drawn with (ADR-0018): a character like a shopkeeper, for an age and a hairstyle (the numbers in
 * `hair` above). Its own colours are never seen; each person brings skin, top, trousers and hair of their own, and a second colour that
 * goes wherever the body's character says `#ff00ff` (ADR-0026). Several bodies may share an age and a hairstyle: each person gets one.
 */
export const ExtraBody = z
  .object({
    id: Id,
    age: ExtraAge,
    hair: z.number().int().min(0).max(3),
    /** Only for people doing these (running kit for joggers). Left out: for anyone. */
    activities: z.array(ExtraActivity).min(1).optional(),
    character: CharacterDef,
  })
  .strict();
export type ExtraBody = z.infer<typeof ExtraBody>;

export const ExtrasFile = z.object({ people: z.array(ExtraDef).min(1), pets: z.array(PetDef).min(1), bodies: z.array(ExtraBody).default([]) }).strict();
export type ExtrasFile = z.infer<typeof ExtrasFile>;

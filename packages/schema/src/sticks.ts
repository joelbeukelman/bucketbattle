import { z } from 'zod';
import { InstrumentKind, StickLook, StickShape, StickWidth } from './character';

const Id = z.string().regex(/^[a-z0-9-]+$/);

/** What a tuned pair does to a recorded drum, and the small generated sound it adds on top. */
export const StickSound = z
  .object({
    /** In a few words, for the shop. */
    like: z.string().max(40),
    /** Whose recordings it starts from. */
    kit: InstrumentKind.exclude(['none']),
    /** Playback speed, so pitch too. */
    rate: z.number().min(0.5).max(2).default(1),
    gain: z.number().min(0.1).max(1.5).default(1),
    /** Filters, in Hz. `peak` lifts what is around it. */
    lowpass: z.number().positive().optional(),
    highpass: z.number().positive().optional(),
    peak: z.number().positive().optional(),
    layer: z.enum(['click', 'pock', 'scratch', 'flam', 'swish', 'boom', 'ding', 'splash', 'clang', 'zap', 'chip', 'glass', 'crackle', 'growl', 'pure', 'crowd']).optional(),
    /** How loud the layer is. */
    amount: z.number().min(0).max(1).default(0),
  })
  .strict();

/** What a pair with Show leaves in the air. */
export const StickShow = z
  .object({
    trail: z.string().max(40),
    burst: z.string().max(40),
    /** The big moment, for whoever builds it. */
    idea: z.string().max(200).optional(),
    /** The shape that flies off a clean hit. */
    effect: z.enum(['grain', 'straw', 'drop', 'curl', 'leaf', 'dust', 'puff', 'sprinkle', 'square', 'splat', 'spark', 'ring', 'pixel', 'shard', 'ember', 'scale', 'halo', 'light']),
  })
  .strict();

/**
 * One pair of drumsticks. It changes how you look and sound, never timing or scoring (ADR-0012), so there is no field
 * here that could. `packages/characters/src/sticks` builds the shape.
 */
export const StickDef = z
  .object({
    id: Id,
    name: z.string().max(20),
    shape: StickShape,
    width: StickWidth.optional(),
    set: z.enum(['found', 'bench', 'street', 'strange']),
    /** `start`: everybody has them. `fans`: won, always free (ADR-0009). `shop`: bought with tips. `story`: shown, but locked. `draft`: only in the studio, until it is ready. */
    from: z.enum(['start', 'fans', 'shop', 'story', 'draft']),
    /** In tips, for pairs from the shop. */
    price: z.number().int().positive().optional(),
    line: z.string().max(100),
    sound: StickSound.optional(),
    show: StickShow.optional(),
    /** The first is how they come. All of them are free with the pair. */
    colors: z.array(z.object({ id: Id, name: z.string().max(16), of: StickLook.shape.colors }).strict()).min(1).max(4),
  })
  .strict()
  .superRefine((s, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${s.id}: ${message}` });
    if ((s.from === 'shop') !== (s.price !== undefined)) fail('pairs from the shop have a price, and no others do');
    if (s.from === 'shop' && !(s.sound && s.show)) fail('a pair from the shop needs a sound and a show to upgrade to');
    if (new Set(s.colors.map((c) => c.id)).size !== s.colors.length) fail('two colours share an id');
  });
export type StickDef = z.infer<typeof StickDef>;

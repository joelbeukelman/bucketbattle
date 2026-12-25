import { z } from 'zod';
import { PlaceKind } from './world';

/** Things in a shop that make a sound, synthesised in `packages/audio`. */
export const StopSound = z.enum([
  'knock', 'fridge', 'register', 'can', 'bell', 'slicer', 'bag',
  'washer', 'dryer', 'coins',
  'scissors', 'comb', 'spray',
  'heel', 'toe', 'brush',
  'cleaver', 'knife', 'pot',
  'hum', 'blip', 'tick', 'chime', 'clap', 'swell',
  'zap', 'hop', 'one-up',
  'zip', 'stud', 'hanger',
  'press', 'roller', 'trimmer',
  'buzz', 'fizz', 'plink', 'glint', 'drone', 'flick',
  'thunder', 'coconut', 'whistle', 'crash', 'rain', 'creak',
  'boom', 'triangle', 'jingle',
  'pour', 'seeds', 'flowerpot',
]);
export type StopSound = z.infer<typeof StopSound>;

const step = z.number().int().min(0);
const thing = z.string().regex(/^[a-z-]+$/);
const line = z.string().max(110);
const base = {
  /** The kind of place it happens in. */
  id: PlaceKind,
  bpm: z.number().min(60).max(160),
  /** Eighth notes in the bar. */
  steps: z.number().int().min(4).max(16),
  /** Paid once, the first time you are done. */
  tips: z.number().int().positive(),
  things: z.array(z.object({ id: thing, name: z.string().max(18), sound: StopSound, /** How it sounds, in letters. */ word: z.string().max(6) }).strict()).min(3),
  /** Every line spoken: coming in, part of the way, nearly there, and once your beat is playing. */
  says: z.object({ hello: line, going: line, full: line, after: line, /** After a slip: they laugh and go again. */ oops: line.optional() }).strict(),
};

/**
 * A side stop (ADR-0015): one bar of something small, made out of what is lying around. No score and no losing.
 * Everything said is here, so the story can change without touching code.
 */
export const StopDef = z
  .discriminatedUnion('play', [
    /** Somebody knocks and leaves gaps for you to fill. There is no wrong answer. */
    z.object({ ...base, play: z.literal('build'), knock: z.array(step).min(1), gaps: z.array(step).min(2).max(4) }).strict(),
    /** Keep one thing going at a time, every `every` steps, until it carries on by itself under the next. */
    z.object({ ...base, play: z.literal('hold'), rounds: z.array(z.object({ thing, every: z.number().int().min(1), /** The first step it is on. */ from: step.default(0), taps: z.number().int().min(4).max(12) }).strict()).min(2) }).strict(),
    /** Hear a short phrase and tap it back. The last one is what stays on. */
    z.object({ ...base, play: z.literal('answer'), calls: z.array(z.array(z.tuple([step, thing])).min(2)).min(2) }).strict(),
    /** Everything is on. Take things out until at most `leave` are left. */
    z.object({ ...base, play: z.literal('quiet'), leave: z.number().int().min(1), layers: z.record(thing, z.array(step).min(1)) }).strict(),
  ])
  .superRefine((s, ctx) => {
    const no = (message: string) => ctx.addIssue({ code: 'custom', message: `${s.id}: ${message}` });
    const ids = new Set(s.things.map((t) => t.id));
    const known = (id: string) => ids.has(id) || no(`nothing here is called ${id}`);
    const inBar = (steps: number[]) => (steps.every((n) => n < s.steps) && new Set(steps).size === steps.length) || no('every step is used once, inside the bar');
    if (s.play === 'build') inBar([...s.knock, ...s.gaps]);
    if (s.play === 'hold') s.rounds.forEach((r) => (known(r.thing), (s.steps % r.every || r.from >= r.every) && no(`${r.thing} does not fit the bar`)));
    if (s.play === 'answer') s.calls.forEach((c) => (inBar(c.map(([n]) => n)), c.forEach(([, id]) => known(id)), c.some(([n], i) => i && n < c[i - 1]![0]) && no('a call goes forwards')), s.says.oops || no('needs something to say after a slip'));
    if (s.play === 'quiet') {
      Object.entries(s.layers).forEach(([id, steps]) => (known(id), inBar(steps)));
      if (s.things.some((t) => !s.layers[t.id])) no('everything here has something to play');
    }
  });
export type StopDef = z.infer<typeof StopDef>;
export type StopPlay = StopDef['play'];
export type StopOf<P extends StopPlay> = Extract<StopDef, { play: P }>;

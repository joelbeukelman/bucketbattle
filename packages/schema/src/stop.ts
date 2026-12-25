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
  // The march at the arcade, and somebody getting past you.
  'stomp', 'stamp', 'zonk',
  // The back row of the band; one tooth of a zip; what stands under a leak.
  'oom', 'toot', 'tooth', 'cup', 'jar', 'bucket',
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
  things: z.array(z.object({ id: thing, name: z.string().max(18), sound: StopSound, /** How it sounds, in letters. */ word: z.string().max(6) }).strict()).min(2),
  /** Every line spoken: coming in, part of the way, nearly there, and once your beat is playing. */
  says: z.object({ hello: line, going: line, full: line, after: line, /** After a slip: they laugh and go again. */ oops: line.optional() }).strict(),
};

/**
 * A side stop (ADR-0015): something small to play, made out of what is lying around. Nothing here can be lost, and only the arcade keeps score.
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
    /** An arcade game: visitors land in three lanes on these rhythms, easiest first. `goal` gets you on the board, `top` is who to beat, `layers` plays at the door. */
    z.object({ ...base, play: z.literal('march'), rhythms: z.array(z.string().regex(/^[x.]{8}$/)).min(4), goal: z.number().int().positive(), top: z.number().int().positive(), layers: z.record(thing, z.array(step).min(1)) }).strict(),
    /** Two shoes: a step is a foot for each eighth, `L` the first thing and `R` the second. The last one can be done faster and faster, by `faster` beats a minute. */
    z.object({ ...base, play: z.literal('steps'), rounds: z.array(z.object({ name: z.string().max(18), feet: z.string().regex(/^[LR]{8}$/) }).strict()).min(2), faster: z.number().int().positive() }).strict(),
    /** A bar that goes round while you add to it, an ink for each thing, and a poster of it with this on it. */
    z.object({ ...base, play: z.literal('layer'), poster: z.string().max(12) }).strict(),
    /** Conduct a waltz: the things are its three beats, and the band goes as fast as your hand does. Each round asks for a speed. */
    z.object({ ...base, play: z.literal('conduct'), rounds: z.array(z.object({ to: z.enum(['steady', 'faster', 'slower']), bars: z.number().int().min(2).max(8) }).strict()).min(2) }).strict(),
    /** Everything is dark. Follow the line of a thing to light it, and it joins in; `least` of them is enough. */
    z.object({ ...base, play: z.literal('trace'), least: z.number().int().min(2), layers: z.record(thing, z.array(step).min(1)) }).strict(),
    /** The first thing is pulled down and up, a stroke at each of these steps: hear it and do it back. `layers` is what the others play under you after that. */
    z.object({ ...base, play: z.literal('scratch'), calls: z.array(z.array(step).min(3)).min(2), layers: z.record(thing, z.array(step).min(1)) }).strict(),
    /** A drip over each place, every so many steps, and something to stand under each. `wants` are the orders she hums, easiest first; after that, your own. */
    z.object({ ...base, play: z.literal('drip'), every: z.array(z.number().int().min(1)), wants: z.array(z.array(thing)).min(1) }).strict(),
  ])
  .superRefine((s, ctx) => {
    const no = (message: string) => ctx.addIssue({ code: 'custom', message: `${s.id}: ${message}` });
    const ids = new Set(s.things.map((t) => t.id));
    const known = (id: string) => ids.has(id) || no(`nothing here is called ${id}`);
    const inBar = (steps: number[]) => (steps.every((n) => n < s.steps) && new Set(steps).size === steps.length) || no('every step is used once, inside the bar');
    if (s.play === 'build') inBar([...s.knock, ...s.gaps]);
    if (s.play === 'hold') s.rounds.forEach((r) => (known(r.thing), (s.steps % r.every || r.from >= r.every) && no(`${r.thing} does not fit the bar`)));
    if (s.play === 'answer') s.calls.forEach((c) => (inBar(c.map(([n]) => n)), c.forEach(([, id]) => known(id)), c.some(([n], i) => i && n < c[i - 1]![0]) && no('a call goes forwards')), s.says.oops || no('needs something to say after a slip'));
    if (s.play === 'march') s.things.length === 3 || no('a button for each of the three lanes');
    if (s.play === 'march') s.says.oops || no('needs something to say to a score that is not enough');
    if (s.play === 'steps') (s.things.length === 2 && s.says.oops) || no('two feet, and something to say after a slip');
    if (s.play === 'layer') (s.steps === 16 && s.things.length === 3) || no('a poster is sixteen steps in three inks');
    if (s.play === 'conduct') (s.steps === 6 && s.things.length === 3 && s.says.oops) || no('a waltz has three beats, and something to say after a slip');
    if (s.play === 'trace') s.things.length >= s.least || no('fewer things than it asks for');
    if (s.play === 'scratch') {
      s.calls.forEach((c) => (inBar(c), c.some((n, i) => i && n <= c[i - 1]!) && no('a call goes forwards')));
      Object.entries(s.layers).forEach(([id, steps]) => (known(id), inBar(steps), id === s.things[0]!.id && no('the first thing is yours to play')));
      s.says.oops || no('needs something to say after a slip');
    }
    if (s.play === 'drip') {
      const all = (order: readonly string[]) => [...order].sort().join() === [...ids].sort().join();
      (s.every.length === s.things.length && s.every.every((n) => s.steps % n === 0)) || no('a drip for each thing, that fits the bar');
      (s.wants.every(all) && s.wants.every((w, i) => w.join() !== (s.wants[i - 1] ?? s.things.map((t) => t.id)).join())) || no('every order has everything in it, and is a change');
    }
    if (s.play === 'quiet' || s.play === 'march' || s.play === 'trace') {
      Object.entries(s.layers).forEach(([id, steps]) => (known(id), inBar(steps)));
      if (s.things.some((t) => !s.layers[t.id])) no('everything here has something to play');
    }
  });
export type StopDef = z.infer<typeof StopDef>;
export type StopPlay = StopDef['play'];
export type StopOf<P extends StopPlay> = Extract<StopDef, { play: P }>;

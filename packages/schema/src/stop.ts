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
const layers = z.record(thing, z.array(step).min(1));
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
    /** Everything is on. Take things out until at most `leave` are left. */
    z.object({ ...base, play: z.literal('quiet'), leave: z.number().int().min(1), layers }).strict(),
    /** An arcade game: visitors land in three lanes on these rhythms, easiest first. `goal` gets you on the board, `top` is who to beat, `layers` plays at the door. */
    z.object({ ...base, play: z.literal('march'), rhythms: z.array(z.string().regex(/^[x.]{8}$/)).min(4), goal: z.number().int().positive(), top: z.number().int().positive(), layers }).strict(),
    /** Two shoes: a step is a foot for each eighth, `L` the first thing and `R` the second. The last one can be done faster and faster, by `faster` beats a minute. */
    z.object({ ...base, play: z.literal('steps'), rounds: z.array(z.object({ name: z.string().max(18), feet: z.string().regex(/^[LR]{8}$/) }).strict()).min(2), faster: z.number().int().positive() }).strict(),
    /** A bar that goes round while you add to it, an ink for each thing, and a poster of it with this on it. */
    z.object({ ...base, play: z.literal('layer'), poster: z.string().max(12) }).strict(),
    /** Conduct a waltz: the things are its three beats, and the band goes as fast as your hand does. Each round asks for a speed. */
    z.object({ ...base, play: z.literal('conduct'), rounds: z.array(z.object({ to: z.enum(['steady', 'faster', 'slower']), bars: z.number().int().min(2).max(8) }).strict()).min(2) }).strict(),
    /** Everything is dark. Follow the line of a thing to light it, and it joins in; `least` of them is enough. */
    z.object({ ...base, play: z.literal('trace'), least: z.number().int().min(2), layers }).strict(),
    /** The first thing is pulled down and up, a stroke at each of these steps: hear it and do it back. `layers` is what the others play under you after that. */
    z.object({ ...base, play: z.literal('scratch'), calls: z.array(z.array(step).min(3)).min(2), layers }).strict(),
    /** A drip over each place, every so many steps, and something to stand under each. `wants` are the orders she hums, easiest first; after that, your own. */
    z.object({ ...base, play: z.literal('drip'), every: z.array(z.number().int().min(1)), wants: z.array(z.array(thing)).min(1) }).strict(),
    /** A silent film: a ring closes on each thing in it when it needs its sound. `help` marks which. The steps run through the whole reel. */
    z.object({ ...base, play: z.literal('film'), reels: z.array(z.object({ help: z.boolean(), cues: z.array(z.tuple([step, thing])).min(6) }).strict()).min(2), layers }).strict(),
    /** Vegetables ride along a board, past the first thing, then the second, and into the third. `big` and `small` are where they are marked, in steps from the front. */
    z.object({ ...base, play: z.literal('chop'), across: z.number().int().min(4), courses: z.array(z.array(z.object({ kind: z.enum(['carrot', 'leek', 'cucumber', 'aubergine']), at: step, long: z.number().int().min(4).max(7), big: z.array(step), small: z.array(step) }).strict()).min(1)).min(2), layers }).strict(),
    /** A head of hair: down with the first thing, up with the second, `puffs` of the third, all in even strokes. You choose how it ends up. */
    z.object({ ...base, play: z.literal('trim'), cuts: z.array(z.object({ id: z.enum(['flat', 'crest', 'cloud']), name: z.string().max(8) }).strict()).min(2), puffs: z.number().int().min(2), layers }).strict(),
    /** Drums that turn at their own speed. The first is right; get the others in step with it. `per` is turns to one of the first's, `drift` how fast it wants to go. */
    z.object({ ...base, play: z.literal('lock'), turn: z.number().int().min(2), rounds: z.array(z.array(z.object({ thing, per: z.number().int().min(1).max(2), drift: z.number().min(0.7).max(1.4) }).strict()).min(1)).min(2), layers }).strict(),
  ])
  .superRefine((s, ctx) => {
    const no = (message: string) => ctx.addIssue({ code: 'custom', message: `${s.id}: ${message}` });
    const ids = new Set(s.things.map((t) => t.id));
    const known = (id: string) => ids.has(id) || no(`nothing here is called ${id}`);
    const inBar = (steps: number[]) => (steps.every((n) => n < s.steps) && new Set(steps).size === steps.length) || no('every step is used once, inside the bar');
    if (s.play === 'build') inBar([...s.knock, ...s.gaps]);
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
    const forwards = (steps: number[], apart: number) => steps.every((n, i) => !i || n - steps[i - 1]! >= apart);
    if (s.play === 'film') s.reels.forEach((r) => (r.cues.forEach(([, id]) => known(id)), (r.cues[0]![0] >= 4 && forwards(r.cues.map(([n]) => n), 2)) || no('a reel gives you time, before the first cue and between two')));
    if (s.play === 'film' || s.play === 'chop') s.says.oops || no('needs something to say to one that did not go well');
    if (s.play === 'chop') s.courses.forEach((c) => c.forEach((v, i) => ([v.big, v.small].every((m) => forwards(m, 2) && m.every((n) => n > 0 && n < v.long)) && (!i || v.at >= c[i - 1]!.at + c[i - 1]!.long + 1)) || no('marks go along it, inside it, and no two touch')));
    if (s.play === 'chop' || s.play === 'trim') s.things.length === 3 || no('three things to do');
    if (s.play === 'lock') s.rounds.forEach((r) => r.forEach(({ thing: id }) => (known(id), id === s.things[0]!.id && no('the first one is right'))));
    if (s.play === 'lock') s.rounds.flat().every((d) => Math.abs(d.drift - 1) * d.per > 0.11) || no('a drum this near to right falls into step by itself');
    if (s.play === 'quiet' || s.play === 'march' || s.play === 'trace' || s.play === 'film' || s.play === 'chop' || s.play === 'trim' || s.play === 'lock') {
      Object.entries(s.layers).forEach(([id, steps]) => (known(id), inBar(steps)));
      if (s.things.some((t) => !s.layers[t.id])) no('everything here has something to play');
    }
  });
export type StopDef = z.infer<typeof StopDef>;
export type StopPlay = StopDef['play'];
export type StopOf<P extends StopPlay> = Extract<StopDef, { play: P }>;

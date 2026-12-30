import { ExtrasFile, type ExtraDef, type PetDef } from '@bb/schema';
import file from '../../../../assets/data/extras.json';
import { ITEMS, PALETTE, STYLES, WEARS, type Item, type Look } from './people';
import { lookOfPet, type PetLook } from './pets';
import { bodyFor, wornBy } from './bodies';

/** Every kind of person and animal in the city (ADR-0017, `assets/data/extras.json`). */
export const EXTRAS = ExtrasFile.parse(file);

const random = (seed: number) => (n: number) => {
  const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function weighted<T extends { weight: number }>(all: readonly T[], k: number): T {
  const total = all.reduce((s, a) => s + a.weight, 0);
  let left = k * total;
  for (const a of all) if ((left -= a.weight) < 0) return a;
  return all.at(-1)!;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hue = ([r, g, b]: number[]) => (Math.atan2(Math.sqrt(3) * (g! - b!), 2 * r! - g! - b!) * 180) / Math.PI;
/** Close in colour and in hue: an orange tee on tan skin. */
const near = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)];
  const turn = Math.abs(((hue(x) - hue(y) + 540) % 360) - 180);
  return Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!) < 110 && turn < 30;
};

/**
 * Someone of this kind, in colours of their own. The same seed is always the same person. `outfit` picks between bodies of the same age and
 * hair instead of the seed: a corner's crowd shares one, so it needs no more draws than before there were outfits to pick from.
 */
export function lookOfExtra(def: ExtraDef, seed: number, outfit?: number): Look & { kind: ExtraDef } {
  const r = random(seed);
  const pick = <T,>(all: readonly T[], n: number) => all[Math.floor(r(n) * all.length)]!;
  const size = { child: 0.6 + r(6) * 0.08, teen: 0.84 + r(6) * 0.1, adult: 0.9 + r(6) * 0.18, elder: 0.88 + r(6) * 0.12 }[def.age];
  const style = pick(def.hair ?? Array.from({ length: STYLES }, (_, i) => i), 5);
  const skin = pick(PALETTE.skins, 1);
  const tops = def.tops ?? PALETTE.clothes;
  // A top too close to the skin reads as no top at all: take the next one.
  let top = pick(tops, 2);
  for (let k = 0; k < tops.length && near(top, skin); k++) top = tops[(tops.indexOf(top) + 1) % tops.length]!;
  const body = bodyFor(def.age, style, def.activity, outfit ?? Math.floor(r(10) * 997));
  // Glasses, a backpack or a headband the body already has aren't worn twice.
  const has = wornBy(body);
  const wear = def.wear.filter((w) => !has[w]).reduce((m, w) => m | WEARS[w], 0);
  return {
    kind: def,
    activity: def.activity,
    skin,
    top,
    legs: pick(def.legs ?? PALETTE.trousers, 3),
    hair: pick(def.hairColors ?? PALETTE.hairs.slice(0, 5), 4),
    style,
    size,
    item: ITEM_OF[def.activity],
    wear,
    thing: secondColour(def.things ?? PALETTE.clothes, top, r(7)),
    head: { child: 1.3, teen: 1.07, adult: 1, elder: 1 }[def.age],
    stoop: def.age === 'elder' ? 0.12 + r(8) * 0.08 : 0,
    body,
  };
}

/** A second colour from `all` that stands apart from the top: it goes on the trims, prints and gear of a full body, and on what they carry. */
export function secondColour(all: readonly string[], top: string, k: number): string {
  const start = Math.floor(k * all.length);
  for (let i = 0; i < all.length; i++) {
    const c = all[(start + i) % all.length]!;
    if (c !== top && !near(c, top)) return c;
  }
  return all[start]!;
}
const ITEM_OF: Record<ExtraDef['activity'], Item> = {
  watch: 'none', phone: 'phone', coffee: 'cup', shopping: 'bag', book: 'book', ball: 'ball', balloon: 'balloon', cane: 'cane', stroller: 'stroller', skate: 'skateboard', jog: 'none', dog: 'none',
};

/** Somebody for this place, by the weights in the library. */
export const extraFor = (where: ExtraDef['where'][number], seed: number, outfit?: number) =>
  lookOfExtra(weighted(EXTRAS.people.filter((p) => p.where.includes(where)), random(seed)(9)), seed, outfit);
export const petFor = (where: PetDef['where'][number], seed: number): PetLook => lookOfPet(weighted(EXTRAS.pets.filter((p) => p.where.includes(where)), random(seed + 5)(3)), seed);

/** How fast each kind goes along the pavement, metres a second. 0: they don't walk. */
export const PACE: Record<ExtraDef['activity'], number> = { watch: 1.3, phone: 1.05, coffee: 1.3, shopping: 1.15, book: 0.9, ball: 1.4, balloon: 1.1, cane: 0.65, stroller: 1.05, skate: 3.2, jog: 2.8, dog: 1.15 };

/** Arms for what someone holds: each one's swing from the shoulder (radians, forward and up negative), then each elbow's bend. */
export type Arms = [left: number, right: number, elbowL: number, elbowR: number];

/**
 * Arms for what they hold, over whatever the rest of them is doing (dancing, walking). `swing` is the walk's -1..1. A held thing turns with
 * the shoulder and the elbow together, so each pose keeps the thing where it was when arms were straight (a cup stays upright).
 */
export function armsFor(activity: ExtraDef['activity'], left: number, right: number, swing: number, elbows = 0.2): Arms {
  // `elbows`: how far free arms bend.
  switch (activity) {
    case 'phone': return [left, -0.32, elbows, 0.73];
    case 'coffee': return [left, -0.36 + swing * 0.05, elbows, 0.36];
    case 'book': return [-0.42, -0.52, 0.43, 0.43];
    case 'ball': return [-0.27 + swing * 0.05, -0.27 + swing * 0.05, 0.28, 0.28];
    case 'balloon': return [left, -0.12 + swing * 0.08, elbows, 0];
    case 'shopping': return [left, swing * 0.12, elbows, 0];
    case 'cane': return [left, -0.3 - swing * 0.12, elbows, 0];
    case 'stroller': return [-1.12, -1.12, 0, 0];
    case 'dog': return [left, -0.45, elbows, 0];
    case 'skate': return [-0.5 + swing * 0.1, 0.35 - swing * 0.1, 0.35, 0.35];
    // Elbows at a right angle, hands swinging past the hips, the opposite arm to the leg.
    case 'jog': return [-swing * 0.62 - 0.22, swing * 0.62 - 0.22, 1.5, 1.5];
    default: return [left, right, elbows, elbows];
  }
}

/** How someone walking (or running, or riding) along is moving at this moment. */
export interface Gait {
  /** The legs' swing, as `Stance.legs`. */
  legs: number;
  /** Up from where they stand. */
  bob: number;
  arms: Arms;
  /** A runner's lean, as `Stance.run`. */
  run: number;
}
/**
 * The way each kind goes along the pavement, shared by the street (street-life.ts) and the studio. `t` in seconds, `speed` in metres a
 * second, `phase` their own. Walking, the body is highest as one leg passes the other and lowest with both feet down; running, it is
 * highest in the air between steps, with the legs furthest apart, and it leans into it.
 */
export function gait(activity: ExtraDef['activity'], t: number, speed: number, phase: number, moving: boolean, reduced = false): Gait {
  const jog = activity === 'jog';
  const p = t * speed * (jog ? 3.2 : 4.4) + phase;
  const swing = moving && !reduced ? Math.sin(p) : 0;
  const idle = reduced ? 0 : Math.sin(t * 1.1 + phase) * 0.08;
  if (activity === 'skate') return { legs: 0, bob: 0, arms: armsFor(activity, 0, 0, swing), run: 0 };
  if (jog && moving) return { legs: swing * 0.72, bob: Math.abs(swing) ** 1.5 * 0.075, arms: armsFor(activity, 0, 0, swing), run: reduced ? 0.06 : 0.14 };
  const stride = activity === 'cane' ? 0.4 : 0.6;
  const arms = armsFor(activity, moving ? -swing * 0.45 : idle, moving ? swing * 0.45 : -idle, swing, moving ? 0.22 : 0.12);
  // A free arm bends a little more as it comes forward.
  if (moving && activity === 'watch') [arms[2], arms[3]] = [0.16 + Math.max(0, swing) * 0.24, 0.16 + Math.max(0, -swing) * 0.24];
  return { legs: swing * stride, bob: moving && !reduced ? (1 - Math.abs(swing)) * (activity === 'cane' ? 0.02 : 0.035) : 0, arms, run: 0 };
}

/** Does this kind hold something that keeps their hands from clapping? */
export const handsFull = (activity: ExtraDef['activity']) => !['watch', 'jog'].includes(activity);

export { ITEMS };

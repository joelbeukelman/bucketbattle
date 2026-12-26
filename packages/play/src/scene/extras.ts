import { ExtrasFile, type ExtraDef, type PetDef } from '@bb/schema';
import file from '../../../../assets/data/extras.json';
import { ITEMS, PALETTE, STYLES, WEARS, type Item, type Look } from './people';
import { lookOfPet, type PetLook } from './pets';
import { bodyFor } from './bodies';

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

/** Someone of this kind, in colours of their own. The same seed is always the same person. */
export function lookOfExtra(def: ExtraDef, seed: number): Look & { kind: ExtraDef } {
  const r = random(seed);
  const pick = <T,>(all: readonly T[], n: number) => all[Math.floor(r(n) * all.length)]!;
  const size = { child: 0.6 + r(6) * 0.08, teen: 0.84 + r(6) * 0.1, adult: 0.9 + r(6) * 0.18, elder: 0.88 + r(6) * 0.12 }[def.age];
  const style = pick(def.hair ?? Array.from({ length: STYLES }, (_, i) => i), 5);
  const skin = pick(PALETTE.skins, 1);
  const tops = def.tops ?? PALETTE.clothes;
  // A top too close to the skin reads as no top at all: take the next one.
  let top = pick(tops, 2);
  for (let k = 0; k < tops.length && near(top, skin); k++) top = tops[(tops.indexOf(top) + 1) % tops.length]!;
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
    wear: def.wear.reduce((m, w) => m | WEARS[w], 0),
    thing: pick(def.things ?? PALETTE.clothes, 7),
    head: { child: 1.3, teen: 1.07, adult: 1, elder: 1 }[def.age],
    stoop: def.age === 'elder' ? 0.12 + r(8) * 0.08 : 0,
    body: bodyFor(def.age, style),
  };
}
const ITEM_OF: Record<ExtraDef['activity'], Item> = {
  watch: 'none', phone: 'phone', coffee: 'cup', shopping: 'bag', book: 'book', ball: 'ball', balloon: 'balloon', cane: 'cane', stroller: 'stroller', skate: 'skateboard', jog: 'none', dog: 'none',
};

/** Somebody for this place, by the weights in the library. */
export const extraFor = (where: ExtraDef['where'][number], seed: number) => lookOfExtra(weighted(EXTRAS.people.filter((p) => p.where.includes(where)), random(seed)(9)), seed);
export const petFor = (where: PetDef['where'][number], seed: number): PetLook => lookOfPet(weighted(EXTRAS.pets.filter((p) => p.where.includes(where)), random(seed + 5)(3)), seed);

/** How fast each kind goes along the pavement, metres a second. 0: they don't walk. */
export const PACE: Record<ExtraDef['activity'], number> = { watch: 1.3, phone: 1.05, coffee: 1.3, shopping: 1.15, book: 0.9, ball: 1.4, balloon: 1.1, cane: 0.65, stroller: 1.05, skate: 3.2, jog: 2.8, dog: 1.15 };

/**
 * Arms for what they hold, over whatever the rest of them is doing (dancing, walking). `swing` is the walk's -1..1, `beat` the music's.
 * Returns [left, right] in radians, forward and up negative.
 */
export function armsFor(activity: ExtraDef['activity'], left: number, right: number, swing: number): [number, number] {
  switch (activity) {
    case 'phone': return [left, -1.05];
    case 'coffee': return [left, -0.72 + swing * 0.05];
    case 'book': return [-0.85, -0.95];
    case 'ball': return [-0.55 + swing * 0.05, -0.55 + swing * 0.05];
    case 'balloon': return [left, -0.12 + swing * 0.08];
    case 'shopping': return [left, swing * 0.12];
    case 'cane': return [left, -0.3 - swing * 0.12];
    case 'stroller': return [-1.12, -1.12];
    case 'dog': return [left, -0.45];
    case 'skate': return [-0.5 + swing * 0.1, 0.35 - swing * 0.1];
    case 'jog': return [swing * 1.1 - 0.5, -swing * 1.1 - 0.5];
    default: return [left, right];
  }
}

/** Does this kind hold something that keeps their hands from clapping? */
export const handsFull = (activity: ExtraDef['activity']) => !['watch', 'jog'].includes(activity);

export { ITEMS };

import type { Purse } from '../purse';
import { owns, pairOf, PAIRS } from '../sticks';

/** What hangs on the wall of the drum shop: everything for sale, then the one pair that isn't (its story isn't told yet). */
export const WALL = [...PAIRS.filter((p) => p.from === 'shop'), ...PAIRS.filter((p) => p.from === 'story')];

/** The purse after buying a pair in the colours you chose. The same purse when you can't: not for sale, already yours, or too dear. */
export function buy(purse: Purse, id: string, color: string, tips: number): Purse {
  const pair = pairOf(id);
  if (pair?.from !== 'shop' || !pair.price || owns(id, purse) || pair.price > tips) return purse;
  return { ...purse, spent: purse.spent + pair.price, sticks: { ...purse.sticks, [id]: { tune: false, show: false, color } } };
}

type Spot = [x: number, z: number];
/** Where everything is in the shop, in metres: the wall is z = 0 and you look straight at it. */
export interface RoomPlan {
  /** Middle of each pair on the wall, in the order of `WALL`. */
  pegs: [x: number, y: number][];
  /** Room around each. */
  cell: [w: number, h: number];
  counter: { x: number; width: number };
  keeper: Spot;
  /** Where you stand. */
  you: Spot;
  /** The two side walls. */
  walls: [left: number, right: number];
  /** Middle of the rug with the kits, out in front. */
  rug: Spot;
  /** What has to be in view. */
  view: { x: number; y: number; width: number; height: number };
}

const FINGER = 44;
const between = (left: number, right: number, bottom: number, top: number) => ({ x: (left + right) / 2, y: (bottom + top) / 2, width: right - left, height: top - bottom });

function hang(columns: number, [w, h]: [number, number], left: number, bottom: number) {
  const rows = Math.ceil(WALL.length / columns);
  const pegs = WALL.map((_, i): [number, number] => {
    const row = Math.floor(i / columns);
    // A short last row hangs in the middle.
    const spare = row === rows - 1 ? rows * columns - WALL.length : 0;
    return [left + ((i % columns) + spare / 2) * w, bottom + (rows - 1 - row) * h];
  });
  return { pegs, cell: [w, h] as [number, number], top: bottom + (rows - 0.5) * h };
}

/**
 * The room for the free part of a screen, in pixels: the pairs over your heads where it is tall, beside you where it is wide. As much of
 * the room as fits while every pair is still big enough to tap; on a phone on its side that leaves mostly the wall.
 */
export function planRoom(width: number, height: number): RoomPlan {
  const over = hang(4, [0.56, 0.6], -0.84, 2.16);
  const beside = hang(7, [0.56, 0.7], -0.56, 1.2);
  const tall = { pegs: over.pegs, cell: over.cell, counter: { x: -0.6, width: 1.25 }, keeper: [-0.62, 0.42] as Spot, you: [0.66, 1] as Spot, walls: [-2.15, 2.15] as [number, number], rug: [0, 5.5] as Spot };
  const wide = { pegs: beside.pegs, cell: beside.cell, counter: { x: -1.55, width: 1.2 }, keeper: [-1.55, 0.42] as Spot, you: [-2.65, 1] as Spot, walls: [-3.75, 3.75] as [number, number], rug: [0.4, 5.5] as Spot };
  const plans: RoomPlan[] = [
    { ...tall, view: between(-1.15, 1.15, 0, over.top) },
    { ...wide, view: between(-3.15, 3.1, 0, beside.top) },
    // Cut off at the waist by whatever is below.
    { ...tall, view: between(-1.15, 1.15, 1, over.top) },
    { ...wide, view: between(-0.86, 3.1, 0.55, beside.top) },
  ];
  const size = (p: RoomPlan) => Math.min(...p.cell) * Math.min(width / p.view.width, height / p.view.height);
  // Both whole rooms fit: the one with the bigger pairs.
  const [first, second] = plans as [RoomPlan, RoomPlan];
  if (Math.min(size(first), size(second)) >= FINGER) return size(second) > size(first) ? second : first;
  return plans.find((p) => size(p) >= FINGER) ?? plans.sort((a, b) => size(b) - size(a))[0]!;
}

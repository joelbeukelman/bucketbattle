import type { Purse } from '../purse';
import { owns, pairOf, PAIRS } from '../sticks';
import { between, fit, hang, type RoomPlan, type Spot } from './plan';

/** What hangs on the wall of the drum shop: everything for sale, then the one pair that isn't (its story isn't told yet). */
export const WALL = [...PAIRS.filter((p) => p.from === 'shop'), ...PAIRS.filter((p) => p.from === 'story')];

/** The purse after buying a pair in the colours you chose. The same purse when you can't: not for sale, already yours, or too dear. */
export function buy(purse: Purse, id: string, color: string, tips: number): Purse {
  const pair = pairOf(id);
  if (pair?.from !== 'shop' || !pair.price || owns(id, purse) || pair.price > tips) return purse;
  return { ...purse, spent: purse.spent + pair.price, sticks: { ...purse.sticks, [id]: { tune: false, show: false, color } } };
}

/**
 * The room for the free part of a screen, in pixels: the pairs over your heads where it is tall, beside you where it is wide. As much of
 * the room as fits while every pair is still big enough to tap; on a phone on its side that leaves mostly the wall.
 */
export function planRoom(width: number, height: number): RoomPlan {
  const over = hang(WALL.length, 4, [0.56, 0.6], -0.84, 2.16);
  const beside = hang(WALL.length, 7, [0.56, 0.7], -0.56, 1.2);
  const tall = { pegs: over.pegs, cell: over.cell, counter: { x: -0.6, width: 1.25 }, keeper: [-0.62, 0.42] as Spot, you: [0.66, 1] as Spot, walls: [-2.15, 2.15] as [number, number], rug: [0, 5.5] as Spot };
  const wide = { pegs: beside.pegs, cell: beside.cell, counter: { x: -1.55, width: 1.2 }, keeper: [-1.55, 0.42] as Spot, you: [-2.65, 1] as Spot, walls: [-3.75, 3.75] as [number, number], rug: [0.4, 5.5] as Spot };
  const whole: [RoomPlan, RoomPlan] = [
    { ...tall, view: between(-1.15, 1.15, 0, over.top) },
    { ...wide, view: between(-3.15, 3.1, 0, beside.top) },
  ];
  return fit(width, height, whole, [
    // Cut off at the waist by whatever is below.
    { ...tall, view: between(-1.15, 1.15, 1, over.top) },
    { ...wide, view: between(-0.86, 3.1, 0.55, beside.top) },
  ]);
}

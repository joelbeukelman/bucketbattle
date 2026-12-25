export type Spot = [x: number, z: number];
/** Where everything is in a room, in metres: the wall is z = 0 and you look straight at it. */
export interface RoomPlan {
  /** Middle of each thing for sale on the wall. */
  pegs: [x: number, y: number][];
  /** Room around each. */
  cell: [w: number, h: number];
  counter: { x: number; width: number };
  keeper: Spot;
  /** Where you stand. */
  you: Spot;
  /** The two side walls. */
  walls: [left: number, right: number];
  /** Middle of what stands on the floor out in front. */
  rug: Spot;
  /** What has to be in view. */
  view: { x: number; y: number; width: number; height: number };
}

const FINGER = 44;
export const between = (left: number, right: number, bottom: number, top: number) => ({ x: (left + right) / 2, y: (bottom + top) / 2, width: right - left, height: top - bottom });

/** `count` things on a wall in rows, the first at the top left; `left` and `bottom` are the middle of the bottom left one. */
export function hang(count: number, columns: number, [w, h]: [number, number], left: number, bottom: number) {
  const rows = Math.ceil(count / columns);
  const pegs = Array.from({ length: count }, (_, i): [number, number] => {
    const row = Math.floor(i / columns);
    // A short last row hangs in the middle.
    const spare = row === rows - 1 ? rows * columns - count : 0;
    return [left + ((i % columns) + spare / 2) * w, bottom + (rows - 1 - row) * h];
  });
  return { pegs, cell: [w, h] as [number, number], top: bottom + (rows - 0.5) * h };
}

/**
 * The best of two rooms for the free part of a screen, in pixels: `tall`, with the wares over your heads, or `wide`, beside you. As much of
 * the room as fits while everything for sale is still big enough to tap; `cropped` shows less of the same rooms.
 */
export function fit(width: number, height: number, [tall, wide]: [RoomPlan, RoomPlan], cropped: RoomPlan[]): RoomPlan {
  const size = (p: RoomPlan) => Math.min(...p.cell) * Math.min(width / p.view.width, height / p.view.height);
  // Both whole rooms fit: the one with the bigger wares.
  if (Math.min(size(tall), size(wide)) >= FINGER) return size(wide) > size(tall) ? wide : tall;
  const plans = [tall, wide, ...cropped];
  return plans.find((p) => size(p) >= FINGER) ?? plans.sort((a, b) => size(b) - size(a))[0]!;
}

import { resolveCircle } from './collision';
import type { Rect } from './types';

type Point = [x: number, z: number];

/** Metres per square of the grid that finds the way round things. */
const CELL = 1;
/** A little more room than you need, so the way never scrapes along a wall. */
const SPARE = 0.06;

/** Is the straight line free of solids, for someone this wide? */
export function clearLine(a: Point, b: Point, radius: number, solids: readonly Rect[]): boolean {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  for (const r of solids) {
    // The part of the line (0 to 1) between the solid's sides, then between its front and back.
    let enter = 0;
    let leave = 1;
    const [x0, x1, z0, z1] = [r.x - radius - a[0], r.x + r.w + radius - a[0], r.z - radius - a[1], r.z + r.d + radius - a[1]];
    if (Math.abs(dx) > 1e-9) {
      enter = Math.max(enter, Math.min(x0 / dx, x1 / dx));
      leave = Math.min(leave, Math.max(x0 / dx, x1 / dx));
    } else if (x0 >= 0 || x1 <= 0) continue;
    if (Math.abs(dz) > 1e-9) {
      enter = Math.max(enter, Math.min(z0 / dz, z1 / dz));
      leave = Math.min(leave, Math.max(z0 / dz, z1 / dz));
    } else if (z0 >= 0 || z1 <= 0) continue;
    if (enter < leave) return false;
  }
  return true;
}

interface Grid {
  w: number;
  d: number;
  /** 1 where you can't stand. */
  shut: Uint8Array;
}
/** Buildings don't move: one grid per layout. */
const grids = new WeakMap<readonly Rect[], Grid>();
function gridFor(radius: number, solids: readonly Rect[], bounds: Rect): Grid {
  const known = grids.get(solids);
  if (known) return known;
  const [w, d] = [Math.ceil(bounds.w / CELL), Math.ceil(bounds.d / CELL)];
  const shut = new Uint8Array(w * d);
  const room = radius + SPARE;
  const close = (x0: number, x1: number, z0: number, z1: number) => {
    for (let j = Math.max(0, Math.ceil((z0 - bounds.z) / CELL - 0.5)); j < d && bounds.z + (j + 0.5) * CELL <= z1; j++)
      for (let i = Math.max(0, Math.ceil((x0 - bounds.x) / CELL - 0.5)); i < w && bounds.x + (i + 0.5) * CELL <= x1; i++) shut[j * w + i] = 1;
  };
  for (const r of solids) close(r.x - room, r.x + r.w + room, r.z - room, r.z + r.d + room);
  const grid = { w, d, shut };
  grids.set(solids, grid);
  return grid;
}

/**
 * The way on foot from one spot to another: the corners to turn at, ending where you asked, or as near to it as anyone can get.
 * A straight line where there is one, else the shortest way round (A*, then pulled tight).
 */
export function route(from: Point, to: Point, radius: number, solids: readonly Rect[], bounds: Rect): Point[] {
  // Twice: getting out of one thing can put you in its neighbour.
  let goal = resolveCircle(to[0], to[1], radius + SPARE, solids, bounds);
  goal = resolveCircle(goal[0], goal[1], radius + SPARE, solids, bounds);
  if (clearLine(from, goal, radius, solids)) return [goal];

  const { w, d, shut } = gridFor(radius, solids, bounds);
  const cellOf = ([x, z]: Point) => {
    const [ci, cj] = [Math.min(w - 1, Math.max(0, Math.floor((x - bounds.x) / CELL))), Math.min(d - 1, Math.max(0, Math.floor((z - bounds.z) / CELL)))];
    let best = -1;
    let least = Infinity;
    for (let ring = 0; ring < 6 && best < 0; ring++)
      for (let j = Math.max(0, cj - ring); j <= Math.min(d - 1, cj + ring); j++)
        for (let i = Math.max(0, ci - ring); i <= Math.min(w - 1, ci + ring); i++) {
          const off = (i - ci) ** 2 + (j - cj) ** 2;
          if (!shut[j * w + i] && off < least) [best, least] = [j * w + i, off];
        }
    return best;
  };
  const point = (c: number): Point => [bounds.x + ((c % w) + 0.5) * CELL, bounds.z + (Math.floor(c / w) + 0.5) * CELL];
  const [start, end] = [cellOf(from), cellOf(goal)];
  if (start < 0 || end < 0) return [goal];

  const left = (c: number) => {
    const [i, j] = [Math.abs((c % w) - (end % w)), Math.abs(Math.floor(c / w) - Math.floor(end / w))];
    return Math.max(i, j) + (Math.SQRT2 - 1) * Math.min(i, j);
  };
  const cost = new Float32Array(w * d).fill(Infinity);
  const came = new Int32Array(w * d).fill(-1);
  const heap: [f: number, cell: number][] = [];
  const push = (f: number, cell: number) => {
    let i = heap.push([f, cell]) - 1;
    for (let up; i > 0 && heap[(up = (i - 1) >> 1)]![0] > heap[i]![0]; i = up) [heap[up], heap[i]] = [heap[i]!, heap[up]!];
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        let k = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c]![0] < heap[k]![0]) k = c;
        if (k === i) break;
        [heap[k], heap[i]] = [heap[i]!, heap[k]!];
        i = k;
      }
    }
    return top[1];
  };
  const done = new Uint8Array(w * d);
  cost[start] = 0;
  push(left(start), start);
  let nearest = start;
  while (heap.length) {
    const c = pop();
    if (done[c]) continue;
    done[c] = 1;
    if (left(c) < left(nearest)) nearest = c;
    if (c === end) break;
    const [ci, cj] = [c % w, Math.floor(c / w)];
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const [i, j] = [ci + di, cj + dj];
        if ((!di && !dj) || i < 0 || j < 0 || i >= w || j >= d || shut[j * w + i]) continue;
        // No cutting corners.
        if (di && dj && (shut[cj * w + i] || shut[j * w + ci])) continue;
        const n = j * w + i;
        const g = cost[c]! + (di && dj ? Math.SQRT2 : 1);
        if (g >= cost[n]!) continue;
        cost[n] = g;
        came[n] = c;
        push(g + left(n), n);
      }
  }

  const cells: Point[] = nearest === end ? [goal] : [];
  for (let c = nearest; c !== -1 && c !== start; c = came[c]!) cells.unshift(point(c));
  // Pull it tight: from each turn, go straight to the furthest turn in sight. Only the turns: a straight run has nothing between its ends.
  const turns = cells.filter((c, i) => {
    const [p, n] = [cells[i - 1], cells[i + 1]];
    return !p || !n || Math.abs((c[0] - p[0]) * (n[1] - c[1]) - (c[1] - p[1]) * (n[0] - c[0])) > 1e-6;
  });
  const way: Point[] = [];
  let at = from;
  for (let i = 0; i < turns.length; i++) {
    let far = i;
    for (let j = turns.length - 1; j > i; j--)
      if (clearLine(at, turns[j]!, radius, solids)) {
        far = j;
        break;
      }
    way.push((at = turns[far]!));
    i = far;
  }
  return way;
}

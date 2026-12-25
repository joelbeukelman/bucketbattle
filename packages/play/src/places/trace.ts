/** Glow & Co. (ADR-0015): follow the glass with a finger and the gas follows you. Everything here is in the sign's own metres. */
export type Point = readonly [x: number, y: number];
export interface Line {
  points: readonly Point[];
  /** Where it turns: these sound, and a tap on the next one goes there. */
  bends: readonly number[];
  color: string;
}
/** How wide a finger is. */
export const WIDE = 0.085;
/** How far ahead of the light a finger may be. */
const AHEAD = 0.13;

const gone = (line: Line) => line.points.reduce<number[]>((sum, p, i, all) => [...sum, i ? sum[i - 1]! + Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) : 0], []);
/** How long it is, and how far along each bend is. */
export function lengths(line: Line) {
  const at = gone(line);
  return { all: at.at(-1)!, bends: line.bends.map((i) => at[i]!) };
}
/** The place `s` metres along. */
export function placeAt(line: Line, s: number): Point {
  const at = gone(line);
  const i = Math.max(1, at.findIndex((d) => d >= s));
  if (s >= at.at(-1)!) return line.points.at(-1)!;
  const [a, b] = [line.points[i - 1]!, line.points[i]!];
  const k = Math.max(0, (s - at[i - 1]!) / (at[i]! - at[i - 1]! || 1));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
/**
 * How far the light gets when a finger is at `p`: to the nearest bit of glass a little ahead of it, never back. `landed` is a finger coming down,
 * which may also be on the next bend, however far that is.
 */
export function follow(line: Line, s: number, p: Point, landed = false): number {
  const { all, bends } = lengths(line);
  const off = (d: number) => {
    const [x, y] = placeAt(line, d);
    return Math.hypot(x - p[0], y - p[1]);
  };
  const next = bends.find((d) => d > s + 0.004);
  if (landed && next !== undefined && off(next) < WIDE) return next;
  let [best, near] = [s, Math.min(WIDE, off(s))];
  for (let d = s; d <= Math.min(all, s + AHEAD) + 1e-9; d += 0.004) if (off(d) < near - 1e-6) [best, near] = [d, off(d)];
  // The last little bit goes by itself.
  return all - best < 0.02 ? all : best;
}
/** The bends passed on the way from one place to another, as numbers from 0. */
export const passed = (line: Line, from: number, to: number) => lengths(line).bends.flatMap((d, i) => (d > from + 1e-6 && d <= to + 1e-6 ? [i] : []));
/** Up a scale with no wrong notes in it. */
export const pitchOf = (n: number) => [0, 2, 4, 7, 9][n % 5]! + 12 * Math.floor(n / 5) - 5;

import type { ComponentType, MutableRefObject } from 'react';
import * as THREE from 'three';
import type { PropKit } from '../../scene/props';
import type { RoomPlan } from '../plan';
import type { Light } from '../RoomStage';
import type { Course } from '../board';
import type { Film } from '../film';
import type { Inks } from '../poster';
import type { Trim } from '../trim';
import type { MarchShow } from './arcade-screen';
import { HANDMADE, RoomKit, type Hand } from './craft';

type V3 = [number, number, number];
/** Something you can play, standing on y = 0. `part` is the bit that moves when it sounds. */
export interface Model {
  body: (k: PropKit) => void;
  part?: { at: V3; /** How far it goes. */ swing?: V3; /** How far it turns, about `at`. */ turn?: V3; draw: (k: PropKit) => void };
}
/** What a game puts in its room (ADR-0015). */
export interface Show {
  march?: MarchShow;
  /** What is on the sheet, and which step is going by. */
  poster?: { inks: Inks; title: string; printed: boolean; now: () => number };
  /** Chalk that follows your hand, and the beat it goes to next. */
  chalk?: MutableRefObject<{ trail: { x: number; y: number; at: number }[]; next: number }>;
  /** The sign you are following, and how much of it is lit, from 0 to 1. */
  glass?: MutableRefObject<{ id: string | null; lit: number }>;
  /** A drip over each place, every so many steps, and the time in steps. */
  drips?: { every: readonly number[]; now: () => number };
  /** The film on the sheet. */
  film?: Film;
  /** What is coming along the board, how far in we are, and what has been cut. */
  board?: MutableRefObject<{ course: Course; across: number; t: number; cut: (veg: number, mark: number, who: number) => boolean } | null>;
  /** The hair, and how it will end up. */
  hair?: MutableRefObject<{ trim: Trim; cut: string }>;
}
/** How a side stop looks. What you do there is in stops.json. */
export interface StopSet {
  furnish: (plan: RoomPlan) => Record<'lit' | 'around' | 'glow', THREE.BufferGeometry>;
  things: Record<string, Model>;
  light?: Light;
  /** The room's own shape for the free part of a screen. Nothing: things on shelves over a counter. */
  plan?: (width: number, height: number) => RoomPlan;
  /** How it is made: by people unless it says so. */
  hand?: Hand;
  /** What moves, and what is different once you have been: `done`. `step` is seconds an eighth note. */
  Extra?: ComponentType<{ plan: RoomPlan; step: number; done: boolean; show?: Show }>;
}

export function model(draw: (k: PropKit) => void, hand: Hand = HANDMADE) {
  const k = new RoomKit(hand, false);
  draw(k);
  const { lit, glow } = k.build();
  return { lit, glow: glow.attributes.position ? glow : (glow.dispose(), null) };
}

/** The lengths every room is built from. */
export function measure({ pegs, cell, walls: [west, east], tall }: RoomPlan) {
  const [xs, ys] = [pegs.map((p) => p[0]), pegs.map((p) => p[1])];
  const [left, right] = [Math.min(...xs) - cell[0] * 0.5, Math.max(...xs) + cell[0] * 0.5];
  const [low, high] = [Math.min(...ys) - cell[1] * 0.5, Math.max(...ys) + cell[1] * 0.5];
  return {
    west, east, left, right, low, high,
    /** Of the shelves' middles, each once. */
    rows: [...new Set(ys)],
    top: high + 1.05,
    deep: 16,
    room: east - west,
    middle: (west + east) / 2,
    /** The things are over your heads, not beside you. */
    tall: tall ?? low > 1.5,
  };
}
export type Size = ReturnType<typeof measure>;

/** Pseudo-random whole numbers, the same every time. */
export function dice(seed: number) {
  return (n: number) => (seed = (seed * 16807) % 2147483647) % n;
}

interface Shell {
  wall: string;
  side?: string;
  ceiling: string;
  /** Under the tiles. */
  grout: string;
  /** Colour of a tile. */
  tile: (i: number, j: number) => string;
  tiles?: number;
  /** How the floor lies: square, on its point, or in long boards. */
  laid?: 'square' | 'diamond' | 'boards';
  /** Lamp panels in the ceiling. */
  lamps?: string | null;
  /** Skirting board and moulding. */
  trim?: string;
}
/** Four walls, a tiled floor and a ceiling. */
export function shell(k: RoomKit, { west, room, middle, top, deep, east }: Size, { wall, side = wall, ceiling, grout, tile, tiles: T = 0.62, laid = 'square', lamps = '#fff6e0', trim }: Shell) {
  k.box(room, 0.02, deep, grout, [middle, -0.03, deep / 2]);
  if (laid === 'diamond') {
    // What sticks out is behind the walls.
    const D = T * Math.SQRT2;
    for (let j = 0; j < (deep / D) * 2; j++) for (let i = 0; i <= room / D; i++) k.box(T - 0.02, 0.02, T - 0.02, tile(i, j), [west + (i + (j % 2) / 2) * D, -0.02, 0.1 + (j * D) / 2], [0, Math.PI / 4, 0]);
  } else if (laid === 'boards') {
    for (let i = 0; i < room / T; i++) for (let j = -1; j < deep / 2.3; j++) k.box(T - 0.018, 0.02, 2.28, tile(i, j + 1), [west + (i + 0.5) * T, -0.02, (j + 0.5) * 2.3 + ((i * 7) % 5) * 0.46]);
  } else for (let i = 0; i < room / T; i++)
    for (let j = 0; j < deep / T; j++) {
      const w = Math.min(T, room - i * T);
      k.box(w - 0.02, 0.02, T - 0.02, tile(i, j), [west + i * T + w / 2, -0.02, (j + 0.5) * T]);
    }
  k.sheet(room, top, wall, [middle, top / 2, -0.07]);
  for (const [x, turn] of [[west + 0.05, 1], [east - 0.05, -1]] as const) k.sheet(deep, top, side, [x, top / 2, deep / 2], [0, (turn * Math.PI) / 2, 0]);
  if (trim) {
    k.box(room, 0.16, 0.05, trim, [middle, 0, -0.045]);
    k.box(room, 0.03, 0.07, trim, [middle, 0.16, -0.045]);
    k.box(room, 0.1, 0.1, trim, [middle, top - 0.1, -0.03]);
  }
  k.box(room, 0.05, deep, ceiling, [middle, top, deep / 2]);
  if (lamps) for (const z of [1.2, 4.4]) k.box(1.5, 0.03, 0.5, lamps, [middle, top - 0.05, z], undefined, 1.4);
}

/** A picture on the back wall: a frame, paper, and two or three plain shapes. */
export function picture(k: PropKit, x: number, y: number, w: number, h: number, frame: string, paper: string, shapes: [dx: number, dy: number, w: number, h: number, color: string][] = [], z = -0.05) {
  k.box(w + 0.07, h + 0.07, 0.03, frame, [x, y - 0.035, z]);
  k.box(w, h, 0.012, paper, [x, y, z + 0.02]);
  for (const [dx, dy, sw, sh, color] of shapes) k.box(w * sw, h * sh, 0.01, color, [x + dx * w, y + dy * h, z + 0.03]);
}

/** A round of something with its face to the room, `at` the middle of its back. */
export function disc(k: PropKit, r: number, h: number, color: string, at: V3, seg = 18, glow = 0) {
  k.add(new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2), color, [at[0], at[1], at[2] + h / 2], undefined, glow);
}
/** A cut-out, `depth` thick, with its edges taken off, its back at z = 0. */
export function cut(points: readonly (readonly [number, number])[], depth: number, edge = 0.01) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - edge * 2), bevelEnabled: edge > 0, bevelThickness: edge, bevelSize: edge * 0.8, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, edge);
}
/** A bent rod through these points. */
export function rod(points: readonly V3[], r: number, smooth = 0.4, closed = false, around = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', smooth);
  return new THREE.TubeGeometry(curve, points.length * 5, r, around, closed);
}
/** What a room is made of, ready to draw. `solid` throws shadows; `calm` does not. */
export function made(solid: RoomKit, calm: RoomKit) {
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
}
/** Both side walls, one after the other: `draw` works along the wall, `at(d)` is d metres out from the back one, and +z is into the room. */
export function sides(k: PropKit, { west, east }: Pick<Size, 'west' | 'east'>, draw: (at: (d: number) => number, left: boolean) => void) {
  for (const left of [true, false]) {
    k.at(left ? west + 0.05 : east - 0.05, 0, 0, left ? Math.PI / 2 : -Math.PI / 2);
    draw((d) => (left ? -d : d), left);
  }
  k.at(0, 0, 0);
}

/** Letters three by five, a number a row, the left square worth four. */
const FONT: Record<string, readonly number[]> = {
  A: [2, 5, 7, 5, 5], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5],
  O: [2, 5, 5, 5, 2], P: [6, 5, 6, 4, 4], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2], B: [6, 5, 6, 5, 6], V: [5, 5, 5, 5, 2],
  '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 3, 1, 7], '4': [5, 5, 7, 1, 1], '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 1, 2, 2], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 7], ' ': [0, 0, 0, 0, 0],
};
/** A word in square dots, `u` across each, its middle at (x, y): where they go. */
export function dots(word: string, x: number, y: number, u: number): [x: number, y: number][] {
  const from = x - ((word.length * 4 - 1) / 2) * u;
  return [...word].flatMap((ch, n) => FONT[ch]!.flatMap((row, r) => [0, 1, 2].filter((c) => row & (4 >> c)).map((c): [number, number] => [from + (n * 4 + c + 0.5) * u, y + (2 - r) * u])));
}

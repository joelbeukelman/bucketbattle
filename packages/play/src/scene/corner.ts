import type { WorldLayout } from '@bb/world';
import { onKerb } from '../battle/kerb';
import { stageSpot } from '../battle/stage-layout';
import type { PlacedEncounter } from '../play-world';

/**
 * A drummer's corner, and what grows there as their battles are won (ADR-0009): paint on the ground, people, lights.
 * Places are found, not placed by hand, so any map the editor makes works. They lie behind and beside the drummers as the camera sees them,
 * so nobody ever stands between you and a battle.
 */
export interface Corner {
  /** Middle of the stage, in city metres. */
  x: number;
  z: number;
  /** Where people can stand, best places first. */
  spots: [number, number][];
  /** Two or three poles with lights strung between them, left to right; empty where there is no room. */
  poles: [number, number][];
}

/** Across, and towards the camera, in metres from the middle of the stage. */
const PLACES: [number, number][] = [
  [-3.6, -2.3], [0.9, -3.1], [3.7, -1.9], [-1.5, -3.6], [-5, -0.5], [5, -0.1], [2.6, -4.2], [-3.4, -4.4], [5.6, -2.9], [-5.8, -2.7], [0.4, -5], [6.6, -1], [-6.8, -0.9], [4.4, -5], [-5.2, -5.2], [7.2, -3.6],
  // On a narrow pavement there is only room further along.
  ...[4.8, 6, 7.2, 8.4, 9.6, 10.8, 12].flatMap((side) => [-1.8, -0.7, 0.4, 1.6].flatMap((near): [number, number][] => (near > 0 && side < 5 + near ? [] : [[side, near], [-side, near]]))),
  // Streets run at 45 degrees to the camera, so along the pavement is also towards it. Battles leave these out.
  ...[4, 5, 6.2, 7.4].flatMap((far): [number, number][] => [[far, far - 0.3], [-far, far - 0.3], [far, far - 1.4], [-far, far - 1.4]]),
];
/** Pairs of poles, widest and furthest back first. */
const POLES: [number, number][] = [[-6.2, -4.6], [-6.2, -3], [-4.8, -4.6], [-4.8, -2.8], [-6.4, -1.2], [-4.6, -1.2]];

/** Room for one person, at the size people are drawn in the city. */
const BODY = 0.75;
export const CROWD = 7;
/** How many of the last places are for whoever follows you about. */
export const FOLLOWERS = 5;

export function cornerOf(layout: WorldLayout, e: Pick<PlacedEncounter, 'at' | 'battleView'>): Corner {
  const { x, z, yaw } = stageSpot(e);
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const place = ([side, near]: [number, number]): [number, number] => [x + cos * side + sin * near, z - sin * side + cos * near];
  const free = ([px, pz]: [number, number], room: number) => onKerb(layout, px, pz) && !layout.colliders.some((r) => px > r.x - room && px < r.x + r.w + room && pz > r.z - room && pz < r.z + r.d + room);
  const spots: [number, number][] = [];
  for (const p of PLACES) {
    const at = place(p);
    if (free(at, BODY) && Math.hypot(at[0] - e.at[0], at[1] - e.at[1]) > 2.2 && spots.every((s) => Math.hypot(at[0] - s[0], at[1] - s[1]) > 1.4)) spots.push(at);
  }
  /** A string must not run through a building. */
  const clear = (a: [number, number], b: [number, number]) => [0.2, 0.4, 0.6, 0.8].every((k) => !layout.blocks.some((bl) => bl.lots.some(({ kind, rect: r }) => {
    const [px, pz] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    return kind === 'building' && px > r.x && px < r.x + r.w && pz > r.z && pz < r.z + r.d;
  })));
  const left = POLES.map(place).filter((p) => free(p, 0.3));
  const right = POLES.map(([s, n]) => place([-s, n])).filter((p) => free(p, 0.3));
  const pairs = left.flatMap((l, i) => right.map((r, j) => ({ l, r, cost: i + j }))).filter(({ l, r }) => clear(l, r)).sort((a, b) => a.cost - b.cost);
  return { x, z, spots, poles: pairs[0] ? [pairs[0].l, pairs[0].r] : [] };
}

/** Whether someone here would stand in front of a battle. */
export function inFront({ x, z, yaw }: { x: number; z: number; yaw: number }, px: number, pz: number) {
  return (px - x) * Math.sin(yaw) + (pz - z) * Math.cos(yaw) > 1.7;
}
/** How far a corner has woken up, 0 to 1: the share of the battles there that are won. */
export const wakeOf = (e: Pick<PlacedEncounter, 'songs'>, tiers: number, won: ReadonlySet<string>) => e.songs.filter((s) => won.has(s.id)).length / tiers;
/** Places left for whoever came with you. */
export const spareSpots = (corner: Corner, wake: number, stage: { x: number; z: number; yaw: number }) => corner.spots.slice(crowdAt(wake)).filter(([x, z]) => !inFront(stage, x, z));
/** Everybody who hears you busk: the people of the corner, and your followers as far as there is room. */
export const listenersAt = (corner: Corner, wake: number, followers: number, stage: { x: number; z: number; yaw: number }) =>
  Math.min(crowdAt(wake), corner.spots.length) + Math.min(followers, FOLLOWERS, spareSpots(corner, wake, stage).length);
/** People on a corner that far along. The first two come after the first win. */
export const crowdAt = (wake: number) => (wake > 0 ? Math.max(2, Math.round(wake * CROWD)) : 0);

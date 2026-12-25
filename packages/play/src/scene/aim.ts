import * as THREE from 'three';
import type { Wall } from './views';

/** Metres one tap can send you, down on the street. */
export const FARTHEST = 32;
/** How near a tap has to pass to somebody to mean them, in metres. */
const NEAR_THEM = 1.1;
/** Where to stop in front of them, as a share of the ring around them. */
const UP_TO = 0.6;

export interface Somebody {
  at: readonly [number, number];
  radius: number;
}
export interface AimOptions<T extends Somebody = Somebody> {
  /** You. */
  from: { x: number; z: number };
  walls: readonly Wall[];
  people: readonly T[];
  /** Seen from above: any distance goes, and near you buildings are cut away, so there a tap goes through them. */
  above?: { cutaway: number };
}

/** Where to stop in front of somebody, coming from a place. */
export function upTo([x, z]: readonly [number, number], p: Somebody): [number, number] {
  const k = Math.min(1, (p.radius * UP_TO) / Math.max(1e-3, Math.hypot(x - p.at[0], z - p.at[1])));
  return [p.at[0] + (x - p.at[0]) * k, p.at[1] + (z - p.at[1]) * k];
}

const hit = new THREE.Vector3();
const box = new THREE.Box3();
const [feet, head] = [new THREE.Vector3(), new THREE.Vector3()];

/** Where a tap means you to go. */
export const aim = (ray: THREE.Ray, options: AimOptions) => pick(ray, options).at;

/** Where a tap means you to go, and who it is on. There is always somewhere: a wall sends you up to it, and the sky that way. */
export function pick<T extends Somebody>(ray: THREE.Ray, { from, walls, people, above }: AimOptions<T>): { at: [x: number, z: number]; who?: T } {
  // The ground, or as far as you can see.
  const t = ray.direction.y < -1e-4 ? -ray.origin.y / ray.direction.y : Infinity;
  let reach = t;
  let x: number;
  let z: number;
  if (t < Infinity) {
    x = ray.origin.x + ray.direction.x * t;
    z = ray.origin.z + ray.direction.z * t;
  } else {
    const flat = Math.hypot(ray.direction.x, ray.direction.z) || 1;
    x = from.x + (ray.direction.x / flat) * FARTHEST;
    z = from.z + (ray.direction.z / flat) * FARTHEST;
  }
  if (!above || Math.hypot(x - from.x, z - from.z) > above.cutaway)
    for (const w of walls) {
      box.min.set(w.x, 0, w.z);
      box.max.set(w.x + w.w, w.height, w.z + w.d);
      if (!ray.intersectBox(box, hit)) continue;
      const far = hit.distanceTo(ray.origin);
      if (far < reach) [reach, x, z] = [far, hit.x, hit.z];
    }
  let who: T | undefined;
  for (const p of people) {
    feet.set(p.at[0], 0, p.at[1]);
    head.set(p.at[0], 2.4, p.at[1]);
    if (ray.distanceSqToSegment(feet, head, hit) > NEAR_THEM ** 2 || hit.distanceTo(ray.origin) > reach + 3) continue;
    const away = Math.hypot(from.x - p.at[0], from.z - p.at[1]);
    // Already there.
    if (away <= p.radius) {
      who = p;
      continue;
    }
    return { at: upTo([from.x, from.z], p), who: p };
  }
  if (above) return { at: [x, z], who };
  // Near the horizon a tap lands streets away: walk that way, but not all day.
  const k = Math.min(1, FARTHEST / Math.max(1e-3, Math.hypot(x - from.x, z - from.z)));
  return { at: [from.x + (x - from.x) * k, from.z + (z - from.z) * k], who };
}

import * as THREE from 'three';
import type { Rect } from '@bb/world';
import type { CameraPose } from '../battle/transition';

/**
 * How you look at the street while walking (W5).
 * - `city`: the miniature from above, always the same way up.
 * - `bird`: just above and behind you, turning with you.
 * - `eyes`: through your own eyes.
 */
export type View = 'city' | 'bird' | 'eyes';
export const VIEWS: View[] = ['city', 'bird', 'eyes'];
export const VIEW_NAMES: Record<View, string> = { city: 'City view', bird: "Bird's-eye view", eyes: 'First person' };
/** The same, short enough for three side by side. */
export const VIEW_LABELS: Record<View, string> = { city: 'City', bird: 'Bird’s eye', eyes: 'First person' };
export const nextView = (v: View) => VIEWS[(VIEWS.indexOf(v) + 1) % VIEWS.length]!;
export const isView = (v: unknown): v is View => VIEWS.includes(v as View);

/** Which way the city view looks. Maps are drawn this way up in every view. */
export const CITY_YAW = Math.PI / 4;

/** Up and down in radians: positive looks down. Field of view is for wide and for tall screens. */
export const BIRD = { pitch: 0.52, least: 0.2, most: 1.15, distance: 9.5, near: 5, far: 20, over: 0.5, fov: [48, 60] } as const;
export const EYES = { pitch: 0.03, least: -0.7, most: 0.9, fov: [62, 74] } as const;

/** Down on the street the haze is closer. It hides the edge of the map, and nothing past it is drawn. */
export const STREET_HAZE = { near: 40, far: 175 };

const back = new THREE.Vector3();
/** `yaw` is where the camera stands as seen from you, as in the city view: walking "up" goes the other way. */
const behind = (yaw: number, pitch: number) => back.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

export interface Stand {
  x: number;
  /** Height of the ground, and of your eyes above it. */
  ground: number;
  eye: number;
  z: number;
}

export function birdPose(at: Stand, yaw: number, pitch: number, distance: number, tall: boolean, out: CameraPose): CameraPose {
  out.target.set(at.x, at.ground + at.eye + BIRD.over, at.z);
  out.position.copy(behind(yaw, pitch)).multiplyScalar(distance).add(out.target);
  out.fov = BIRD.fov[tall ? 1 : 0];
  return out;
}

export function eyesPose(at: Stand, yaw: number, pitch: number, tall: boolean, out: CameraPose): CameraPose {
  out.position.set(at.x, at.ground + at.eye, at.z);
  out.target.copy(behind(yaw, pitch)).multiplyScalar(-4).add(out.position);
  out.fov = EYES.fov[tall ? 1 : 0];
  return out;
}

export interface Wall extends Rect {
  height: number;
}
/** Metres kept between the camera and a wall: cornices and signs stick out. */
const MARGIN = 0.5;

/** How much of the way from `from` to `to` is free of buildings, 0 to 1. */
export function freeWay(from: THREE.Vector3, to: THREE.Vector3, walls: readonly Wall[]): number {
  let free = 1;
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  for (const w of walls) {
    let enter = 0;
    let leave = 1;
    for (const [o, d, lo, hi] of [
      [from.x, dx, w.x - MARGIN, w.x + w.w + MARGIN],
      [from.z, dz, w.z - MARGIN, w.z + w.d + MARGIN],
      [from.y, dy, -1, w.height + 1.2],
    ] as const) {
      if (Math.abs(d) < 1e-6) {
        if (o < lo || o > hi) leave = -1;
        continue;
      }
      const [a, b] = [(lo - o) / d, (hi - o) / d];
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    // Pressed against the wall yourself: only turn away from it when the camera would go in deeper.
    if (enter < leave) free = Math.min(free, enter);
  }
  return free;
}

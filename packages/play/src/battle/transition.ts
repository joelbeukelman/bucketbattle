import * as THREE from 'three';
import { create } from 'zustand';

/**
 * The way into a battle is one unbroken camera move across two canvases (ADR-0007):
 *
 *   street ──zoom──▶ side by side ──pov──▶ first person
 *
 * Both canvases draw the same city in the same coordinates, so while they share this camera path the stage can
 * dissolve in over the street mid-flight. `cut` holds the progress; it lives outside React and is read every frame.
 */
export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}
export const cameraPose = (): CameraPose => ({ position: new THREE.Vector3(0, 0, 1), target: new THREE.Vector3(), fov: 30 });

export const cut = {
  /** 0 = on the street, 1 = side by side. */
  zoom: 0,
  zoomTo: 0 as 0 | 1,
  /** 0 = side by side, 1 = through the player's eyes. */
  pov: 0,
  povTo: 0 as 0 | 1,
  /** The stage has drawn its first frames. The flight waits for it, so a slow phone hitches before the move, not in it. */
  ready: false,
  /** Both ends of the flight, written by the two cameras. */
  street: cameraPose(),
  stage: cameraPose(),
  /** What fades in over the street. */
  cover: null as HTMLElement | null,
  /** Dev tools only: arrive at once. */
  skip: false,
  /** Dev tools only: hold still, and let the tool step time. */
  held: false,
};

/** Seconds each move takes. Coming back is quicker than going in. */
const TIME = { zoomIn: 1.6, zoomOut: 1.3, povIn: 3, povOut: 2.1, reduced: 0.35 };
/** Leaving from first person: how far to step back beside them before the camera rises. */
const STEP_BACK = 0.35;
/** Part of the flight in which the stage dissolves in: mid-move, where the change of models is hardest to see. */
export const DISSOLVE = [0.4, 0.62] as const;
/** The card may come up while the camera is still settling. */
const SETTLED = 0.9;

export type View = 'street' | 'flight' | 'face' | 'between' | 'pov';
interface CutState {
  view: View;
  /** Whether the street still needs drawing. */
  street: boolean;
  leaving: boolean;
}
/** The few moments React cares about. */
export const useCut = create<CutState>(() => ({ view: 'street', street: true, leaving: false }));

const publish = () => {
  const leaving = cut.zoomTo === 0 && cut.zoom > 0;
  const view: View = cut.zoom === 0 ? 'street' : leaving || cut.zoom < SETTLED ? 'flight' : cut.pov === 1 ? 'pov' : cut.pov === 0 && cut.povTo === 0 ? 'face' : 'between';
  const street = cut.zoomTo === 0 || cut.zoom < DISSOLVE[1];
  const s = useCut.getState();
  if (s.view !== view || s.street !== street || s.leaving !== leaving) useCut.setState({ view, street, leaving });
};

export function resetCut() {
  Object.assign(cut, { zoom: 0, zoomTo: 0, pov: 0, povTo: 0, ready: false });
  publish();
}
export function flyToFace() {
  Object.assign(cut, { zoomTo: 1, povTo: 0 });
  publish();
}
export function flyToPov(on: boolean) {
  cut.povTo = on ? 1 : 0;
  publish();
}
export function flyHome() {
  Object.assign(cut, { zoomTo: 0, povTo: 0 });
  publish();
}

const reducedQuery = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => !!reducedQuery?.matches;

const towards = (v: number, to: number, step: number) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

/** Advance by `dt` seconds; `least` is how long the way in must take, so nobody has to run. Long frames are cut short, so a hitch pauses the move instead of skipping part of it. */
export function stepCut(dt: number, least = 0) {
  const t = Math.min(dt, 0.05);
  const slow = reducedMotion();
  if (cut.zoomTo === 1 ? cut.ready : cut.pov <= STEP_BACK || slow || cut.skip) cut.zoom = cut.skip ? cut.zoomTo : towards(cut.zoom, cut.zoomTo, t / (slow ? TIME.reduced : cut.zoomTo ? Math.max(TIME.zoomIn, least) : TIME.zoomOut));
  // First person starts from the finished side-by-side view.
  if (cut.povTo === 0 || cut.zoom > SETTLED) cut.pov = cut.skip ? cut.povTo : towards(cut.pov, cut.povTo, t / (slow ? TIME.reduced : cut.povTo ? TIME.povIn : TIME.povOut));
  if (cut.cover) cut.cover.style.opacity = String(ramp(cut.zoom, DISSOLVE[0], DISSOLVE[1]));
  publish();
}

/** 0 → 1 between two points, starting and stopping gently (no jolt in speed or acceleration). */
export const ramp = (v: number, from = 0, to = 1) => THREE.MathUtils.smootherstep(v, from, to);
export const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

const offset = new THREE.Vector3();
const orbit = (p: CameraPose) => {
  offset.subVectors(p.position, p.target);
  const distance = offset.length();
  return { distance, pitch: Math.asin(offset.y / distance), yaw: Math.atan2(offset.x, offset.z) };
};

/**
 * A push-in from `a` to `b`: keeps its heading (both ends look the same way unless `battleView` says otherwise), closes the
 * distance at a steady apparent speed, and stays high until late so it comes down in front of the buildings.
 */
export function crane(a: CameraPose, b: CameraPose, k: number, out: CameraPose): CameraPose {
  const e = ramp(k);
  const from = orbit(a);
  const to = orbit(b);
  const distance = from.distance * (to.distance / from.distance) ** e;
  const pitch = THREE.MathUtils.lerp(from.pitch, to.pitch, e ** 1.7);
  const yaw = turnTo(from.yaw, to.yaw, e);
  out.target.lerpVectors(a.target, b.target, e);
  out.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(out.target);
  out.fov = THREE.MathUtils.lerp(a.fov, b.fov, e);
  return out;
}

/** Point a camera. The projection only changes when it has to. */
export function aimCamera(camera: THREE.Camera, { position, target, fov }: CameraPose) {
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.copy(position);
  cam.lookAt(target);
  if (Math.abs(cam.fov - fov) > 1e-3) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

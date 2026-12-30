import * as THREE from 'three';
import type { WorldLayout } from '@bb/world';
import type { PlacedEncounter } from '../play-world';
import { live } from '../store';
import { audio } from '../sound';
import { SPREAD, stageSpot, STAGE_SCALE, type StageSpot } from './stage-layout';
import { cut, reducedMotion, stepCut, turnTo } from './transition';

/**
 * What carries you from one view to the next is the player walking there (user decision, ADR-0007): beside the
 * musician for the side-by-side view, then round to face them for first person. This moves `live.player` itself, and
 * both canvases draw that, so it is one walk however many scenes it is seen in. The musician never moves.
 */
export const gait = { phase: 0, amount: 0, /** 0 walking, 1 running. */ run: 0, /** What is underfoot, for the sound of each step; the street keeps it up to date. */ ground: 'hard' as 'hard' | 'soft' };

/** Metres per two steps: matches the leg swing, so feet don't skate. */
export const STRIDE = 2;
/** Where the player stands in stage units, and which way they face. */
export const BESIDE = { x: SPREAD, z: 0, turn: -0.42 };
export const OPPOSITE = { x: -SPREAD + 0.03, z: 4.4, turn: Math.PI };
/** Average pace in m/s: an easy version of the street's 5.5. */
const PACE = 3.6;
/** Share of the move to first person spent walking; the rest is the camera catching up. */
const WALK = 0.62;
/** Metres kept from the musician when walking round them. */
const CLEAR = 1.5;

const toBeside = new THREE.QuadraticBezierCurve(new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2());
const toOpposite = new THREE.QuadraticBezierCurve(new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2());
const at = new THREE.Vector2();
let spot: StageSpot | null = null;
/** How far along the first walk, 0 to 1, and how long it takes. */
let along = 1;
let seconds = 1;
/** Street performing: once there, turn round to face the crowd (ADR-0023). */
let crowdward = false;

const toCity = (s: StageSpot, x: number, z: number, out: THREE.Vector2) =>
  out.set(s.x + STAGE_SCALE * (x * Math.cos(s.yaw) + z * Math.sin(s.yaw)), s.z + STAGE_SCALE * (z * Math.cos(s.yaw) - x * Math.sin(s.yaw)));

/** Plan both walks from where the player stands now. `crowd`: a street performance, where you end up facing the people listening. */
export function planWalk(encounter: Pick<PlacedEncounter, 'at' | 'battleView'>, crowd = false) {
  spot = stageSpot(encounter);
  crowdward = crowd;
  toBeside.v0.set(live.player.x, live.player.z);
  toCity(spot, BESIDE.x, BESIDE.z, toBeside.v2);
  toBeside.v1.addVectors(toBeside.v0, toBeside.v2).multiplyScalar(0.5);
  // Bow the path towards the camera until it goes round the musician, not through them.
  const [mx, mz] = encounter.at;
  const near = () => {
    let d = Infinity;
    for (let i = 0; i <= 12; i++) {
      toBeside.getPoint(i / 12, at);
      // They may already stand closer than that to begin with.
      if (at.distanceTo(toBeside.v0) > 0.6) d = Math.min(d, Math.hypot(at.x - mx, at.y - mz));
    }
    return d;
  };
  for (let i = 0; i < 12 && near() < CLEAR; i++) toBeside.v1.add(at.set(Math.sin(spot.yaw), Math.cos(spot.yaw)).multiplyScalar(0.6));
  toBeside.updateArcLengths();
  seconds = THREE.MathUtils.clamp(toBeside.getLength() / PACE, 0.5, 2.2);
  along = 0;

  toOpposite.v0.copy(toBeside.v2);
  toCity(spot, BESIDE.x - 0.1, 3.4, toOpposite.v1);
  toCity(spot, OPPOSITE.x, OPPOSITE.z, toOpposite.v2);
  toOpposite.updateArcLengths();
}

/** Whether you stand beside the musician. */
export const beside = () => along >= 1;
/** On its own: for a busk, where the camera stays on the street. */
export function stepWalk(dt: number) {
  if (!spot || dt <= 0) return;
  const p = live.player;
  const instant = cut.skip || reducedMotion();
  along = instant ? 1 : Math.min(1, along + dt / seconds);
  if (cut.pov > 0) toOpposite.getPointAt(instant ? Math.round(cut.pov) : THREE.MathUtils.smoothstep(cut.pov, 0, WALK), at);
  else toBeside.getPointAt(THREE.MathUtils.smoothstep(along, 0, 1), at);

  const [dx, dz] = [at.x - p.x, at.y - p.z];
  const moved = Math.hypot(dx, dz);
  p.x = at.x;
  p.z = at.y;
  // Look where you're going; when you get there, turn to where you should face.
  const walking = moved / dt > 0.9 && !instant;
  const want = walking ? Math.atan2(dx, dz) : spot.yaw + (cut.pov > 0.5 ? OPPOSITE.turn : crowdward ? Math.PI : BESIDE.turn);
  const gap = Math.abs(turnTo(0, want - p.heading, 1));
  p.heading = turnTo(p.heading, want, instant ? 1 : 1 - Math.exp(-dt * 8));
  gait.run *= Math.exp(-dt * 6);
  if (instant) return void (gait.amount = 0);
  // Turning on the spot takes small steps too.
  const turning = !walking && gap > 0.35;
  const before = Math.floor(gait.phase * 2);
  gait.phase += moved / STRIDE + (turning ? dt * 1.3 : 0);
  if (Math.floor(gait.phase * 2) !== before) audio.footstep(gait.ground);
  gait.amount += ((walking ? 1 : turning ? 0.4 : 0) - gait.amount) * (1 - Math.exp(-dt * 12));
}

/** Advance the camera and the walk together. */
export function stepBattle(dt: number) {
  const t = Math.min(dt, 0.05);
  stepCut(t, seconds + 0.25);
  // Sets off at once: the camera follows as soon as the stage is drawn.
  stepWalk(t);
}

/** Whether a spot is on a raised block, not the road. */
export const onKerb = (layout: WorldLayout, x: number, z: number) => layout.blocks.some(({ outer: r }) => x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d);


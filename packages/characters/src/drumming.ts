import * as THREE from 'three';
import { shoulderAt, solveArm } from './arms';
import type { Dims, Rig } from './rig';

/** Where each stick tip lands, in character space. */
export type Strikes = Record<'Left' | 'Right', THREE.Vector3>;
/** Bone rotations with the stick on the drum (`down`) and raised (`up`). */
export interface DrumKeys {
  down: THREE.Quaternion;
  up: THREE.Quaternion;
}

/** Sticks run along the hand's -Y. `reach` is wrist → tip. */
export const stickSize = (d: Dims) => {
  const start = d.hand * 0.2;
  const length = d.H * 0.24;
  return { start, length, reach: start + length };
};

/**
 * Solve arm rotations so the stick tips land on the drum, whatever the body proportions or
 * instrument height, and store them on the arm bones for `applyPose` to blend. Runs once per build.
 */
export function solveDrumming(rig: Rig, d: Dims, strikes: Strikes) {
  const { reach } = stickSize(d);
  for (const side of ['Left', 'Right'] as const) {
    const sx = side === 'Left' ? 1 : -1;
    const shoulder = shoulderAt(d, sx);
    // Elbows hang behind the hands. Pushed out to the sides they look like jug handles.
    const elbow = new THREE.Vector3(sx * 0.32, -0.3, -1);
    const tip = strikes[side];

    // Wrists sit a bit outside the shoulders, so the sticks angle in towards the drum.
    const across = THREE.MathUtils.clamp(sx * d.shoulderX * 1.25 - tip.x, -reach * 0.6, reach * 0.6);
    const wristFor = (pitch: number) => {
      const flat = reach * Math.cos(pitch);
      const x = THREE.MathUtils.clamp(across, -flat, flat);
      return new THREE.Vector3(tip.x + x, tip.y + reach * Math.sin(pitch), tip.z - Math.sqrt(flat * flat - x * x));
    };
    // Pick the stick angle that leaves a relaxed elbow and keeps the wrist in front of the body.
    let wrist = wristFor(0.3);
    let pitch = 0.3;
    let best = Infinity;
    for (let p = 0.3; p <= 1.45; p += 0.05) {
      const w = wristFor(p);
      const stretch = w.distanceTo(shoulder) / (d.upperArm + d.foreArm);
      const cost = Math.abs(stretch - 0.8) * 2 + Math.max(0, stretch - 0.98) * 20 + Math.max(0, d.torsoD * 0.5 - w.z) * (4 / d.H) + p * 0.3;
      if (cost < best) [best, wrist, pitch] = [cost, w, p];
    }
    const down = solveArm(shoulder, wrist, d, elbow, (w) => tip.clone().sub(w).normalize());

    // Raised: the whole forearm comes up and out, and the stick tilts back around the wrist.
    const dir = tip.clone().sub(wrist).normalize();
    const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    const lifted = pitch - 1.2;
    const upDir = flat.multiplyScalar(Math.cos(lifted)).setY(-Math.sin(lifted));
    const up = solveArm(shoulder, wrist.clone().add(new THREE.Vector3(sx * d.H * 0.02, d.H * 0.1, -d.H * 0.012)), d, elbow, () => upDir);

    (['Arm', 'ForeArm', 'Hand'] as const).forEach((part, i) => {
      rig[`${side}${part}`].userData.drum = { down: down[i]!, up: up[i]! } satisfies DrumKeys;
    });
  }
}

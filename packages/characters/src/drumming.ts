import * as THREE from 'three';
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

const DOWN = new THREE.Vector3(0, -1, 0);

/**
 * Solve arm rotations so the stick tips land on the drum, whatever the body proportions or
 * instrument height, and store them on the arm bones for `applyPose` to blend. Runs once per build.
 */
export function solveDrumming(rig: Rig, d: Dims, strikes: Strikes) {
  const { reach } = stickSize(d);
  for (const side of ['Left', 'Right'] as const) {
    const sx = side === 'Left' ? 1 : -1;
    const shoulder = new THREE.Vector3(sx * d.shoulderX, d.shoulderY - d.armR * 1.3, 0);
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
    const down = solveArm(shoulder, wrist, d, sx, (w) => tip.clone().sub(w).normalize());

    // Raised: the whole forearm comes up and out, and the stick tilts back around the wrist.
    const dir = tip.clone().sub(wrist).normalize();
    const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    const lifted = pitch - 1.05;
    const upDir = flat.multiplyScalar(Math.cos(lifted)).setY(-Math.sin(lifted));
    const up = solveArm(shoulder, wrist.clone().add(new THREE.Vector3(sx * d.H * 0.014, d.H * 0.07, -d.H * 0.01)), d, sx, () => upDir);

    (['Arm', 'ForeArm', 'Hand'] as const).forEach((part, i) => {
      rig[`${side}${part}`].userData.drum = { down: down[i]!, up: up[i]! } satisfies DrumKeys;
    });
  }
}

/** Two-bone IK, elbow pointing back and out. Returns local arm, forearm and hand rotations. */
function solveArm(shoulder: THREE.Vector3, wrist: THREE.Vector3, d: Dims, sx: number, aim: (wrist: THREE.Vector3) => THREE.Vector3) {
  const a = d.upperArm;
  const b = d.foreArm;
  const to = wrist.clone().sub(shoulder);
  const dist = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  to.normalize();
  const bend = Math.acos(THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1));
  const pole = new THREE.Vector3(sx * 0.6, -0.3, -1);
  pole.addScaledVector(to, -pole.dot(to)).normalize();
  const upperDir = to.clone().multiplyScalar(Math.cos(bend)).addScaledVector(pole, Math.sin(bend));
  const elbow = shoulder.clone().addScaledVector(upperDir, a);
  const reached = shoulder.clone().addScaledVector(to, dist);
  const arm = new THREE.Quaternion().setFromUnitVectors(DOWN, upperDir);
  const fore = new THREE.Quaternion().setFromUnitVectors(DOWN, reached.clone().sub(elbow).normalize());
  const hand = new THREE.Quaternion().setFromUnitVectors(DOWN, aim(reached));
  return [arm, arm.clone().invert().multiply(fore), fore.clone().invert().multiply(hand)];
}

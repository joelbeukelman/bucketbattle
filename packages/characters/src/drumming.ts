import * as THREE from 'three';
import { shoulderAt, solveArm } from './arms';
import type { Dims, Rig } from './rig';
import { rng } from './geometry';
import { createQuirks, type DrumKeys, type Style } from './strokes';

/** Where each stick tip lands, in character space. */
export type Strikes = Record<'Left' | 'Right', THREE.Vector3>;
/** How far up the wrist alone tips the stick, in radians above level. */
const WRIST = 1.45;

/** Sticks run along the hand's -Y. `reach` is wrist → tip. */
export const stickSize = (d: Dims) => {
  const start = d.hand * 0.2;
  const length = d.H * 0.24;
  return { start, length, reach: start + length };
};

/**
 * Solve arm rotations so the stick tips land on the drum, whatever the body proportions or
 * instrument height, and store them on the arm bones for `playSticks` to swing between. Runs once per build.
 */
export function solveDrumming(rig: Rig, d: Dims, strikes: Strikes, style: Style, seed: string) {
  rig.LeftArm.userData.quirks = createQuirks(rng(`${seed} sticks`));
  rig.LeftArm.userData.style = style;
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
    let best = Infinity;
    for (let p = 0.3; p <= 1.45; p += 0.05) {
      const w = wristFor(p);
      const stretch = w.distanceTo(shoulder) / (d.upperArm + d.foreArm);
      const cost = Math.abs(stretch - 0.8) * 2 + Math.max(0, stretch - 0.98) * 20 + Math.max(0, d.torsoD * 0.5 - w.z) * (4 / d.H) + p * 0.3;
      if (cost < best) [best, wrist] = [cost, w];
    }
    const down = solveArm(shoulder, wrist, d, elbow, (w) => tip.clone().sub(w).normalize());

    // The top of an accent, in this player's own style.
    const dir = tip.clone().sub(wrist).setY(0).normalize();
    const upDir = dir.multiplyScalar(Math.cos(style.tilt)).setY(Math.sin(style.tilt));
    const [out, rise, ahead] = style.raise;
    const top = wrist.clone().add(new THREE.Vector3(sx * out, rise, ahead).multiplyScalar(d.H));
    const high = solveArm(shoulder, top, d, new THREE.Vector3(sx * style.elbow, -0.5, -0.8), () => upDir);
    // On the way there the wrist does the work: the stick flips up while the arm has hardly moved. A plain hit gets little further than this.
    const level = tip.clone().sub(wrist).setY(0).normalize();
    const above = wrist.clone().add(new THREE.Vector3(sx * out * 0.15, rise * 0.2, 0).multiplyScalar(d.H));
    const lift = solveArm(shoulder, above, d, new THREE.Vector3(sx * (0.32 + style.elbow) * 0.5, -0.4, -0.9), () => level.clone().multiplyScalar(Math.cos(WRIST)).setY(Math.sin(WRIST)));

    (['Arm', 'ForeArm', 'Hand'] as const).forEach((part, i) => {
      rig[`${side}${part}`].userData.drum = { down: down[i]!, lift: lift[i]!, high: high[i]! } satisfies DrumKeys;
    });
  }
}

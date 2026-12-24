import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import { ringAt } from './geometry';
import type { Dims, Rig } from './rig';

export const SIDES = [['Left', 1], ['Right', -1]] as const;
const PARTS = ['Arm', 'ForeArm', 'Hand'] as const;
const DOWN = new THREE.Vector3(0, -1, 0);

/** Arm rotations solved once per build from the character's own proportions, kept on each arm bone. */
export interface ArmKeys {
  /** Hanging: what walking swings from. */
  loose: THREE.Quaternion;
  /** Standing about, in the character's own way (`stance`). */
  stance: THREE.Quaternion;
  /** Sticks in hand, between turns. */
  rest: THREE.Quaternion;
}

/** Two-bone IK. `pole` is where the elbow points, `aim` where the hand (or its stick) does. Returns local arm, forearm and hand rotations. */
export function solveArm(shoulder: THREE.Vector3, wrist: THREE.Vector3, d: Dims, pole: THREE.Vector3, aim: (wrist: THREE.Vector3) => THREE.Vector3) {
  const a = d.upperArm;
  const b = d.foreArm;
  const to = wrist.clone().sub(shoulder);
  const dist = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  to.normalize();
  const bend = Math.acos(THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1));
  const out = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
  const upperDir = to.clone().multiplyScalar(Math.cos(bend)).addScaledVector(out, Math.sin(bend));
  const elbow = shoulder.clone().addScaledVector(upperDir, a);
  const reached = shoulder.clone().addScaledVector(to, dist);
  const arm = new THREE.Quaternion().setFromUnitVectors(DOWN, upperDir);
  const fore = new THREE.Quaternion().setFromUnitVectors(DOWN, reached.clone().sub(elbow).normalize());
  const hand = new THREE.Quaternion().setFromUnitVectors(DOWN, aim(reached));
  return [arm, arm.clone().invert().multiply(fore), fore.clone().invert().multiply(hand)] as const;
}

export const shoulderAt = (d: Dims, sx: number) => new THREE.Vector3(sx * d.shoulderX, d.shoulderY - d.armR * 1.3, 0);

/** Where a hand goes, on the character's left: mirrored for the right. */
interface Reach {
  wrist: [number, number, number];
  elbow: [number, number, number];
  hand: [number, number, number];
}

/** Find how this body stands: every reach is measured from its own hips, chest and clothes, so hands meet cloth instead of air. `carrying`: both sticks in the right hand, whatever the left one does. */
export function solveStances(rig: Rig, d: Dims, { stance: wanted, instrument, accessories }: CharacterDef, carrying = false) {
  const stance = wanted === 'straps' && !accessories.some((a) => a.kind === 'backpack') ? 'loose' : wanted;
  const { H, hipY, shoulderY } = d;
  const cloth = (y: number) => (d.torso.length ? ringAt(d.torso, y) : { rx: d.torsoW / 2, rz: d.torsoD / 2, z: 0 });
  const front = (y: number) => cloth(y).z + cloth(y).rz;
  const len = d.upperArm + d.foreArm;
  const armY = shoulderAt(d, 1).y;
  /** Hang a hand `x` out and `z` forward with the arm at `k` of its length, so the elbow keeps its bend however wide the clothes are. */
  const drop = (x: number, z: number, k: number): [number, number, number] => [x, armY - Math.sqrt(Math.max(0, (len * k) ** 2 - (x - d.shoulderX) ** 2 - z * z)), z];
  // The two arms never hang alike.
  const hang = (sx: number): Reach => {
    const y = armY - len * (sx > 0 ? 0.945 : 0.97);
    // Hands well clear of the clothes: the arm slopes out in one line down to the knuckles, and the fingers curl back in.
    const out = (d.measured?.armsOut ?? 0) > 0.05;
    return { wrist: drop(Math.max(d.shoulderX * 1.08, cloth(y).rx + H * (d.measured?.armsOut ?? 0.016)), H * (sx > 0 ? 0.052 : 0.03), sx > 0 ? 0.95 : 0.975), elbow: [out ? 0 : 0.45, 0, -1], hand: [out ? 0.12 : -0.12, -1, sx > 0 ? 0.3 : 0.18] };
  };
  const waist = hipY + H * 0.035;
  const chest = shoulderY - H * 0.125;
  const ways: Record<CharacterDef['stance'], (sx: number) => Reach> = {
    loose: hang,
    pockets: () => ({ wrist: [cloth(waist).rx * 0.86, waist + H * 0.022, front(waist) * 0.62], elbow: [0.75, 0, -1], hand: [-0.55, -1, -0.12] }),
    belt: (sx) => (sx > 0 ? { wrist: [Math.max(d.hipX * 2, cloth(waist).rx * 0.8), waist + H * 0.015, front(waist) * 0.72], elbow: [1, 0, -0.6], hand: [-0.3, -1, -0.02] } : hang(sx)),
    hip: (sx) => (sx < 0 ? { wrist: [cloth(waist).rx + H * 0.012, waist + H * 0.04, -H * 0.012], elbow: [1, 0, -0.3], hand: [-0.38, -0.25, 0.9] } : hang(sx)),
    behind: (sx) => ({ wrist: [H * 0.03, waist + H * (sx > 0 ? 0.07 : 0.05), -front(waist) - H * 0.025], elbow: [1, 0, -0.5], hand: [-1, -0.1, 0] }),
    straps: (sx) => ({ wrist: [d.shoulderX * 1.12, chest - H * (sx > 0 ? 0.025 : 0.04), front(chest) + H * 0.016], elbow: [0.7, -1, -0.4], hand: [-0.3, 1, -0.1] }),
  };
  // One stick over the shoulder and a fist on the hip, or both hanging at the sides.
  // Sticks held low would go through a pair of buckets.
  const cocky = stance === 'hip' || stance === 'belt' || instrument.kind === 'double-bucket';
  const holding = (sx: number): Reach => {
    if (cocky && sx < 0) return { wrist: [d.shoulderX * 1.4, shoulderY - H * 0.1, H * 0.09], elbow: [0.6, -1, 0], hand: [0.05, 0.8, -0.65] };
    if (cocky) return { wrist: [cloth(waist).rx + H * 0.02, waist + H * 0.03, 0], elbow: [1, 0, -0.4], hand: [0.1, -0.6, -0.8] };
    const y = armY - len * (sx > 0 ? 0.9 : 0.935);
    return { wrist: drop(Math.max(d.shoulderX * 1.15, cloth(y).rx + H * 0.03), H * (sx > 0 ? 0.075 : 0.045), sx > 0 ? 0.92 : 0.95), elbow: [0.5, 0, -1], hand: [0.22, -1, sx > 0 ? 0.55 : 0.3] };
  };

  /** Hanging, with the wrist turned so the sticks point ahead and out, clear of the leg and in sight from behind. */
  const carry: Reach = { ...hang(-1), hand: [0.7, -0.5, 0.8] };
  if (carrying) carry.wrist = drop(carry.wrist[0] + H * 0.012, H * 0.05, 0.93);

  for (const [side, sx] of SIDES) {
    const solve = ({ wrist, elbow, hand }: Reach) => {
      const v = ([x, y, z]: [number, number, number]) => new THREE.Vector3(sx * x, y, z);
      return solveArm(shoulderAt(d, sx), v(wrist), d, v(elbow), () => v(hand).normalize());
    };
    const full = carrying && sx < 0;
    // Hands behind the back come in pairs.
    const way = carrying && stance === 'behind' ? 'loose' : stance;
    const [loose, own, rest] = [solve(full ? carry : hang(sx)), solve(full ? carry : ways[way](sx)), solve(holding(sx))];
    PARTS.forEach((part, i) => (rig[`${side}${part}`].userData.arms = { loose: loose[i]!, stance: own[i]!, rest: rest[i]! } satisfies ArmKeys));
    // Hands that are resting on something hold still.
    rig[`${side}Arm`].userData.free = full || ways[way](sx).wrist.join() === hang(sx).wrist.join();
  }
}

/** Bring both arms towards one of the solved positions. */
export function blendArms(rig: Rig, to: keyof ArmKeys, amount = 1) {
  if (amount <= 0) return;
  for (const [side] of SIDES)
    for (const part of PARTS) {
      const bone = rig[`${side}${part}`];
      const keys = bone.userData.arms as ArmKeys | undefined;
      if (keys) bone.quaternion.slerp(keys[to], Math.min(1, amount));
    }
}

/** Between turns: the arms come off the drum and settle, still holding the sticks. */
export function restArms(rig: Rig, amount: number) {
  blendArms(rig, 'rest', amount);
  for (const [side] of SIDES) rig[`${side}Shoulder`].rotation.z *= 1 - amount;
}

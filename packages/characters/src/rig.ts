import * as THREE from 'three';
import type { CharacterDef, Rendition } from '@bb/schema';
import type { DrumKeys } from './drumming';
import type { Ring } from './geometry';

/** Every measurement the part builders need, derived once from body params + rendition. */
export interface Dims {
  H: number;
  ankleY: number;
  kneeY: number;
  hipY: number;
  shoulderY: number;
  headBase: number;
  neckLen: number;
  headH: number;
  headW: number;
  headD: number;
  shoulderX: number;
  hipX: number;
  upperArm: number;
  foreArm: number;
  hand: number;
  thigh: number;
  shin: number;
  armR: number;
  legR: number;
  torsoW: number;
  torsoD: number;
  torsoLen: number;
  footL: number;
  footW: number;
  earScale: number;
  /** Full detail (battle) or the simplified street version. */
  hero: boolean;
  /** Cross-sections of the garment on the chest (character-space Y), set by buildTop so accessories sit on the cloth. */
  torso: Ring[];
}

/**
 * Hero = lanky teen, ~6.5 heads with an oversized head (C5). Map = chunky kid, ~4 heads with big shoes (C4, REF-004).
 * Both use the same skeleton names, so animations retarget (ADR-0002).
 */
export function computeDims(def: CharacterDef, rendition: Rendition): Dims {
  const b = def.body;
  const hero = rendition === 'hero';
  const H = hero ? b.height : 0.62 * b.height + 0.15;
  const ankleY = H * (hero ? 0.07 : 0.08);
  const hipY = H * (hero ? 0.41 : 0.35) * b.legs;
  const torsoLen = H * (hero ? 0.29 : 0.265);
  const shoulderY = hipY + torsoLen;
  const neckLen = H * (hero ? 0.05 : 0.03) * b.neck;
  const headBase = shoulderY + neckLen;
  // Measured off the turnarounds: chin at ~3/4 of standing height, long torso, big shoes.
  const headH = H * (hero ? 0.235 : 0.3) * b.headScale;
  const armR = H * (hero ? 0.017 : 0.026) * b.build;
  const legR = H * (hero ? 0.02 : 0.03) * b.build;
  const shoulderX = H * (hero ? 0.085 : 0.105) * b.shoulders;
  const armLen = (shoulderY - hipY) * (hero ? 1.28 : 1.12);
  return {
    H,
    ankleY,
    kneeY: ankleY + (hipY - ankleY) * 0.5,
    hipY,
    shoulderY,
    headBase,
    neckLen,
    headH,
    headW: headH * (hero ? 0.95 : 0.9) * b.headWidth,
    headD: headH * (hero ? 0.88 : 0.84),
    shoulderX,
    hipX: shoulderX * (hero ? 0.64 : 0.56),
    upperArm: armLen * 0.48,
    foreArm: armLen * 0.4,
    hand: armLen * (hero ? 0.23 : 0.2),
    thigh: (hipY - ankleY) * 0.5,
    shin: (hipY - ankleY) * 0.5,
    armR,
    legR,
    torsoW: shoulderX * 2 + armR,
    torsoD: (shoulderX * 2 + armR) * 0.55,
    torsoLen,
    footL: H * (hero ? 0.225 : 0.21),
    footW: H * (hero ? 0.103 : 0.12),
    earScale: b.earScale,
    hero,
    torso: [],
  };
}

export const BONES = [
  'Hips', 'Spine', 'Spine2', 'Neck', 'Head',
  'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot',
] as const;
export type BoneName = (typeof BONES)[number];
/** Pivots while building (Groups), bones after consolidation (SkinnedMesh skeleton). */
export type Rig = Record<BoneName, THREE.Object3D>;

/**
 * Pivot hierarchy with Mixamo names (`mixamorig` prefix) so a later skinned export and
 * Mixamo animations line up. Character faces +Z, feet at y = 0, left side is +X.
 */
export function buildRig(d: Dims): { root: THREE.Group; rig: Record<BoneName, THREE.Group> } {
  const root = new THREE.Group();
  const world = new Map<THREE.Object3D, THREE.Vector3>([[root, new THREE.Vector3()]]);
  const rig = {} as Record<BoneName, THREE.Group>;
  const bone = (name: BoneName, parent: THREE.Object3D, x: number, y: number, z = 0) => {
    const g = new THREE.Group();
    g.name = `mixamorig${name}`;
    const pw = world.get(parent)!;
    g.position.set(x - pw.x, y - pw.y, z - pw.z);
    g.userData.rest = g.position.clone();
    world.set(g, new THREE.Vector3(x, y, z));
    parent.add(g);
    rig[name] = g;
    return g;
  };
  const hips = bone('Hips', root, 0, d.hipY);
  const spine = bone('Spine', hips, 0, d.hipY + d.torsoLen * 0.1);
  const chest = bone('Spine2', spine, 0, d.hipY + d.torsoLen * 0.6);
  const neck = bone('Neck', chest, 0, d.shoulderY);
  bone('Head', neck, 0, d.headBase);
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    const armY = d.shoulderY - d.armR * 1.3;
    const arm = bone(`${side}Arm`, chest, sx * d.shoulderX, armY);
    const fore = bone(`${side}ForeArm`, arm, sx * d.shoulderX, armY - d.upperArm);
    bone(`${side}Hand`, fore, sx * d.shoulderX, armY - d.upperArm - d.foreArm);
    const up = bone(`${side}UpLeg`, hips, sx * d.hipX, d.hipY - d.legR * 0.5);
    const leg = bone(`${side}Leg`, up, sx * d.hipX, d.kneeY);
    bone(`${side}Foot`, leg, sx * d.hipX, d.ankleY);
  }
  return { root, rig };
}

export type Pose = 'apose' | 'idle' | 'walk' | 'drum';

/** Seconds after which each animated pose repeats exactly. */
export const IDLE_LOOP = (Math.PI * 2) / 0.7;
export const DRUM_LOOP = 2 / 1.67;
export const WALK_LOOP = 0.8;

/**
 * Add a step cycle on top of the current pose. `phase` counts strides (two steps each), `amount` fades it in and
 * out (0 = standing), so the game can drive it by distance covered and the feet keep pace with the ground.
 */
export function addStride(rig: Rig, phase: number, amount = 1) {
  const a = phase * Math.PI * 2;
  for (const [side, off] of [['Left', 0], ['Right', Math.PI]] as const) {
    const swing = Math.sin(a + off);
    // The knee folds while its leg travels forward.
    const lift = Math.max(0, Math.cos(a + off));
    rig[`${side}UpLeg`].rotation.x -= (swing * 0.62 + lift * 0.22) * amount;
    rig[`${side}Leg`].rotation.x += (0.12 + lift * 1.05) * amount;
    rig[`${side}Foot`].rotation.x += (swing * 0.2 - lift * 0.15) * amount;
    rig[`${side}Arm`].rotation.x += swing * 0.6 * amount;
    rig[`${side}ForeArm`].rotation.x -= (0.55 - swing * 0.25) * amount;
  }
  rig.Spine.rotation.x += 0.07 * amount;
  rig.Spine.rotation.y += Math.sin(a) * 0.09 * amount;
  rig.Head.rotation.y -= Math.sin(a) * 0.07 * amount;
  // Highest as the legs pass each other, lowest at full stretch.
  const leg = rig.LeftLeg.position.length() + rig.LeftFoot.position.length();
  rig.Hips.position.y += (Math.cos(a) ** 2 - 1) * leg * 0.13 * amount;
}

/** Raise or drop each stick: 0 = on the drum, 1 = fully up. Needs a character built in the `drum` pose. */
export function setSticks(rig: Rig, left: number, right: number) {
  for (const [side, lift] of [['Left', left], ['Right', right]] as const) {
    for (const part of ['Arm', 'ForeArm', 'Hand'] as const) {
      const bone = rig[`${side}${part}`];
      // Solved per character by solveDrumming(); absent when there is no instrument.
      const keys = bone.userData.drum as DrumKeys | undefined;
      if (keys) bone.quaternion.slerpQuaternions(keys.down, keys.up, lift);
    }
  }
}

/** Pose the pivots. `t` (seconds) animates idle breathing and the drum loop. */
export function applyPose(rig: Rig, pose: Pose, t = 0) {
  for (const b of BONES) {
    rig[b].rotation.set(0, 0, 0);
    rig[b].position.copy(rig[b].userData.rest as THREE.Vector3);
  }
  const breathe = Math.sin(t * 2.1) * 0.015;
  // Drumming keeps the chest still so the solved stick tips stay on the drum.
  if (pose === 'idle' || pose === 'apose') rig.Spine2.rotation.x = breathe;
  if (pose === 'apose') {
    rig.LeftArm.rotation.z = Math.PI / 4;
    rig.RightArm.rotation.z = -Math.PI / 4;
    rig.LeftUpLeg.rotation.z = 0.06;
    rig.RightUpLeg.rotation.z = -0.06;
  } else if (pose === 'idle') {
    rig.LeftArm.rotation.z = 0.12;
    rig.RightArm.rotation.z = -0.12;
    rig.LeftForeArm.rotation.x = -0.15;
    rig.RightForeArm.rotation.x = -0.15;
    rig.Head.rotation.y = Math.sin(t * 0.7) * 0.08;
  } else if (pose === 'walk') {
    rig.LeftArm.rotation.z = 0.12;
    rig.RightArm.rotation.z = -0.12;
    addStride(rig, t / WALK_LOOP);
  } else {
    // ~100 bpm alternating strokes.
    const beat = t * Math.PI * 1.67;
    const l = Math.max(0, Math.sin(beat));
    const r = Math.max(0, Math.sin(beat + Math.PI));
    setSticks(rig, l, r);
    rig.Hips.position.y += Math.abs(Math.sin(beat)) * 0.005;
    rig.Head.rotation.x = Math.sin(beat * 2) * 0.04;
  }
}

import * as THREE from 'three';
import type { CharacterDef, Measured, Rendition } from '@bb/schema';
import { blendArms } from './arms';
import type { DrumKeys } from './drumming';
import type { Ring } from './geometry';
import { REST, setFace } from './face';
import { eyeLayout, mouthLayout } from './parts/body';
import { sculptedDims } from './parts/sculpted';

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
  /** Forward offsets of the joints: the sculpted form carries its head forward and stands back on its ankles. */
  headZ: number;
  kneeZ: number;
  ankleZ: number;
  /** Built by parts/sculpted.ts, from these measurements. */
  sculpted: boolean;
  measured?: Measured;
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
  if (hero && def.form === 'sculpted') return sculptedDims(def);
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
    headZ: 0,
    kneeZ: 0,
    ankleZ: 0,
    sculpted: false,
    hero,
    torso: [],
  };
}

export const BONES = [
  'Hips', 'Spine', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot',
] as const;
/** Joints of the face, all on the head: see `setFace` in face.ts. */
export const FACE = ['LeftEye', 'LeftLid', 'LeftCheek', 'LeftBrow', 'RightEye', 'RightLid', 'RightCheek', 'RightBrow', 'MouthLeft', 'MouthRight', 'Jaw'] as const;
export const JOINTS = [...BONES, ...FACE] as const;
export type BoneName = (typeof JOINTS)[number];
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
  const neck = bone('Neck', chest, 0, d.shoulderY, d.headZ * 0.6);
  const head = bone('Head', neck, 0, d.headBase, d.headZ);
  const eye = eyeLayout(d);
  const mouth = mouthLayout(d);
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    const x = sx * eye.x;
    const y = d.headBase + eye.y;
    const z = d.headZ + eye.z;
    bone(`${side}Eye`, head, x, y, z);
    // Lids close from their own edge of the eye, so they only need scaling.
    bone(`${side}Lid`, head, x, y + eye.r * 1.12, z);
    bone(`${side}Cheek`, head, x, y - eye.r * 1.12, z);
    bone(`${side}Brow`, head, x, y + eye.r, z);
    bone(`Mouth${side}`, head, sx * mouth.x, d.headBase + mouth.y, d.headZ + mouth.side);
  }
  bone('Jaw', head, 0, d.headBase + mouth.y, d.headZ + mouth.front);
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    const armY = d.shoulderY - d.armR * 1.3;
    const shoulder = bone(`${side}Shoulder`, chest, sx * d.shoulderX * 0.25, armY);
    const arm = bone(`${side}Arm`, shoulder, sx * d.shoulderX, armY);
    const fore = bone(`${side}ForeArm`, arm, sx * d.shoulderX, armY - d.upperArm);
    bone(`${side}Hand`, fore, sx * d.shoulderX, armY - d.upperArm - d.foreArm);
    const up = bone(`${side}UpLeg`, hips, sx * d.hipX, d.hipY - d.legR * 0.5);
    const leg = bone(`${side}Leg`, up, sx * d.hipX, d.kneeY, d.kneeZ);
    bone(`${side}Foot`, leg, sx * d.hipX, d.ankleY, d.ankleZ);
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
 * `run` 0..1 turns the walk into a run: elbows up, knees higher, more lean and bounce.
 */
export function addStride(rig: Rig, phase: number, amount = 1, run = 0) {
  const a = phase * Math.PI * 2;
  // Hands leave the pockets first.
  blendArms(rig, 'loose', amount);
  for (const [side, off, sx] of [['Left', 0, 1], ['Right', Math.PI, -1]] as const) {
    const swing = Math.sin(a + off);
    // The knee folds while its leg travels forward.
    const lift = Math.max(0, Math.cos(a + off));
    rig[`${side}UpLeg`].rotation.x -= (swing * (0.62 + run * 0.16) + lift * (0.22 + run * 0.3)) * amount;
    rig[`${side}Leg`].rotation.x += (0.12 + lift * (1.05 + run * 0.4)) * amount;
    rig[`${side}Foot`].rotation.x += (swing * 0.2 - lift * 0.15) * amount;
    // Arms drive from the shoulder and trail at the elbow and wrist, a moment behind the legs.
    const late = Math.sin(a + off - 0.35);
    const arm = rig[`${side}Arm`].rotation;
    arm.x += late * (0.56 + run * 0.32) * amount;
    arm.z += sx * (0.1 + Math.max(0, late) * 0.12) * amount;
    rig[`${side}ForeArm`].rotation.x -= (0.12 + run * 1.0 - Math.sin(a + off - 0.8) * 0.3) * amount;
    rig[`${side}Hand`].rotation.x += Math.sin(a + off - 1.2) * 0.25 * amount;
  }
  // Hips and shoulders turn against each other; the head stays on where you're going.
  const twist = Math.sin(a);
  const roll = Math.cos(a) * 0.05 * amount;
  rig.Hips.rotation.y -= twist * 0.1 * amount;
  rig.Hips.rotation.z += roll;
  rig.Spine.rotation.x += (0.08 + run * 0.14) * amount;
  rig.Spine.rotation.y += twist * 0.26 * amount;
  rig.Spine.rotation.z -= roll * 1.7;
  rig.Neck.rotation.x -= (0.05 + run * 0.1) * amount;
  rig.Head.rotation.y -= twist * 0.16 * amount;
  rig.Head.rotation.z += roll * 0.7;
  rig.Head.rotation.x += Math.cos(a * 2 - 0.5) * 0.04 * amount;
  // Highest as the legs pass each other, lowest at full stretch.
  const leg = rig.LeftLeg.position.length() + rig.LeftFoot.position.length();
  rig.Hips.position.y += ((Math.cos(a) ** 2 - 1) * 0.13 + Math.cos(a) ** 2 * run * 0.1) * leg * amount;
}

/** Feel the beat while the hands are busy: head, neck and one tapping foot. `beats` counts quarter notes. The chest stays put, so sticks still land. */
export function addGroove(rig: Rig, beats: number, amount = 1) {
  // Down on the beat, floating back up.
  const down = Math.exp(-(beats - Math.floor(beats)) * 3.2);
  const side = Math.cos(beats * Math.PI);
  rig.Neck.rotation.x += (down * 0.16 - 0.05) * amount;
  rig.Head.rotation.x += (down * 0.14 - 0.05) * amount;
  rig.Head.rotation.z += side * 0.09 * amount;
  rig.Neck.rotation.y += side * 0.06 * amount;
  rig.LeftFoot.rotation.x -= (1 - down) * 0.3 * amount;
}

/** Raise or drop each stick: 0 = on the drum, 1 = fully up. Needs a character built in the `drum` pose. */
export function setSticks(rig: Rig, left: number, right: number) {
  for (const [side, lift] of [['Left', left], ['Right', right]] as const) {
    // The shoulder and elbow lead on the way up; the wrist comes last and snaps down first.
    for (const [part, k] of [['Arm', lift ** 0.8], ['ForeArm', lift], ['Hand', lift ** 1.4]] as const) {
      const bone = rig[`${side}${part}`];
      // Solved per character by solveDrumming(); absent when there is no instrument.
      const keys = bone.userData.drum as DrumKeys | undefined;
      if (keys) bone.quaternion.slerpQuaternions(keys.down, keys.up, k);
    }
    rig[`${side}Shoulder`].rotation.z = (side === 'Left' ? 1 : -1) * lift * 0.12;
  }
}

/** Shift the pelvis sideways and lean the legs back, so the feet stay planted. */
function sway(rig: Rig, x: number) {
  const leg = -rig.LeftLeg.position.y - rig.LeftFoot.position.y;
  const lean = Math.asin(x / leg);
  rig.Hips.position.x += x;
  for (const side of ['Left', 'Right'] as const) {
    rig[`${side}UpLeg`].rotation.z -= lean;
    rig[`${side}Foot`].rotation.z += lean;
  }
}

/** Pose the pivots, with a face at rest. `t` (seconds) animates idle breathing and the drum loop. */
export function applyPose(rig: Rig, pose: Pose, t = 0) {
  for (const b of JOINTS) {
    rig[b].rotation.set(0, 0, 0);
    rig[b].position.copy(rig[b].userData.rest as THREE.Vector3);
  }
  setFace(rig, REST);
  const breathe = Math.sin(t * 2.1);
  // Drumming keeps the chest still so the solved stick tips stay on the drum.
  if (pose === 'apose') {
    rig.Spine2.rotation.x = breathe * 0.015;
    rig.LeftArm.rotation.z = Math.PI / 4;
    rig.RightArm.rotation.z = -Math.PI / 4;
    rig.LeftUpLeg.rotation.z = 0.06;
    rig.RightUpLeg.rotation.z = -0.06;
  } else if (pose === 'idle') {
    // Weight rolls from foot to foot, the shoulders tip the other way and loose arms follow late.
    // Every speed is a multiple of 0.7, so the loop closes (IDLE_LOOP).
    const w = Math.sin(t * 0.7);
    const late = Math.sin(t * 0.7 - 0.7);
    rig.LeftUpLeg.rotation.y = 0.16;
    rig.RightUpLeg.rotation.y = -0.16;
    sway(rig, w * rig.Hips.position.y * 0.075);
    rig.Hips.rotation.y = late * 0.05;
    rig.Spine.rotation.z = w * 0.09;
    rig.Spine.rotation.x = -0.02;
    rig.Spine2.rotation.x = -breathe * 0.028;
    rig.Spine2.rotation.y = -late * 0.05;
    rig.Head.rotation.z = -w * 0.07;
    rig.Head.rotation.x = breathe * 0.012;
    rig.Head.rotation.y = Math.sin(t * 0.7 + 1) * 0.08;
    blendArms(rig, 'stance');
    for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
      const arm = rig[`${side}Arm`];
      const free = arm.userData.free ? 1 : 0.2;
      arm.rotation.z += (sx * breathe * 0.02 - late * 0.07) * free;
      arm.rotation.x += Math.sin(t * 0.7 + sx) * 0.07 * free;
      rig[`${side}ForeArm`].rotation.x -= Math.sin(t * 1.4 + sx) * 0.07 * free;
      rig[`${side}Hand`].rotation.x += Math.sin(t * 1.4 + sx - 0.6) * 0.08 * free;
      // The shoulders rise with each breath, and the one on the loaded leg drops.
      rig[`${side}Shoulder`].rotation.z = sx * breathe * 0.035 - w * 0.05;
    }
  } else if (pose === 'walk') {
    addStride(rig, t / WALK_LOOP);
  } else {
    // ~100 bpm alternating strokes.
    const beat = t * Math.PI * 1.67;
    const l = Math.max(0, Math.sin(beat));
    const r = Math.max(0, Math.sin(beat + Math.PI));
    setSticks(rig, l, r);
    rig.Head.rotation.x = Math.sin(beat * 2) * 0.04;
  }
}

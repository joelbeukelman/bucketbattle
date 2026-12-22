import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { CharacterDef, Rendition } from '@bb/schema';
import { buildCharacter } from './index';
import { applyPose, BONES, DRUM_LOOP, IDLE_LOOP, WALK_LOOP, type Pose, type Rig } from './rig';

const FPS = 30;

/** Bake a procedural pose into a clip that loops cleanly. */
export function bakeClip(rig: Rig, pose: Pose, seconds: number): THREE.AnimationClip {
  const frames = Math.round(seconds * FPS);
  const times = Array.from({ length: frames + 1 }, (_, i) => (i / frames) * seconds);
  const turns = BONES.map(() => [] as number[]);
  const hips: number[] = [];
  for (const t of times) {
    applyPose(rig, pose, t);
    BONES.forEach((b, i) => turns[i]!.push(...rig[b].quaternion.toArray()));
    hips.push(...rig.Hips.position.toArray());
  }
  const tracks: THREE.KeyframeTrack[] = BONES.map((b, i) => new THREE.QuaternionKeyframeTrack(`${rig[b].name}.quaternion`, times, turns[i]!));
  tracks.push(new THREE.VectorKeyframeTrack(`${rig.Hips.name}.position`, times, hips));
  return new THREE.AnimationClip(pose, seconds, tracks.map((t) => t.optimize()));
}

/** Skinned, vertex-coloured GLB with its drum in playing position and `idle` / `walk` / `drum` clips. Feet at the origin, 1 unit = 1 m. */
export async function exportGlb(def: CharacterDef, rendition: Rendition): Promise<ArrayBuffer> {
  const built = buildCharacter(def, rendition, 'drum');
  // Facets are a material flag here and glTF has no such flag, so bake them into the normals.
  built.root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.computeVertexNormals();
  });
  const animations = [bakeClip(built.rig, 'idle', IDLE_LOOP), bakeClip(built.rig, 'walk', WALK_LOOP), ...(def.instrument.kind === 'none' ? [] : [bakeClip(built.rig, 'drum', DRUM_LOOP)])];
  // Leave the skeleton in its bind pose: arms down, as modelled.
  for (const b of BONES) {
    built.rig[b].rotation.set(0, 0, 0);
    built.rig[b].position.copy(built.rig[b].userData.rest as THREE.Vector3);
    built.rig[b].userData = {};
  }
  try {
    return (await new GLTFExporter().parseAsync(built.root, { binary: true, animations })) as ArrayBuffer;
  } finally {
    built.dispose();
  }
}

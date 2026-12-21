import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CharacterDef } from '@bb/schema';
import '../../../tools/file-reader';
import { buildCharacter } from '../src';
import { exportGlb } from '../src/export';

(globalThis as Record<string, unknown>).self ??= globalThis;
const rap = CharacterDef.parse(JSON.parse(readFileSync('assets/data/characters/01-rap.json', 'utf8')));

it.each(['hero', 'map'] as const)('a %s GLB loads back with the same mesh, bones and looping clips', async (rendition) => {
  const { scene, animations } = await new GLTFLoader().parseAsync(await exportGlb(rap, rendition), '');
  const built = buildCharacter(rap, rendition, 'drum');
  let triangles = 0;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  expect(triangles).toBe(built.triangles);
  expect(scene.getObjectByName('mixamorigLeftForeArm')).toBeInstanceOf(THREE.Bone);
  expect(animations.map((a) => a.name)).toEqual(['idle', 'walk', 'drum']);

  // Sampled halfway through a stroke, the exported wrist is where the game puts it; and the loop closes.
  const mixer = new THREE.AnimationMixer(scene);
  const drum = animations[2]!;
  mixer.clipAction(drum).play();
  const wrist = (t: number) => {
    mixer.setTime(t);
    scene.updateMatrixWorld(true);
    return scene.getObjectByName('mixamorigLeftHand')!.getWorldPosition(new THREE.Vector3());
  };
  const { applyPose } = await import('../src');
  applyPose(built.rig, 'drum', 0.3);
  built.root.updateMatrixWorld(true);
  expect(wrist(0.3).distanceTo(built.rig.LeftHand.getWorldPosition(new THREE.Vector3()))).toBeLessThan(0.003);
  expect(wrist(0.0001).distanceTo(wrist(drum.duration - 0.0001))).toBeLessThan(0.002);
});

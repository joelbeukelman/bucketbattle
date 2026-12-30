import * as THREE from 'three';
import { CharacterDef, type Rendition } from '@bb/schema';
import { applyPose, buildRig, computeDims, type Pose, type Rig } from './rig';
import { buildBody, buildHair, buildHead } from './parts/body';
import { buildBottom, buildHat, buildShoes, buildSocks, buildTop } from './parts/wear';
import { buildAccessories, buildInstrument, carries, carrySticks } from './parts/props';
import { buildSculpted } from './parts/sculpted';
import { consolidate } from './consolidate';
import { solveDrumming } from './drumming';
import { solveStances } from './arms';
import { STYLES } from './strokes';
import { detail } from './geometry';

export { addGroove, addStride, applyPose, computeDims, BONES, type Pose, type Rig, type Dims } from './rig';

export { playSticks, createQuirks, strokeShape, STYLES, type Stroke, type Style } from './strokes';
export type { Music } from './feel';
export { restArms } from './arms';
export { buildStick, STICK_LENGTH, STICK_PARTS, stickMaterial, type StickDetail } from './sticks';
export { MOODS, type Mood } from './face';
export { createLife, GESTURES, type Gesture, type Life } from './life';
export { buildCrowdBody, LIMBS, SECOND_COLOUR, type CrowdBody } from './crowd';
export { smoothNormals } from './geometry';

export interface BuiltCharacter {
  root: THREE.Group;
  rig: Rig;
  triangles: number;
  /** Meshes in the model, i.e. draw calls before shadows. */
  drawCalls: number;
  height: number;
  dispose: () => void;
}

/**
 * CharacterDef → soft, rounded, posable model (C7). Pure function of its inputs: the studio
 * rebuilds on every edit, the game builds once per character.
 */
export function buildCharacter(input: CharacterDef, rendition: Rendition = 'hero', pose: Pose = 'apose'): BuiltCharacter {
  const parsed = CharacterDef.parse(input);
  const was = detail.close;
  detail.close = rendition === 'hero';
  try {
    return build(parsed, rendition, pose);
  } finally {
    detail.close = was;
  }
}

function build(parsed: CharacterDef, rendition: Rendition, pose: Pose): BuiltCharacter {
  const def = rendition === 'map' && parsed.street ? { ...parsed, body: { ...parsed.body, ...parsed.street } } : parsed;
  const d = computeDims(def, rendition);
  const { root, rig: pivots } = buildRig(d);
  const rig = pivots as Rig;
  root.name = `${def.id}@${rendition}`;
  const carried = carries(def, pose);
  const grip = (side: 'Left' | 'Right') => (pose === 'drum' && def.instrument.kind !== 'none') || (carried && side === 'Right');
  if (d.sculpted) buildSculpted(def, d, rig, grip);
  else {
    buildBody(def, d, rig, grip);
    buildHead(def, d, rig);
    buildHair(def, d, rig);
    buildHat(def, d, rig);
    buildTop(def, d, rig);
    buildBottom(def, d, rig);
    buildSocks(def, d, rig);
    buildShoes(def, d, rig);
    buildAccessories(def, d, rig);
  }
  const strikes = buildInstrument(def, d, rig, root, pose);
  if (carried) carrySticks(def, d, rig);
  const { rig: bones } = consolidate(root, rig);
  solveStances(bones, d, def, carried);
  if (strikes) solveDrumming(bones, d, strikes, STYLES[def.drumming], def.id);
  applyPose(bones, pose, 0);

  let triangles = 0;
  let drawCalls = 0;
  const geometries = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      drawCalls++;
      geometries.add(o.geometry);
      const g = o.geometry as THREE.BufferGeometry;
      triangles += (g.index ? g.index.count : g.attributes.position!.count) / 3;
    }
  });
  return {
    root,
    rig: bones,
    triangles: Math.round(triangles),
    drawCalls,
    height: d.headBase + d.headH,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}

export * from './wardrobe';
export * from './presets';

import { readdirSync, readFileSync } from 'node:fs';
import { CharacterDef } from '@bb/schema';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { addStride, applyPose, buildCharacter, computeDims, restArms, playSticks, type Rig } from '../src';
import { stickSize } from '../src/drumming';

const dir = 'assets/data/characters';
const defs = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => CharacterDef.parse(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))));
const cases = defs.flatMap((d) => (['hero', 'map'] as const).map((r) => [d.name, r, d] as const));
const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
/** How far an elbow is from straight, in radians. */
const bend = (rig: Rig, s: 'Left' | 'Right') => {
  const [a, b, c] = [at(rig[`${s}Arm`]), at(rig[`${s}ForeArm`]), at(rig[`${s}Hand`])];
  return b.clone().sub(a).angleTo(c.sub(b));
};

describe('arms', () => {
  it.each(cases)('%s (%s) never stands with straight or mirrored arms', (_, r, d) => {
    const { rig, root } = buildCharacter(d, r, 'idle');
    applyPose(rig, 'idle', 0);
    root.updateMatrixWorld(true);
    expect(bend(rig, 'Left')).toBeGreaterThan(0.3);
    expect(bend(rig, 'Right')).toBeGreaterThan(0.3);
    expect(Math.abs(bend(rig, 'Left') - bend(rig, 'Right')) + Math.abs(at(rig.LeftHand).y - at(rig.RightHand).y)).toBeGreaterThan(0.01);
  });

  it('takes the hands off the straps to walk', () => {
    const { rig, root } = buildCharacter(defs.find((d) => d.stance === 'straps')!, 'hero', 'idle');
    const standing = (root.updateMatrixWorld(true), at(rig.LeftHand).y);
    addStride(rig, 0, 1);
    root.updateMatrixWorld(true);
    expect(at(rig.LeftHand).y).toBeLessThan(standing - 0.1);
  });

  it('lifts the shoulder with the stick, and drops it for the hit', () => {
    const { rig } = buildCharacter(defs[1]!, 'hero', 'drum');
    playSticks(rig, { since: 0.8, until: 0.17, next: 1 }, { since: 0, until: 1, next: 0.6 });
    expect(rig.LeftShoulder.rotation.z).toBeGreaterThan(0.05);
    expect(rig.RightShoulder.rotation.z).toBeCloseTo(0);
  });

  it.each(cases.filter(([, , d]) => d.instrument.kind !== 'none'))('%s (%s) rests with the sticks clear of the drum and the floor', (_, r, d) => {
    const { rig, root } = buildCharacter(d, r, 'drum');
    restArms(rig, 1);
    root.updateMatrixWorld(true);
    const { reach } = stickSize(computeDims(d, r));
    const drums = root.children.filter((o) => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh));
    for (const hand of ['LeftHand', 'RightHand'] as const) {
      const tip = rig[hand].localToWorld(new THREE.Vector3(0, -reach, 0));
      expect(tip.y).toBeGreaterThan(0.02);
      const from = at(rig[hand]);
      const ray = new THREE.Raycaster(from, tip.clone().sub(from).normalize(), 0, from.distanceTo(tip));
      expect(ray.intersectObjects(drums).length).toBe(0);
    }
  });
});

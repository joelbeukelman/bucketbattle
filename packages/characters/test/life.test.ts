import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CharacterDef } from '@bb/schema';
import * as THREE from 'three';
import { applyPose, buildCharacter, createLife, GESTURES } from '../src';

const kid = CharacterDef.parse(JSON.parse(readFileSync('assets/data/characters/07-kid.json', 'utf8')));
const { rig, root } = buildCharacter(kid, 'hero', 'idle');
const angles = () => Object.values(rig).flatMap((b) => [...b.quaternion.toArray(), ...b.position.toArray(), ...b.scale.toArray()]);
const at = (o: THREE.Object3D) => (root.updateMatrixWorld(true), o.getWorldPosition(new THREE.Vector3()));

describe('life', () => {
  it('blinks, looks around and never stops moving, on its own', () => {
    const life = createLife(rig, 1);
    const lids: number[] = [];
    const gaze = new Set<string>();
    for (let t = 0; t < 20; t += 1 / 30) {
      applyPose(rig, 'idle', t);
      life.step(1 / 30);
      lids.push(rig.LeftLid.scale.y);
      gaze.add(rig.LeftEye.position.x.toFixed(3));
    }
    expect(Math.max(...lids)).toBeGreaterThan(0.8);
    // Open most of the time.
    expect(lids.filter((l) => l < 0.2).length / lids.length).toBeGreaterThan(0.85);
    expect(gaze.size).toBeGreaterThan(5);
  });

  it.each(GESTURES)('%s moves the body smoothly and leaves no trace', (g) => {
    const life = createLife(rig, 2);
    const run = (n: number, each?: () => void) => {
      for (let i = 0; i < n; i++) {
        applyPose(rig, 'idle', 1);
        life.step(1 / 60, { look: { yaw: 0, pitch: 0 } });
        each?.();
      }
    };
    run(60);
    const before = (['Head', 'LeftArm', 'RightArm', 'Spine'] as const).map((b) => rig[b].quaternion.clone());
    life.play(g);
    let last = rig.RightArm.quaternion.clone();
    let most = 0;
    let moved = 0;
    run(180, () => {
      most = Math.max(most, last.angleTo(rig.RightArm.quaternion));
      last = rig.RightArm.quaternion.clone();
      moved = Math.max(moved, ...before.map((q, i) => q.angleTo(rig[(['Head', 'LeftArm', 'RightArm', 'Spine'] as const)[i]!].quaternion)));
      expect(angles().every(Number.isFinite)).toBe(true);
    });
    expect(moved).toBeGreaterThan(0.1);
    // Under half a turn in a tenth of a second: quick, not a jump.
    expect(most).toBeLessThan(0.52);
    before.forEach((q, i) => expect(q.angleTo(rig[(['Head', 'LeftArm', 'RightArm', 'Spine'] as const)[i]!].quaternion)).toBeLessThan(0.02));
  });

  it('keeps both feet planted while the weight shifts', () => {
    const feet = [0, 1.1, 2.2, 3.3, 4.5, 6, 7.7].map((t) => {
      applyPose(rig, 'idle', t);
      return [at(rig.LeftFoot), at(rig.RightFoot)];
    });
    for (const i of [0, 1]) for (const f of feet) expect(f[i]!.distanceTo(feet[0]![i]!)).toBeLessThan(0.012);
  });

});

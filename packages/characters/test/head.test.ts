import { readFileSync } from 'node:fs';
import { CharacterDef } from '@bb/schema';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyPose, buildCharacter, createLife, playSticks, STYLES, type Stroke } from '../src';

const { rig, root } = buildCharacter(CharacterDef.parse(JSON.parse(readFileSync('assets/data/characters/02-metal.json', 'utf8'))), 'hero', 'drum');
const facing = () => (root.updateMatrixWorld(true), rig.Head.getWorldQuaternion(new THREE.Quaternion()));
const down: Stroke = { since: 0, until: 0.5, next: 1 };
const resting: Stroke = { since: 9, until: 9, next: 0.6 };

/** Head direction at every frame of `seconds`, at 120 bpm. */
function dance(seconds: number, sticks: (t: number) => [Stroke, Stroke], beats = (t: number) => t * 2) {
  const life = createLife(rig, 5);
  return Array.from({ length: seconds * 60 }, (_, i) => {
    applyPose(rig, 'drum', 0);
    playSticks(rig, ...sticks(i / 60));
    life.step(1 / 60, { look: { yaw: 0, pitch: 0 }, music: { beats: beats(i / 60), amount: 1 } });
    return facing();
  });
}
const busy = (t: number): [Stroke, Stroke] => [{ since: t % 0.5, until: 0.5 - (t % 0.5), next: 1 }, down];

describe('heads', () => {
  it('do not follow the sticks', () => {
    const [a, b] = [dance(12, busy), dance(12, () => [resting, resting])];
    for (let i = 0; i < a.length; i++) expect(a[i]!.angleTo(b[i]!)).toBeLessThan(0.02);
  });

  it.each(Object.entries(STYLES))('%s: move with the music, never the same bar twice, never in jerks', (_, style) => {
    rig.LeftArm.userData.style = style;
    const path = dance(40, busy);
    const bar = 120;
    const change = (i: number, j: number) => Array.from({ length: bar }, (_, k) => path[i * bar + k]!.angleTo(path[j * bar + k]!)).reduce((x, y) => Math.max(x, y));
    for (let i = 1; i < path.length / bar; i++) expect(change(i - 1, i)).toBeGreaterThan(0.02);
    for (let i = 1; i < path.length; i++) expect(path[i]!.angleTo(path[i - 1]!)).toBeLessThan(0.06);
  });

  it('does not jump when the count starts over', () => {
    const path = dance(8, busy, (t) => (t * 2) % 7.3);
    for (let i = 1; i < path.length; i++) expect(path[i]!.angleTo(path[i - 1]!)).toBeLessThan(0.06);
  });
});

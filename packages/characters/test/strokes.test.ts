import { readdirSync, readFileSync } from 'node:fs';
import { CharacterDef } from '@bb/schema';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyPose, buildCharacter, computeDims, createQuirks, playSticks, strokeShape, STYLES, type Stroke } from '../src';
import { stickSize } from '../src/drumming';

const dir = 'assets/data/characters';
const defs = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => CharacterDef.parse(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')))).filter((d) => d.instrument.kind !== 'none');
const cases = defs.flatMap((d) => (['hero', 'map'] as const).map((r) => [d.name, r, d] as const));
const styles = Object.entries(STYLES);
/** One hand's way through a gap of `gap` seconds before a hit of loudness `next`. */
const way = (gap: number, next: number, n = 60): Stroke[] => Array.from({ length: n + 1 }, (_, i) => ({ since: (gap * i) / n, until: gap - (gap * i) / n, next }));
const peak = (style: (typeof STYLES)[keyof typeof STYLES], gap: number, next: number) => Math.max(...way(gap, next).map((s) => strokeShape(style, s).arm));

describe('strokes', () => {
  it.each(styles)('%s: every part is on the drum exactly at the hit', (_, style) => {
    for (const gap of [0.09, 0.3, 1.2])
      for (const next of [0.3, 0.6, 1])
        for (const s of [way(gap, next)[0]!, way(gap, next).at(-1)!]) for (const v of Object.values(strokeShape(style, s))) expect(v).toBeCloseTo(0);
  });

  it.each(styles)('%s: louder is higher, and quick notes stay low', (_, style) => {
    const [grace, plain, accent] = [0.3, 0.6, 1].map((l) => peak(style, 0.8, l)) as [number, number, number];
    expect(plain).toBeGreaterThan(grace * 1.5);
    expect(accent).toBeGreaterThan(plain * 1.8);
    expect(peak(style, 0.12, 1)).toBeLessThan(accent * 0.65);
  });

  it.each(styles)('%s: never jumps between frames', (_, style) => {
    for (const next of [0.3, 0.6, 1]) {
      const path = way(0.6, next, 600).map((s) => strokeShape(style, s));
      for (let i = 1; i < path.length; i++) for (const k of ['arm', 'fore', 'hand'] as const) expect(Math.abs(path[i]![k] - path[i - 1]![k])).toBeLessThan(0.06);
    }
  });

  it.each(styles)('%s: no two strokes alike, but an accent still beats a plain hit, on the beat', (_, style) => {
    let n = 7;
    const quirk = createQuirks(() => (n = (n * 16807) % 2147483647) / 2147483647);
    const tops = (next: number) =>
      Array.from({ length: 60 }, () => {
        const own = quirk(0, { since: 0, until: 0.65, next });
        quirk(0, { since: 0.6, until: 0.05, next });
        const path = way(0.65, next).map((s) => strokeShape(style, s, own));
        for (const v of Object.values(path.at(-1)!)) expect(v).toBeCloseTo(0);
        return Math.max(...path.map((k) => k.arm));
      });
    const [plain, accent] = [tops(0.6), tops(1)];
    expect(new Set(plain.map((v) => v.toFixed(3))).size).toBeGreaterThan(15);
    expect(Math.min(...accent)).toBeGreaterThan(Math.max(...plain) * 1.2);
  });

  it.each(cases)('%s (%s) plays plain hits from the wrist', (_, r, d) => {
    const { rig, root } = buildCharacter(d, r, 'drum');
    const { reach } = stickSize(computeDims(d, r));
    const heights = way(0.6, 0.6).map((s) => {
      applyPose(rig, 'drum', 0);
      playSticks(rig, s, s, true);
      root.updateMatrixWorld(true);
      return [rig.LeftHand.getWorldPosition(new THREE.Vector3()).y, rig.LeftHand.localToWorld(new THREE.Vector3(0, -reach, 0)).y] as const;
    });
    const rise = (k: 0 | 1) => Math.max(...heights.map((h) => h[k])) - heights[0]![k];
    expect(rise(1)).toBeGreaterThan(rise(0) * 3);
  });

  it.each(cases)('%s (%s) hits the drum and never goes through it', (_, r, d) => {
    const { rig, root } = buildCharacter(d, r, 'drum');
    const { reach } = stickSize(computeDims(d, r));
    const tip = (h: 'LeftHand' | 'RightHand') => rig[h].localToWorld(new THREE.Vector3(0, -reach, 0));
    const pose = (left: Stroke, right: Stroke) => {
      applyPose(rig, 'drum', 0);
      playSticks(rig, left, right);
      root.updateMatrixWorld(true);
    };
    const still = { since: 0, until: 1, next: 0.6 };
    pose(still, still);
    const [left, right] = [tip('LeftHand'), tip('RightHand')];
    // The other hand mid-swing must not pull a landing stick off its spot.
    pose({ since: 0.5, until: 0.1, next: 1 }, still);
    expect(tip('RightHand').distanceTo(right)).toBeLessThan(1e-3);
    // Again and again: every stroke is its own.
    for (let again = 0; again < 6; again++) for (const [gap, next] of [[0.7, 1], [0.35, 0.6], [0.2, 0.3], [0.15, 1]] as const)
      for (const s of way(gap, next, 40)) {
        pose(s, still);
        const at = tip('LeftHand');
        // Only over the drum: past its edge there is nothing to go through.
        if (Math.hypot(at.x - left.x, at.z - left.z) < reach * 0.25) expect(at.y).toBeGreaterThan(left.y - d.body.height * 0.012);
      }
  });
});

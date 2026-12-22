import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cameraPose, crane, cut, flyHome, flyToFace, flyToPov, resetCut, stepCut, useCut } from '../src/battle/transition';
import { BESIDE, planWalk, stepBattle } from '../src/battle/walk';
import { stageSpot, STAGE_SCALE } from '../src/battle/stage-layout';
import { live } from '../src/store';
import { povLayout, tapArea, tapPoint } from '../src/battle/pov-layout';

const run = (seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepCut(1 / 60);
};
const view = () => useCut.getState().view;
afterEach(resetCut);

describe('the way into a battle', () => {
  it('waits for the stage, then goes street → side by side → first person and all the way back', () => {
    flyToFace();
    run(2);
    expect(cut.zoom).toBe(0);
    cut.ready = true;
    run(2);
    expect(view()).toBe('face');
    expect(useCut.getState().street).toBe(false);
    flyToPov(true);
    expect(view()).toBe('between');
    run(3.5);
    expect(view()).toBe('pov');
    flyHome();
    expect(useCut.getState()).toMatchObject({ view: 'flight', street: true, leaving: true });
    run(4);
    expect(view()).toBe('street');
    expect(cut.pov).toBe(0);
  });

  it('a hitch pauses the move instead of skipping it', () => {
    flyToFace();
    cut.ready = true;
    stepCut(3);
    expect(cut.zoom).toBeLessThan(0.05);
  });
});

describe('the player walks between the views', () => {
  const met = { at: [50, 50] as [number, number], battleView: 0 };
  // From every side, including right behind the musician.
  for (const [dx, dz] of [[4, 0], [0, 4], [-3.5, -3.5], [-4, 1], [1, -4.5], [1.5, -1.2]] as const)
    it(`coming from ${dx}, ${dz}: one unbroken walk, round the musician, facing the right way at each stop`, () => {
      Object.assign(live.player, { x: 50 + dx, z: 50 + dz, heading: 0 });
      planWalk(met);
      flyToFace();
      cut.ready = true;
      const s = stageSpot(met);
      const p = live.player;
      let last = { ...p };
      const go = (seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 60) {
          stepBattle(1 / 60);
          // Never faster than a jog on the street, never a jump, never through them.
          expect(Math.hypot(p.x - last.x, p.z - last.z) * 60).toBeLessThan(9);
          if (Math.hypot(dx, dz) > 2) expect(Math.hypot(p.x - 50, p.z - 50)).toBeGreaterThan(1.2);
          last = { ...p };
        }
      };
      const facing = (turn: number) => Math.cos(p.heading - s.yaw - turn);
      go(4);
      expect(Math.hypot(p.x - 50, p.z - 50)).toBeCloseTo(2 * 0.82 * STAGE_SCALE);
      expect(facing(BESIDE.turn)).toBeGreaterThan(0.99);
      flyToPov(true);
      go(4);
      expect(view()).toBe('pov');
      // Looking straight at them.
      expect(Math.cos(p.heading - Math.atan2(50 - p.x, 50 - p.z))).toBeGreaterThan(0.99);
      flyHome();
      go(5);
      expect(view()).toBe('street');
      expect(facing(BESIDE.turn)).toBeGreaterThan(0.99);
    });
});

describe('crane', () => {
  const a = { position: new THREE.Vector3(30, 26, 30), target: new THREE.Vector3(0, 1, 0), fov: 22 };
  const b = { position: new THREE.Vector3(6, 2, 7), target: new THREE.Vector3(1, 1.3, 2), fov: 30 };

  it('starts and ends exactly on both views', () => {
    for (const [k, end] of [[0, a], [1, b]] as const) {
      const p = crane(a, b, k, cameraPose());
      expect(p.position.distanceTo(end.position)).toBeLessThan(1e-6);
      expect(p.target.distanceTo(end.target)).toBeLessThan(1e-6);
      expect(p.fov).toBeCloseTo(end.fov);
    }
  });

  it('never jumps and never dips below the drummers', () => {
    const last = crane(a, b, 0, cameraPose()).position.clone();
    for (let i = 1; i <= 90; i++) {
      const { position } = crane(a, b, i / 90, cameraPose());
      expect(position.distanceTo(last)).toBeLessThan(2.5);
      expect(position.y).toBeGreaterThan(1.9);
      last.copy(position);
    }
  });
});

describe('first-person drums', () => {
  // Desktop, phone upright, phone on its side, tablet.
  for (const [w, h] of [[1440, 900], [390, 844], [844, 390], [820, 1180]] as const)
    it(`${w}×${h}: both fit, and are big enough to hit`, () => {
      const l = povLayout(w / h);
      expect(l.x - l.half).toBeGreaterThan(0);
      expect(l.x + l.half).toBeLessThanOrEqual(1);
      const low = tapArea(l, 'low', w / h);
      const high = tapArea(l, 'high', w / h);
      expect(low.left + low.width).toBeLessThanOrEqual(high.left + 1e-9);
      for (const area of [low, high]) {
        expect((area.width / 100) * w).toBeGreaterThan(150);
        expect((area.height / 100) * h).toBeGreaterThan(130);
        expect(area.top + area.height).toBeCloseTo(100);
      }
    });

  it('a tap on the middle of a head lands in the middle, and one on the shell lands at its edge', () => {
    const l = povLayout(1.6);
    const at = (ndcX: number, ndcY: number) => tapPoint(l, 'low', ((ndcX + 1) / 2) * 1440, ((1 - ndcY) / 2) * 900, 1440, 900);
    expect(at(-l.x, l.y)[0]).toBeCloseTo(0);
    expect(at(-l.x, l.y)[1]).toBeCloseTo(0);
    const [u, v] = at(-l.x, -1);
    expect(Math.hypot(u, v)).toBeCloseTo(0.6);
    expect(v).toBeGreaterThan(0);
  });
});

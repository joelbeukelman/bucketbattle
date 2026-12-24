import { useGame } from '../src/store';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { aim, pick, FARTHEST } from '../src/scene/aim';
import { createGestures } from '../src/scene/gestures';

const record = () => {
  const log: string[] = [];
  const g = createGestures({ tap: (x, y) => log.push(`tap ${x},${y}`), look: (dx, dy) => log.push(`look ${dx},${dy}`), pinch: (k) => log.push(`pinch ${k.toFixed(2)}`) });
  return { log, g };
};

describe('fingers on the street', () => {
  it('counts a tap that wobbles, and never turns the camera with one finger', () => {
    const { log, g } = record();
    g.down({ id: 1, x: 100, y: 100 }, 0);
    g.move({ id: 1, x: 114, y: 122 });
    g.up({ id: 1 }, 200);
    expect(log).toEqual(['tap 114,122']);
  });

  it('steers while held, and stops when let go', () => {
    const { log, g } = record();
    g.down({ id: 1, x: 10, y: 10 }, 0);
    expect(g.steering(100)).toBeNull();
    expect(g.steering(200)).toEqual({ x: 10, y: 10 });
    g.move({ id: 1, x: 60, y: 10 });
    expect(g.steering(900)).toEqual({ x: 60, y: 10 });
    g.up({ id: 1 }, 1000);
    expect(g.steering(1001)).toBeNull();
    expect(log).toEqual([]);
  });

  it('looks and zooms with two fingers without walking anywhere, whichever lifts first', () => {
    const { log, g } = record();
    g.down({ id: 1, x: 0, y: 0 }, 0);
    g.down({ id: 2, x: 100, y: 0 }, 30);
    g.move({ id: 1, x: 20, y: 0 });
    expect(log).toEqual(['look 10,0', 'pinch 0.80']);
    g.up({ id: 1 }, 100);
    g.move({ id: 2, x: 300, y: 0 });
    expect(g.steering(500)).toBeNull();
    g.up({ id: 2 }, 120);
    expect(log).toHaveLength(2);
  });

  it('looks with the right mouse button', () => {
    const { log, g } = record();
    g.down({ id: 1, x: 0, y: 0, button: 2 }, 0);
    g.move({ id: 1, x: 5, y: 3 });
    g.up({ id: 1 }, 50);
    expect(log).toEqual(['look 5,3']);
  });
});

describe('where a tap goes', () => {
  const from = { x: 0, z: 0 };
  const eye = new THREE.Vector3(0, 4, -8);
  const ray = (x: number, y: number, z: number) => new THREE.Ray(eye.clone(), new THREE.Vector3(x, y, z).sub(eye).normalize());
  const shop = { x: -5, z: 10, w: 10, d: 10, height: 12 };

  it('is the ground you touch', () => {
    const [x, z] = aim(ray(3, 0, 5), { from, walls: [shop], people: [] });
    expect([x, z].map((v) => +v.toFixed(3))).toEqual([3, 5]);
  });
  it('is up to a wall, and that way for the sky', () => {
    expect(aim(ray(0, 6, 10), { from, walls: [shop], people: [] })[1]).toBeCloseTo(10);
    const [x, z] = aim(ray(8, 5, 0), { from, walls: [], people: [] });
    expect(Math.hypot(x, z)).toBeCloseTo(FARTHEST);
    expect(x).toBeCloseTo(z);
  });
  it('is in front of a musician you tap on, not behind them', () => {
    const [x, z] = aim(ray(0, 1.8, 9), { from, walls: [], people: [{ at: [0, 9], radius: 4 }] });
    expect(x).toBeCloseTo(0);
    expect(z).toBeCloseTo(9 - 2.4);
  });
  it('says who you tapped, from afar and when you are already with them', () => {
    const them = { at: [0, 9] as [number, number], radius: 4 };
    expect(pick(ray(0, 1.8, 9), { from, walls: [], people: [them] }).who).toBe(them);
    expect(pick(ray(0, 1.8, 9), { from: { x: 0, z: 6 }, walls: [], people: [them] }).who).toBe(them);
    expect(pick(ray(5, 0, 9), { from, walls: [], people: [them] }).who).toBeUndefined();
  });
});

describe('asking for a battle', () => {
  it('lasts until you go somewhere else', () => {
    const g = useGame.getState();
    g.setTarget([1, 2], 'deuce');
    expect(useGame.getState().asked).toBe('deuce');
    g.setTarget([5, 5]);
    expect(useGame.getState().asked).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cameraPose } from '../src/battle/transition';
import { ALL_FACES, CITY_FACES, facesFrom, FACES, setFaces, unitBox } from '../src/scene/instancing';
import { BIRD, birdPose, eyesPose, freeWay, nextView, VIEWS } from '../src/scene/views';

const at = { x: 10, z: 20, ground: 0.15, eye: 1.6 };

describe('views of the street', () => {
  it('goes round all three with one button', () => {
    let v = VIEWS[0]!;
    const seen = VIEWS.map(() => (v = nextView(v)));
    expect(new Set(seen).size).toBe(3);
    expect(v).toBe('city');
  });

  it("puts the bird's-eye view above and behind you, whichever way you face", () => {
    for (const heading of [0, 1, 2.5, -2]) {
      const { position } = birdPose(at, heading + Math.PI, BIRD.pitch, BIRD.distance, false, cameraPose());
      const ahead = (position.x - at.x) * Math.sin(heading) + (position.z - at.z) * Math.cos(heading);
      expect(ahead).toBeLessThan(-5);
      expect(position.y).toBeGreaterThan(at.eye + 3);
    }
  });

  it('looks out of your eyes the way you face', () => {
    const { position, target } = eyesPose(at, Math.PI / 2 + Math.PI, 0, true, cameraPose());
    expect(position.toArray()).toEqual([10, 1.75, 20]);
    expect(target.x).toBeGreaterThan(13);
    expect(target.z).toBeCloseTo(20);
  });

  it('stops the camera short of a wall, but not of a low roof it clears', () => {
    const from = new THREE.Vector3(0, 2, 0);
    const wall = { x: 4, z: -5, w: 10, d: 10, height: 12 };
    expect(freeWay(from, new THREE.Vector3(8, 6, 0), [wall])).toBeCloseTo(3.5 / 8);
    expect(freeWay(from, new THREE.Vector3(-8, 6, 0), [wall])).toBe(1);
    expect(freeWay(from, new THREE.Vector3(3, 6, 0), [wall])).toBe(1);
    expect(freeWay(new THREE.Vector3(0, 8, 0), new THREE.Vector3(8, 14, 0), [{ ...wall, height: 4 }])).toBe(1);
  });

  it('draws only the sides of a block that can be seen from where you are', () => {
    const block = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(40, 15, 30));
    expect(facesFrom(new THREE.Vector3(200, 100, 200), block)).toBe(CITY_FACES);
    expect(facesFrom(new THREE.Vector3(-100, 2, 15), block)).toBe(FACES.west | FACES.north | FACES.south | FACES.top);
    expect(facesFrom(new THREE.Vector3(20, 2, 15), block)).toBe(ALL_FACES);
    const g = unitBox();
    const whole = [...g.index!.array];
    setFaces(g, CITY_FACES);
    expect(g.drawRange.count).toBe(18);
    setFaces(g, ALL_FACES);
    expect(g.drawRange.count).toBe(36);
    expect([...g.index!.array]).toEqual(whole);
  });
});

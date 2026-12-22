import * as THREE from 'three';
import type { PropKit } from './props';

type P2 = [number, number];

/** Triangle-cheap flat paint. `up` lies on the ground (y in the points runs away from the viewer, -z). */
export function painter(k: PropKit) {
  const lay = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, up: boolean) => k.add(g, color, [x, y, z], up ? [-Math.PI / 2, 0, 0] : [0, 0, 0]);
  return {
    poly: (pts: P2[], color: string, at: [number, number, number], up = false) => lay(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), color, ...at, up),
    rect: (w: number, h: number, color: string, at: [number, number, number], up = false) => lay(new THREE.PlaneGeometry(w, h), color, ...at, up),
    disc: (r: number, color: string, at: [number, number, number], up = false, seg = 14, start = 0, len = Math.PI * 2) => lay(new THREE.CircleGeometry(r, seg, start, len), color, ...at, up),
    ring: (r: number, t: number, color: string, at: [number, number, number], up = false, seg = 28, start = 0, len = Math.PI * 2) => lay(new THREE.RingGeometry(r - t, r, seg, 1, start, len), color, ...at, up),
  };
}

import * as THREE from 'three';

export interface BoxInstance {
  /** Centre of the box base on the ground (x, y, z) and full size. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color?: THREE.ColorRepresentation;
  rotationY?: number;
}

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const col = new THREE.Color();

/** Write box placements into an InstancedMesh whose geometry is a unit box sitting on y=0. */
export function fillInstances(mesh: THREE.InstancedMesh, items: readonly BoxInstance[]) {
  items.forEach((it, i) => {
    q.setFromAxisAngle(up, it.rotationY ?? 0);
    m.compose(pos.set(it.x, it.y, it.z), q, scl.set(it.w, it.h, it.d));
    mesh.setMatrixAt(i, m);
    if (it.color !== undefined) mesh.setColorAt(i, col.set(it.color));
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/** Unit box with its base on y=0. */
export function unitBox(): THREE.BoxGeometry {
  return new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0) as THREE.BoxGeometry;
}

/** Sides of a box as bits, in the order BoxGeometry has them. */
export const FACES = { east: 1, west: 2, top: 4, under: 8, south: 16, north: 32 } as const;
export const ALL_FACES = 63;
/** What the city view can see, from +x +y +z (W5 fixes the angle): half the triangles of a box. */
export const CITY_FACES = FACES.east | FACES.top | FACES.south;
const BOX_INDEX = Array.from(new THREE.BoxGeometry().index!.array);

/** Draw only these sides of a unit box. Rewrites its index in place, so nothing is created or thrown away. */
export function setFaces(g: THREE.BufferGeometry, faces: number) {
  if (g.userData.faces === faces) return;
  g.userData.faces = faces;
  const index = g.index!;
  let n = 0;
  for (let side = 0; side < 6; side++) if (faces & (1 << side)) for (let i = 0; i < 6; i++) index.setX(n++, BOX_INDEX[side * 6 + i]!);
  index.needsUpdate = true;
  g.setDrawRange(0, n);
}

/** Undersides further away than this, in metres, are only a sliver. */
const UNDER = 28;
/** The sides of boxes inside `box` that anyone at `eye` could possibly see. */
export function facesFrom(eye: THREE.Vector3, box: THREE.Box3): number {
  const { min, max } = box;
  const away = Math.max(min.x - eye.x, eye.x - max.x, min.z - eye.z, eye.z - max.z);
  return (eye.x > min.x ? FACES.east : 0) | (eye.x < max.x ? FACES.west : 0) | (eye.z > min.z ? FACES.south : 0) | (eye.z < max.z ? FACES.north : 0) | (eye.y > min.y ? FACES.top : 0) | (eye.y < max.y && away < UNDER ? FACES.under : 0);
}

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

/** The three faces a camera at +x +y +z can see (W5 fixes the angle): half the triangles of a box. */
export function cameraBox(): THREE.BoxGeometry {
  const g = unitBox();
  // BoxGeometry index order: +x, -x, +y, -y, +z, -z, six indices each.
  const idx = Array.from(g.index!.array);
  g.setIndex([...idx.slice(0, 6), ...idx.slice(12, 18), ...idx.slice(24, 30)]);
  g.clearGroups();
  return g;
}

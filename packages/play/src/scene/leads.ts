import * as THREE from 'three';

/** Dog leads: thin dark lines, all in one draw, from each walker's hand to the collar. */
export function leadLines(most: number) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(most * 6), 3);
  position.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setDrawRange(0, 0);
  const object = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#1d1a1f' }));
  object.frustumCulled = false;
  return {
    object,
    set(points: Float32Array, count: number) {
      (position.array as Float32Array).set(points.subarray(0, count * 3));
      position.needsUpdate = true;
      geometry.setDrawRange(0, count);
    },
    dispose() {
      geometry.dispose();
      (object.material as THREE.Material).dispose();
    },
  };
}

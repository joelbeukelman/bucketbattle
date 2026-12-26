import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { JOINTS, type BoneName, type Rig } from './rig';
import type { MouthShape } from './parts/lips';
import { finishMaterial, noise, smoothNormals, type Finish } from './geometry';

/** Optional `mesh.userData.weights`: how a point (character space, rest pose) is shared between up to four joints, adding up to 1. */
export type Weigh = (p: THREE.Vector3) => [BoneName, number][];

/** Where the lips landed in a merged mesh, in points. */
interface Mouth {
  shape: MouthShape;
  from: number;
  size: number;
  /** From the head to character space, at rest. */
  at: THREE.Matrix4;
}

/**
 * Collapse the ~100 part meshes the builders make into a handful of draw calls
 * (art-threejs: draw-call-optimization). Each part's colour moves into a vertex colour,
 * parts are merged per surface finish, and everything on the rig becomes one SkinnedMesh
 * per finish, rigidly bound (weight 1, unless a part brings `weights`) to Mixamo-named bones so poses and future
 * animation clips still work. The ground-standing instrument stays a static mesh.
 *
 * Builders stay simple (one mesh per part); this runs once at the end of a build.
 */
export function consolidate(root: THREE.Group, pivots: Rig): { rig: Rig } {
  root.updateMatrixWorld(true);

  // Bones mirror the pivot hierarchy. JOINTS lists parents before children.
  const nameOf = new Map<THREE.Object3D, string>(JOINTS.map((b) => [pivots[b], b]));
  const bones = {} as Record<(typeof JOINTS)[number], THREE.Bone>;
  for (const name of JOINTS) {
    const pivot = pivots[name];
    const bone = new THREE.Bone();
    bone.name = pivot.name;
    bone.position.copy(pivot.position);
    Object.assign(bone.userData, pivot.userData);
    const parentName = pivot.parent ? nameOf.get(pivot.parent) : undefined;
    if (parentName) bones[parentName as keyof typeof bones].add(bone);
    bones[name] = bone;
  }

  const buckets = new Map<string, { skinned: boolean; finish: Finish; geos: THREE.BufferGeometry[]; mouth?: Mouth }>();
  const sources = new Set<THREE.Material>();
  const take = (mesh: THREE.Mesh, boneIndex: number | null) => {
    const m = mesh.material as THREE.MeshStandardMaterial;
    sources.add(m);
    const g = smoothNormals((mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrixWorld), mesh.geometry.userData.crease);
    const n = g.attributes.position!.count;
    g.deleteAttribute('uv');
    // Painted lofts bring their own facet colours; everything else takes the part's colour.
    const painted = g.attributes.color as THREE.BufferAttribute | undefined;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // A whisper of value change per part, so two pieces in the same colour still read apart.
      const k = 1 + (noise(sources.size, buckets.size, 3) - 0.5) * 0.03;
      const [r, gr, b] = painted ? [painted.getX(i), painted.getY(i), painted.getZ(i)] : [m.color.r, m.color.g, m.color.b];
      c.set([r * k, gr * k, b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (boneIndex !== null) {
      const idx = new Uint16Array(n * 4);
      const w = new Float32Array(n * 4);
      const weigh = mesh.userData.weights as Weigh | undefined;
      const p = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        const shares = weigh?.(p.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i)) ?? [];
        if (shares.length) shares.forEach(([b, k], j) => ((idx[i * 4 + j] = JOINTS.indexOf(b)), (w[i * 4 + j] = k)));
        else ((idx[i * 4] = boneIndex), (w[i * 4] = 1));
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    }
    const finish: Finish = (m.userData.finish as Finish) ?? 'matte';
    const key = `${boneIndex === null ? 'static' : 'skin'}:${finish === 'cloth' ? 'matte' : finish}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { skinned: boneIndex !== null, finish, geos: [] }));
    if (mesh.userData.mouth) b.mouth = { shape: mesh.userData.mouth, from: b.geos.reduce((sum, x) => sum + x.attributes.position!.count, 0), size: n, at: mesh.matrixWorld.clone() };
    b.geos.push(g);
  };

  JOINTS.forEach((name, i) => {
    for (const child of pivots[name].children) if (child instanceof THREE.Mesh) take(child, i);
  });
  const instrument = root.getObjectByName('instrument');
  instrument?.traverse((o) => {
    if (o instanceof THREE.Mesh) take(o, null);
  });

  // Drop the pivot/part hierarchy and its throwaway per-part geometry.
  const old = [pivots.Hips, ...(instrument ? [instrument] : [])];
  for (const o of old) {
    o.traverse((x) => {
      if (x instanceof THREE.Mesh) x.geometry.dispose();
    });
    root.remove(o);
  }

  root.add(bones.Hips);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(JOINTS.map((b) => bones[b]));
  for (const b of buckets.values()) {
    const geo = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const material = finishMaterial(b.finish);
    const mesh = b.skinned ? new THREE.SkinnedMesh(geo, material) : new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Bounds come from the bind pose; posed arms can leave them, and there are only a few draws.
    mesh.frustumCulled = false;
    root.add(mesh);
    if (b.mouth) bones.Head.userData.mouth = mouthMover(geo, b.mouth);
    if (mesh instanceof THREE.SkinnedMesh) mesh.bind(skeleton, new THREE.Matrix4());
  }
  // Per-part flat materials were only colour carriers and were never rendered.
  for (const m of sources) m.dispose();

  return { rig: bones };
}

/** Bends the lips where they ended up in the merged mesh, and sends only those points to the graphics card. */
function mouthMover(geo: THREE.BufferGeometry, { shape, from, size, at }: Mouth) {
  const all = geo.attributes.position as THREE.BufferAttribute;
  all.setUsage(THREE.DynamicDrawUsage);
  const points = new Float32Array(size * 3);
  let was = [NaN, NaN];
  return (curve: number, open: number) => {
    if (Math.abs(curve - was[0]!) < 0.004 && Math.abs(open - was[1]!) < 0.004) return;
    was = [curve, open];
    shape(curve, open, points);
    new THREE.BufferAttribute(points, 3).applyMatrix4(at);
    all.array.set(points, from * 3);
    all.clearUpdateRanges();
    all.addUpdateRange(from * 3, points.length);
    all.needsUpdate = true;
  };
}

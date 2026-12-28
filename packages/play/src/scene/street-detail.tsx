import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CURB_HEIGHT, type BlockLayout, type PlacedProp } from '@bb/world';
import { usePlay } from '../play-world';
import { palette } from '../palette';
import { useQuality } from '../quality';
import { applyCity } from './city-material';
import { fineTree, fineTrunk } from './fine-props';
import { fillInstances, type BoxInstance } from './instancing';
import { buildProp, PropKit, treeGeometry, trunkGeometry } from './props';
import { frameStats } from './Stats';

/**
 * Street furniture and trees, near and far (ADR-0021). Every block's props are merged into one mesh, as before; near the camera a block
 * swaps to its close-up build (fine-props.ts: rounded, with the small parts), and so does each tree. Which ones is worked out a few times
 * a second from how big they are on screen, nearest first, inside a triangle allowance: a fixed share per quality tier, and never more
 * than the last frame left under the budget (ARCHITECTURE §7). Close-up builds are made a block at a time, when first wanted.
 */

/** Shop fronts, which sit under their awnings, and things flat or all but flat on the ground: no shadow. */
const SHADOWLESS = /-(window|door|paint)$|^(manhole|pond|meadow)$/;
/** Pixels a metre from which the close-up build is worth drawing, and below which one already drawn goes back (no flicker at the edge). */
const NEAR_PX = { in: 16, out: 12 };
/** Most extra triangles the close-up builds may add, per quality tier (F6). */
const ALLOWANCE = { full: 36_000, mood: 24_000, clean: 10_000 } as const;
/** The whole frame stays this far under the triangle budget. */
const BUDGET = 300_000;
const MARGIN = 6_000;
/** What is already drawn close up may stay a little past the allowance, so the last block in doesn't flicker in and out. Under MARGIN. */
const SLACK = 4_000;
/** Seconds between two plans. */
const EVERY = 0.25;

interface Build {
  lit: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  /** Vertices of `lit` that cast shadows. */
  casts: number;
  triangles: number;
}
interface Chunk {
  props: PlacedProp[];
  box: THREE.Box3;
  plain: Build;
  fine: Build | null;
  near: boolean;
}

function build(props: PlacedProp[], fine: boolean): Build {
  const kit = new PropKit();
  kit.soft = true;
  kit.fine = fine;
  for (const p of props) {
    kit.quiet = SHADOWLESS.test(p.kind);
    buildProp(kit, p);
  }
  const { lit, glow, casts } = kit.build();
  return { lit, glow, casts, triangles: (lit.attributes.position?.count ?? 0) / 3 + (glow.attributes.position?.count ?? 0) / 3 };
}

/** Split by nearest block, so whatever is off screen or out of the sun's view is skipped whole. */
function byBlock(blocks: BlockLayout[], items: readonly PlacedProp[]): PlacedProp[][] {
  const out: PlacedProp[][] = blocks.map(() => []);
  for (const it of items) {
    let best = 0;
    let near = Infinity;
    blocks.forEach(({ outer: o }, i) => {
      const d = Math.max(Math.abs(it.x - o.x - o.w / 2) - o.w / 2, Math.abs(it.z - o.z - o.d / 2) - o.d / 2);
      if (d < near) [best, near] = [i, d];
    });
    out[best]!.push(it);
  }
  return out.filter((l) => l.length);
}

const merge = (list: THREE.BufferGeometry[]) => {
  const some = list.filter((g) => g.attributes.position);
  return some.length ? mergeGeometries(some)! : new THREE.BufferGeometry();
};

/** Hue, saturation and lightness steps around the environment's foliage colour, so no two neighbours match. */
const CANOPY_SHIFTS: [number, number, number][] = [[0, 0, 0], [-0.04, 0.05, 0.06], [0.02, 0, -0.05], [-0.09, 0.15, 0.08], [0.01, -0.05, 0.04]];
/** The odd tree has turned (REF-006). */
const AUTUMN = '#b8623a';

const frustum = new THREE.Frustum();
const projection = new THREE.Matrix4();
const sphere = new THREE.Sphere();
const point = new THREE.Vector3();

export function StreetFurniture() {
  const { layout, environment: { surfaces } } = usePlay();
  const tier = useQuality((s) => s.tier);

  // -------------------------------------------------------------------------------------------------------------- props, by block
  const chunks = useMemo<Chunk[]>(
    () =>
      byBlock(layout.blocks, layout.props).map((props) => {
        const box = new THREE.Box3();
        for (const p of props) box.expandByPoint(point.set(p.x, p.y, p.z));
        box.expandByScalar(2.2);
        box.max.y += 3;
        return { props, box, plain: build(props, false), fine: null, near: false };
      }),
    [layout],
  );
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const glowMesh = useRef<THREE.Mesh>(null!);
  const glow = useMemo(() => merge(chunks.map((c) => c.plain.glow)), [chunks]);
  useEffect(
    () => () => {
      for (const c of chunks) for (const b of [c.plain, c.fine]) if (b) [b.lit, b.glow].forEach((g) => g.dispose());
      glowMesh.current?.geometry.dispose();
      glow.dispose();
    },
    [chunks, glow],
  );
  const litMat = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), { cutaway: true }), []);
  const glowMat = useMemo(() => applyCity(new THREE.MeshBasicMaterial({ vertexColors: true }), { cutaway: true }), []);

  // ------------------------------------------------------------------------------------------------------------------------ trees
  const geo = useMemo(() => {
    const canopy = new PropKit();
    canopy.soft = true;
    fineTree(canopy);
    const trunk = new PropKit();
    trunk.soft = true;
    fineTrunk(trunk, palette.trunk);
    const plain = { canopy: soften(treeGeometry()), trunk: soften(trunkGeometry(palette.trunk)) };
    const fine = { canopy: canopy.build().lit, trunk: trunk.build().lit };
    const tris = (g: THREE.BufferGeometry) => g.attributes.position!.count / 3;
    return { plain, fine, extra: tris(fine.canopy) + tris(fine.trunk) - tris(plain.canopy) - tris(plain.trunk) };
  }, []);
  useEffect(() => () => [geo.plain.canopy, geo.plain.trunk, geo.fine.canopy, geo.fine.trunk].forEach((g) => g.dispose()), [geo]);
  const trees = useMemo(
    () =>
      layout.trees.map((t, i) => {
        const at = { x: t.x, z: t.z, y: CURB_HEIGHT, w: t.scale * 1.15, h: t.scale * 1.15, d: t.scale * 1.15 };
        const color = new THREE.Color(t.autumn ? AUTUMN : surfaces.canopy).offsetHSL(...CANOPY_SHIFTS[(i * 5) % CANOPY_SHIFTS.length]!);
        return { top: { ...at, rotationY: i * 1.7, color } as BoxInstance, trunk: { ...at, rotationY: 0 } as BoxInstance };
      }),
    [layout, surfaces.canopy],
  );
  const [nearTrees, setNearTrees] = useState<ReadonlySet<number>>(() => new Set());
  const treeMat = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { sway: true, cutaway: true }), []);
  const trunkMat = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), {}), []);
  useEffect(() => () => [litMat, glowMat, treeMat, trunkMat].forEach((m) => m.dispose()), [litMat, glowMat, treeMat, trunkMat]);

  // ------------------------------------------------------------------------------------------------------------------- the plan
  const plan = useRef({ wait: 0, extra: 0, building: false });
  useFrame(({ camera, size }, dt) => {
    const s = plan.current;
    if ((s.wait -= dt) > 0) return;
    s.wait = EVERY;
    const cam = camera as THREE.PerspectiveCamera;
    const pxPerMetre = size.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov ?? 30) / 2));
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // What the last frame drew without the close-up builds; with none on screen this is the frame itself.
    const without = Math.max(0, frameStats.triangles - s.extra);
    let left = Math.min(ALLOWANCE[tier], frameStats.triangles ? BUDGET - MARGIN - without : ALLOWANCE[tier]);

    type Want = { px: number; extra: number; near: boolean; take: () => void };
    const wants: Want[] = [];
    const wantNear = new Array<boolean>(chunks.length).fill(false);
    const treeNear = new Set<number>();
    chunks.forEach((c, i) => {
      if (!frustum.intersectsBox(c.box)) return;
      const px = pxPerMetre / Math.max(1, c.box.distanceToPoint(cam.position));
      if (px < (c.near ? NEAR_PX.out : NEAR_PX.in)) return;
      wants.push({ px, extra: c.fine ? c.fine.triangles - c.plain.triangles : 2_500, near: c.near, take: () => (wantNear[i] = true) });
    });
    trees.forEach((t, i) => {
      sphere.set(point.set(t.top.x, 3 * t.top.h, t.top.z), 3 * t.top.h);
      if (!frustum.intersectsSphere(sphere)) return;
      const px = pxPerMetre / Math.max(1, sphere.distanceToPoint(cam.position) + sphere.radius);
      if (px < (nearTrees.has(i) ? NEAR_PX.out : NEAR_PX.in)) return;
      wants.push({ px, extra: geo.extra, near: nearTrees.has(i), take: () => treeNear.add(i) });
    });
    wants.sort((a, b) => b.px - a.px);
    for (const w of wants) {
      if (w.extra > left + (w.near ? SLACK : 0)) continue;
      left -= w.extra;
      w.take();
    }

    // Props: swap the blocks whose close-up build is ready; queue the first one that isn't.
    let changed = false;
    let missing = -1;
    chunks.forEach((c, i) => {
      const want = wantNear[i]! && c.fine !== null;
      if (wantNear[i] && !c.fine && missing < 0) missing = i;
      if (want === c.near) return;
      c.near = want;
      changed = true;
      const mesh = meshes.current[i];
      if (mesh) mesh.geometry = (want ? c.fine! : c.plain).lit;
    });
    if (changed) {
      const old = glowMesh.current.geometry;
      glowMesh.current.geometry = merge(chunks.map((c) => (c.near ? c.fine! : c.plain).glow));
      if (old !== glow) old.dispose();
    }
    if (missing >= 0 && !s.building) {
      s.building = true;
      // Off this frame: a block's close-up build takes a few milliseconds.
      setTimeout(() => {
        const c = chunks[missing]!;
        if (!c.fine && chunks === chunksRef.current) c.fine = build(c.props, true);
        s.building = false;
        s.wait = 0;
      }, 0);
    }
    // What the close-up builds really add now: blocks still waiting for theirs add nothing yet.
    s.extra = chunks.reduce((n, c) => n + (c.near && c.fine ? c.fine.triangles - c.plain.triangles : 0), treeNear.size * geo.extra);
    if (treeNear.size !== nearTrees.size || [...treeNear].some((i) => !nearTrees.has(i))) setNearTrees(treeNear);
  });
  const chunksRef = useRef(chunks);
  chunksRef.current = chunks;

  const [farTops, farTrunks, nearTops, nearTrunks] = useMemo(() => {
    const far = trees.filter((_, i) => !nearTrees.has(i));
    const near = trees.filter((_, i) => nearTrees.has(i));
    return [far.map((t) => t.top), far.map((t) => t.trunk), near.map((t) => t.top), near.map((t) => t.trunk)];
  }, [trees, nearTrees]);

  return (
    <>
      {chunks.map((c, i) => (
        <mesh
          key={i}
          ref={(m) => void (meshes.current[i] = m)}
          geometry={(c.near && c.fine ? c.fine : c.plain).lit}
          material={litMat}
          castShadow
          receiveShadow
          onBeforeShadow={() => {
            const g = meshes.current[i]!.geometry;
            g.setDrawRange(0, castsOf(c, g));
          }}
          onAfterShadow={() => meshes.current[i]!.geometry.setDrawRange(0, Infinity)}
        />
      ))}
      <mesh ref={glowMesh} geometry={glow} material={glowMat} />
      <Instances geometry={geo.plain.trunk} material={trunkMat} items={farTrunks} capacity={trees.length} />
      <Instances geometry={geo.plain.canopy} material={treeMat} items={farTops} capacity={trees.length} />
      <Instances geometry={geo.fine.trunk} material={trunkMat} items={nearTrunks} capacity={trees.length} />
      <Instances geometry={geo.fine.canopy} material={treeMat} items={nearTops} capacity={trees.length} />
    </>
  );
}

const castsOf = (c: Chunk, g: THREE.BufferGeometry) => (c.fine && g === c.fine.lit ? c.fine.casts : c.plain.casts);

/** The far trees were built for flat shading: give them soft normals too, as one part (their lumps barely touch). */
function soften(g: THREE.BufferGeometry) {
  const colors = g.attributes.color!.clone();
  const k = new PropKit();
  k.soft = true;
  k.add(g, '#ffffff');
  const out = k.build().lit;
  // `add` painted it white: keep the colours the far build had.
  out.setAttribute('color', colors);
  return out;
}

/** Room for `capacity`, so trees moving between near and far never rebuild the mesh. */
function Instances({ geometry, material, items, capacity }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: BoxInstance[]; capacity: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => fillInstances(ref.current, items), [items]);
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(1, capacity)]} castShadow receiveShadow visible={items.length > 0} />;
}

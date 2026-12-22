import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CURB_HEIGHT, type BlockLayout, type BuildingLot, type OpenLot } from '@bb/world';
import { usePlay } from '../play-world';
import { facadeColor, glowing, landmarkSign, openGround, palette, wallColor } from '../palette';
import { applyCity, cityUniforms, type CityMaterialOptions } from './city-material';
import { acGeometry, buildProp, PropKit, tankGeometry, treeGeometry, trunkGeometry } from './props';
import { cameraBox, fillInstances, unitBox, type BoxInstance } from './instancing';
import { useGame } from '../store';

/**
 * The whole city, built from WorldLayout. Everything repeated is instanced, so draw
 * calls scale with the number of *kinds* of things, not their count (ARCHITECTURE §4.2).
 */
export function City({ onGround, tap = true }: { onGround?: (x: number, z: number, ray: THREE.Ray) => void; /** Off when it is only a backdrop. */ tap?: boolean }) {
  const { layout, environment: { surfaces } } = usePlay();
  const setTarget = useGame((s) => s.setTarget);
  const [buildings, opens] = useMemo(() => {
    const lots = layout.blocks.flatMap((b) => b.lots);
    return [lots.filter((l): l is BuildingLot => l.kind === 'building'), lots.filter((l): l is OpenLot => l.kind === 'open')];
  }, [layout]);
  const pads = useMemo(() => opens.map((l) => ({ ...center(l.rect), y: CURB_HEIGHT, h: 0.04, color: openGround[l.feature] })), [opens]);
  const { bounds } = layout;
  const asphalt = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ color: surfaces.asphalt, roughness: 0.95 }), { ground: 'asphalt' }), [surfaces.asphalt]);
  useEffect(() => void cityUniforms.uBBRoof.value.set(surfaces.roof), [surfaces.roof]);

  return (
    <group>
      {/* Asphalt everywhere; blocks sit on top as raised islands. Also the only tap-to-move target,
          so a tap costs one ray-plane test instead of raycasting the whole city.
          Editors pass `onGround` to pick a spot instead of walking there. */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[bounds.w / 2, 0, bounds.d / 2]}
        receiveShadow
        onPointerDown={(e) => {
          if (!tap || onGround || e.button !== 0) return;
          e.stopPropagation();
          setTarget([e.point.x, e.point.z]);
        }}
        // `delta` is how far the pointer travelled: ignore the end of an orbit drag.
        onClick={(e) => onGround && e.delta < 5 && onGround(e.point.x, e.point.z, e.ray)}
      >
        <planeGeometry args={[bounds.w + 400, bounds.d + 400]} />
        <primitive object={asphalt} attach="material" />
      </mesh>
      <Islands />
      <Boxes receiveShadow ground="asphalt" items={pads} />
      <Buildings buildings={buildings} />
      {/* Editors look from every side; the game's camera never sees the back of anything. */}
      <Facades facing={!onGround} />
      <RoofProps />
      <StreetProps />
      <Markings />
      <Trees />
      {buildings.filter((b) => b.roofSign).map((b) => <LandmarkSigns key={`${b.seed}-${b.rect.x}-${b.rect.z}`} lot={b} />)}
    </group>
  );
}

function center(r: { x: number; z: number; w: number; d: number }) {
  return { x: r.x + r.w / 2, z: r.z + r.d / 2, w: r.w, d: r.d };
}

function Boxes({ items, castShadow, receiveShadow, facing, flat, ...opts }: { items: BoxInstance[]; castShadow?: boolean; receiveShadow?: boolean; /** Drop the three sides the fixed camera never sees. */ facing?: boolean; /** Paint: only the top. */ flat?: boolean } & CityMaterialOptions) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => (flat ? new THREE.PlaneGeometry().rotateX(-Math.PI / 2).translate(0, 1, 0) : facing ? cameraBox() : unitBox()), [facing, flat]);
  const { cutaway, ground } = opts;
  const material = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ roughness: 0.9, ...(facing && { shadowSide: THREE.DoubleSide }) }), { cutaway, ground }), [cutaway, ground, facing]);
  useLayoutEffect(() => fillInstances(ref.current, items), [items]);
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(1, items.length)]} castShadow={castShadow} receiveShadow={receiveShadow} />;
}

/** Rounded block islands (REF-001): a pale kerb with the paved sidewalk set just inside it. */
function Islands() {
  const { layout, environment: { surfaces } } = usePlay();
  const kerbs = useRef<THREE.InstancedMesh>(null!);
  const paving = useRef<THREE.InstancedMesh>(null!);
  const { w, d } = layout.blocks[0]!.outer;
  const [kerbGeo, paveGeo] = useMemo(() => [slab(w, d, 1.9, CURB_HEIGHT), slab(w - 0.7, d - 0.7, 1.6, CURB_HEIGHT + 0.005)], [w, d]);
  const [kerbMat, paveMat] = useMemo(
    () => [
      applyCity(new THREE.MeshStandardMaterial({ color: palette.curb, roughness: 0.9 })),
      applyCity(new THREE.MeshStandardMaterial({ color: surfaces.sidewalk, roughness: 0.95 }), { ground: 'pavers' }),
    ],
    [surfaces.sidewalk],
  );
  useLayoutEffect(() => {
    const at = layout.blocks.map((b) => ({ x: b.outer.x + b.outer.w / 2, y: 0, z: b.outer.z + b.outer.d / 2, w: 1, h: 1, d: 1 }));
    fillInstances(kerbs.current, at);
    fillInstances(paving.current, at);
  }, [layout, kerbGeo, paveMat]);
  return (
    <>
      <instancedMesh ref={kerbs} args={[kerbGeo, kerbMat, layout.blocks.length]} receiveShadow />
      <instancedMesh ref={paving} args={[paveGeo, paveMat, layout.blocks.length]} receiveShadow />
    </>
  );
}

function slab(w: number, d: number, r: number, h: number) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = d / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
}

function Buildings({ buildings }: { buildings: BuildingLot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => wallBox(), []);
  const material = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), { cutaway: true, ground: 'building' }), []);
  useLayoutEffect(() => {
    // Inset 0.3 m so neighbouring lots read as separate buildings.
    fillInstances(ref.current, buildings.map((b) => ({ ...center(b.rect), w: b.rect.w - 0.6, d: b.rect.d - 0.6, y: CURB_HEIGHT, h: b.height, color: wallColor(b.theme, b.tint) })));
  }, [buildings]);
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(1, buildings.length)]} castShadow receiveShadow />;
}

/** Unit box with a grey roof and walls that darken toward the street (cheap ambient occlusion). */
function wallBox() {
  const g = unitBox();
  const p = g.attributes.position!;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const roof = i >= 8 && i < 12;
    colors.set(roof ? [0.62, 0.58, 0.62] : p.getY(i) > 0.5 ? [1.06, 1.04, 1] : [0.8, 0.76, 0.82], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Windows, shopfronts, cornices, fire escapes: one instanced draw per block for matte, one for all glowing glass. */
function Facades({ facing }: { facing: boolean }) {
  const { layout } = usePlay();
  const [matte, glow] = useMemo(() => {
    const boxes = (list: typeof layout.facades) => list.map((p) => ({ ...p, color: facadeColor(p) }));
    return [byBlock(layout.blocks, layout.facades.filter((p) => !glowing(p))).map(boxes), boxes(layout.facades.filter(glowing))];
  }, [layout]);
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => (facing ? cameraBox() : unitBox()), [facing]);
  // Above 1 only slightly, so lit windows glow without washing out.
  const material = useMemo(() => applyCity(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1, 0.92) }), { cutaway: true }), []);
  useLayoutEffect(() => fillInstances(ref.current, glow), [glow]);
  return (
    <>
      {matte.map((items, i) => <Boxes key={i} items={items} facing={facing} cutaway castShadow receiveShadow />)}
      <instancedMesh ref={ref} args={[geometry, material, Math.max(1, glow.length)]} />
    </>
  );
}

function RoofProps() {
  const { layout } = usePlay();
  const [boxes, acs, tanks] = useMemo(() => {
    const at = (p: (typeof layout.roofProps)[number]) => ({ x: p.x + p.w / 2, z: p.z + p.d / 2, y: p.y + CURB_HEIGHT, w: p.w, d: p.d, h: p.h });
    const of = (...k: string[]) => layout.roofProps.filter((p) => k.includes(p.kind));
    return [
      of('vent', 'antenna').map((p) => ({ ...at(p), color: p.kind === 'antenna' ? '#4a4854' : '#a39a96' })),
      of('ac').map(at),
      of('tank').map(at),
    ];
  }, [layout]);
  const acGeo = useMemo(acGeometry, []);
  const tankGeo = useMemo(tankGeometry, []);
  return (
    <>
      <Boxes items={boxes} castShadow cutaway />
      <Kit geometry={acGeo} items={acs} cutaway castShadow />
      <Kit geometry={tankGeo} items={tanks} cutaway castShadow />
    </>
  );
}

/** Instances of a vertex-coloured kit piece; `color` tints it. */
function Kit({ geometry, items, castShadow, receiveShadow, cutaway, sway }: { geometry: THREE.BufferGeometry; items: BoxInstance[]; castShadow?: boolean; receiveShadow?: boolean } & CityMaterialOptions) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const material = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), { cutaway, sway }), [cutaway, sway]);
  useLayoutEffect(() => fillInstances(ref.current, items), [items]);
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(1, items.length)]} castShadow={castShadow} receiveShadow={receiveShadow} />;
}

/** Split by nearest block, so whatever is off screen or out of the sun's view is skipped whole. */
function byBlock<T extends { x: number; z: number }>(blocks: BlockLayout[], items: readonly T[]): T[][] {
  const out: T[][] = blocks.map(() => []);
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

/** All street furniture and stage dressing, merged: one lit draw per block, one glowing draw for all. */
function StreetProps() {
  const { layout } = usePlay();
  const { chunks, glow } = useMemo(() => {
    const built = byBlock(layout.blocks, layout.props).map((props) => {
      const kit = new PropKit();
      props.forEach((p) => buildProp(kit, p));
      return kit.build();
    });
    const glows = built.map((b) => b.glow).filter((g) => g.attributes.position);
    const merged = glows.length ? mergeGeometries(glows)! : new THREE.BufferGeometry();
    glows.forEach((g) => g.dispose());
    return { chunks: built.map((b) => b.lit), glow: merged };
  }, [layout]);
  useEffect(() => () => [...chunks, glow].forEach((g) => g.dispose()), [chunks, glow]);
  const litMat = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 }), { cutaway: true }), []);
  const glowMat = useMemo(() => applyCity(new THREE.MeshBasicMaterial({ vertexColors: true }), { cutaway: true }), []);
  return (
    <>
      {chunks.map((lit, i) => <mesh key={i} geometry={lit} material={litMat} castShadow receiveShadow />)}
      <mesh geometry={glow} material={glowMat} />
    </>
  );
}

const patch = new THREE.Color();
function Markings() {
  const { layout, environment: { surfaces } } = usePlay();
  const items = useMemo(
    () => layout.markings.map((m) => ({ x: m.x + m.w / 2, z: m.z + m.d / 2, y: m.kind === 'patch' ? 0.002 : 0.01, w: m.w, d: m.d, h: 0.01, color: m.kind === 'center' ? surfaces.center : m.kind === 'patch' ? patch.set(surfaces.asphalt).offsetHSL(0, 0, Math.floor(m.x * 7) % 2 ? -0.04 : 0.04).clone() : surfaces.paint })),
    [layout, surfaces],
  );
  return <Boxes items={items} receiveShadow flat />;
}

/** Hue, saturation and lightness steps around the environment's foliage colour, so no two neighbours match. */
const CANOPY_SHIFTS: [number, number, number][] = [[0, 0, 0], [-0.04, 0.05, 0.06], [0.02, 0, -0.05], [-0.09, 0.15, 0.08], [0.01, -0.05, 0.04]];

/** The odd tree has turned (REF-006). */
const AUTUMN = '#b8623a';

function Trees() {
  const { layout, environment: { surfaces } } = usePlay();
  const canopy = useMemo(treeGeometry, []);
  const trunk = useMemo(() => trunkGeometry(palette.trunk), []);
  const [tops, trunks] = useMemo(() => {
    const at = layout.trees.map((t, i) => ({ x: t.x, z: t.z, y: CURB_HEIGHT, w: t.scale * 1.15, h: t.scale * 1.15, d: t.scale * 1.15, rotationY: i * 1.7 }));
    return [at.map((a, i) => ({ ...a, color: new THREE.Color(layout.trees[i]!.autumn ? AUTUMN : surfaces.canopy).offsetHSL(...CANOPY_SHIFTS[(i * 5) % CANOPY_SHIFTS.length]!) })), at.map((a) => ({ ...a, rotationY: 0 }))];
  }, [layout, surfaces.canopy]);
  return (
    <>
      <Kit geometry={trunk} items={trunks} castShadow receiveShadow />
      <Kit geometry={canopy} items={tops} castShadow receiveShadow sway cutaway />
    </>
  );
}

/** Landmark name on the roof (W10) and over the front door. Canvas texture, no font download. */
function LandmarkSigns({ lot }: { lot: BuildingLot }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = landmarkSign[lot.landmark ?? ''] ?? '#333';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lot.roofSign ?? '', 256, 68);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [lot]);
  const material = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }), { cutaway: true }), [texture]);
  useEffect(() => () => {
    texture.dispose();
    material.dispose();
  }, [texture, material]);
  // Lettering on the front only: the other five sides sample the plain corner of the texture.
  const board = useMemo(() => {
    const g = new THREE.BoxGeometry(4.4, 1.1, 0.12);
    const uv = g.attributes.uv!;
    for (let i = 0; i < uv.count; i++) if (i < 16 || i > 19) uv.setXY(i, 0.01, 0.01);
    return g;
  }, []);
  useEffect(() => () => board.dispose(), [board]);
  const w = Math.min(lot.rect.w - 1.5, 12);
  // Text runs along x and reads upright for a camera looking from +x+z.
  const shop = lot.landmark === 'vinyl-shop' || lot.landmark === 'music-store';
  const cx = lot.rect.x + lot.rect.w / 2;
  return (
    <>
      <mesh material={material} position={[cx, lot.height + CURB_HEIGHT + 0.06, lot.rect.z + 1 + w / 8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w, w / 4]} />
      </mesh>
      {/* Over the front door, sitting on the shop's sign band. */}
      <mesh material={material} position={[cx, CURB_HEIGHT + (shop ? 3.15 : 3.4), lot.rect.z + lot.rect.d - 0.3 + 0.28]}>
        <primitive object={board} attach="geometry" />
      </mesh>
    </>
  );
}

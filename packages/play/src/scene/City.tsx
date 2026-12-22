import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CURB_HEIGHT, type BlockLayout, type BuildingLot, type OpenLot, type WorldLayout } from '@bb/world';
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
export function City({ onGround }: { onGround?: (x: number, z: number, ray: THREE.Ray) => void }) {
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
          if (onGround || e.button !== 0) return;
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
      <Boxes receiveShadow items={pads} ground="asphalt" />
      <Buildings buildings={buildings} />
      {/* Editors look from every side; the game's camera never sees the back of anything. */}
      <Facades facing={!onGround} />
      <RoofProps />
      <StreetProps />
      <GardenBeds opens={opens} />
      <Markings />
      <Trees />
      {buildings.filter((b) => b.roofSign).map((b) => <LandmarkSigns key={`${b.seed}-${b.rect.x}-${b.rect.z}`} lot={b} />)}
    </group>
  );
}

function center(r: { x: number; z: number; w: number; d: number }) {
  return { x: r.x + r.w / 2, z: r.z + r.d / 2, w: r.w, d: r.d };
}

function Boxes({ items, castShadow, receiveShadow, facing, ...opts }: { items: BoxInstance[]; castShadow?: boolean; receiveShadow?: boolean; /** Drop the three sides the fixed camera never sees. */ facing?: boolean } & CityMaterialOptions) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => (facing ? cameraBox() : unitBox()), [facing]);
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

/** Split into pairs of neighbouring blocks, so whatever is off screen (and out of the shadow) is never drawn. Smaller chunks cost too many draw calls zoomed out. */
function byArea<T extends { x: number; z: number }>(blocks: BlockLayout[], items: readonly T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const it of items) {
    let best = 0;
    let least = Infinity;
    blocks.forEach(({ outer: o }, i) => {
      const dist = Math.max(o.x - it.x, it.x - o.x - o.w, o.z - it.z, it.z - o.z - o.d);
      if (dist < least) [best, least] = [i, dist];
    });
    const { row, col } = blocks[best]!;
    const key = `${row},${col >> 1}`;
    const g = groups.get(key);
    if (g) g.push(it);
    else groups.set(key, [it]);
  }
  return [...groups.values()];
}

/** Windows, shopfronts, cornices, fire escapes: per block, one instanced draw for matte, one for glowing glass. */
function Facades({ facing }: { facing: boolean }) {
  const { layout } = usePlay();
  const groups = useMemo(() => byArea(layout.blocks, layout.facades), [layout]);
  // Above 1 only slightly, so lit windows glow without washing out.
  const glass = useMemo(() => applyCity(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1, 0.92) }), { cutaway: true }), []);
  return <>{groups.map((g, i) => <AreaFacades key={i} pieces={g} facing={facing} glass={glass} />)}</>;
}

function AreaFacades({ pieces, facing, glass }: { pieces: WorldLayout['facades']; facing: boolean; glass: THREE.Material }) {
  const [matte, glow] = useMemo(() => {
    const boxes = (list: typeof pieces) => list.map((p) => ({ ...p, color: facadeColor(p) }));
    return [boxes(pieces.filter((p) => !glowing(p))), boxes(pieces.filter(glowing))];
  }, [pieces]);
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => (facing ? cameraBox() : unitBox()), [facing]);
  useLayoutEffect(() => fillInstances(ref.current, glow), [glow, geometry]);
  return (
    <>
      <Boxes items={matte} facing={facing} cutaway castShadow receiveShadow />
      <instancedMesh ref={ref} args={[geometry, glass, Math.max(1, glow.length)]} />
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

/** Street furniture, stage dressing and the open lots' equipment, merged per block: one lit draw, one glowing draw. */
function StreetProps() {
  const { layout } = usePlay();
  const chunks = useMemo(
    () =>
      byArea(layout.blocks, layout.props).map((props) => {
        const kit = new PropKit();
        props.forEach((p) => buildProp(kit, p));
        return kit.build();
      }),
    [layout],
  );
  useEffect(() => () => chunks.forEach(({ lit, glow }) => {
    lit.dispose();
    glow.dispose();
  }), [chunks]);
  const litMat = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 }), { cutaway: true }), []);
  const glowMat = useMemo(() => applyCity(new THREE.MeshBasicMaterial({ vertexColors: true }), { cutaway: true }), []);
  return (
    <>
      {chunks.map(({ lit, glow }, i) => (
        <group key={i}>
          <mesh geometry={lit} material={litMat} castShadow receiveShadow />
          {glow.attributes.position && <mesh geometry={glow} material={glowMat} />}
        </group>
      ))}
    </>
  );
}

/** Raised beds for community gardens; the other open lots are dressed by `groundsFor`. */
function GardenBeds({ opens }: { opens: OpenLot[] }) {
  const items = useMemo(() => {
    const out: BoxInstance[] = [];
    const y = CURB_HEIGHT + 0.04;
    for (const l of opens)
      if (l.feature === 'garden')
        for (let i = 0; i < 6; i++) out.push({ x: l.rect.x + 4 + ((i % 3) * (l.rect.w - 8)) / 2, z: l.rect.z + 5 + Math.floor(i / 3) * (l.rect.d - 10), y, w: 5, h: 0.4, d: 2.5, color: '#7a5b45' });
    return out;
  }, [opens]);
  return items.length ? <Boxes items={items} castShadow receiveShadow cutaway /> : null;
}

const patch = new THREE.Color();
function Markings() {
  const { layout, environment: { surfaces } } = usePlay();
  const items = useMemo(
    () => layout.markings.map((m) => ({ x: m.x + m.w / 2, z: m.z + m.d / 2, y: m.kind === 'patch' ? 0.002 : 0.01, w: m.w, d: m.d, h: 0.01, color: m.kind === 'center' ? surfaces.center : m.kind === 'patch' ? patch.set(surfaces.asphalt).offsetHSL(0, 0, Math.floor(m.x * 7) % 2 ? -0.04 : 0.04).clone() : surfaces.paint })),
    [layout, surfaces],
  );
  return <Boxes items={items} receiveShadow />;
}

/** Hue, saturation and lightness steps around the environment's foliage colour, so no two neighbours match. */
const CANOPY_SHIFTS: [number, number, number][] = [[0, 0, 0], [-0.04, 0.05, 0.06], [0.02, 0, -0.05], [-0.09, 0.15, 0.08], [0.01, -0.05, 0.04]];

function Trees() {
  const { layout, environment: { surfaces } } = usePlay();
  const canopy = useMemo(treeGeometry, []);
  const trunk = useMemo(() => trunkGeometry(palette.trunk), []);
  const [tops, trunks] = useMemo(() => {
    const at = layout.trees.map((t, i) => ({ x: t.x, z: t.z, y: CURB_HEIGHT, w: t.scale * 1.15, h: t.scale * 1.15, d: t.scale * 1.15, rotationY: i * 1.7 }));
    return [at.map((a, i) => ({ ...a, color: new THREE.Color(surfaces.canopy).offsetHSL(...CANOPY_SHIFTS[(i * 5) % CANOPY_SHIFTS.length]!) })), at.map((a) => ({ ...a, rotationY: 0 }))];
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
      <mesh material={material} position={[cx, CURB_HEIGHT + (shop ? 3.15 : 3.4), lot.rect.z + lot.rect.d - 0.3 + 0.2]} castShadow>
        <boxGeometry args={[4.4, 1.1, 0.12]} />
      </mesh>
    </>
  );
}

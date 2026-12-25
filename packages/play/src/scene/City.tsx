import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, CURB_HEIGHT, hashSeed, isShop, type BlockLayout, type BuildingLot, type OpenLot, type WorldLayout } from '@bb/world';
import { usePlay } from '../play-world';
import { facadeColor, glowing, landmarkSign, openGround, palette, wallColor } from '../palette';
import { applyCity, cityUniforms, type CityMaterialOptions } from './city-material';
import { acGeometry, buildProp, PropKit, tankGeometry, treeGeometry, trunkGeometry } from './props';
import { ALL_FACES, CITY_FACES, facesFrom, fillInstances, setFaces, unitBox, type BoxInstance } from './instancing';
import { useGame } from '../store';

/**
 * The whole city, built from WorldLayout. Everything repeated is instanced, so draw
 * calls scale with the number of *kinds* of things, not their count (ARCHITECTURE §4.2).
 */
export function City({ onGround, tap = true }: { onGround?: (x: number, z: number, ray: THREE.Ray) => void; /** Off when it is only a backdrop. */ tap?: boolean }) {
  const { layout, environment: { surfaces } } = usePlay();
  const [buildings, opens] = useMemo(() => {
    const lots = layout.blocks.flatMap((b) => b.lots);
    return [lots.filter((l): l is BuildingLot => l.kind === 'building'), lots.filter((l): l is OpenLot => l.kind === 'open')];
  }, [layout]);
  const signed = useMemo(() => buildings.filter((b) => b.roofSign), [buildings]);
  const pads = useMemo(() => opens.map((l) => ({ ...center(l.rect), y: CURB_HEIGHT, h: 0.04, color: openGround[l.feature] })), [opens]);
  const { bounds } = layout;
  const asphalt = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ color: surfaces.asphalt, roughness: 0.95 }), { ground: 'asphalt' }), [surfaces.asphalt]);
  useEffect(() => void cityUniforms.uBBRoof.value.set(surfaces.roof), [surfaces.roof]);

  return (
    <group>
      {/* Asphalt everywhere; blocks sit on top as raised islands. Editors pass `onGround` to pick a spot on it;
          in the game CameraRig works out where a tap goes. */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[bounds.w / 2, 0, bounds.d / 2]}
        receiveShadow
        // `delta` is how far the pointer travelled: ignore the end of an orbit drag.
        onClick={onGround && ((e) => void (e.delta < 5 && onGround(e.point.x, e.point.z, e.ray)))}
      >
        <planeGeometry args={[bounds.w + 400, bounds.d + 400]} />
        <primitive object={asphalt} attach="material" />
      </mesh>
      <Islands />
      <Boxes receiveShadow ground="asphalt" items={pads} />
      <Buildings buildings={buildings} />
      {/* Editors look from every side. The city view never sees the back of anything; the views on the street do. */}
      <Facades facing={!onGround} />
      {tap && !onGround && <Backs />}
      {tap && !onGround && <Skyline />}
      <RoofProps />
      <StreetProps />
      <Markings />
      <Trees />
      {signed.length > 0 && <LandmarkSigns lots={signed} />}
    </group>
  );
}

/** Paint and paving lie millimetres above what they cover: from eye height, far away, that would flicker. */
const ON_TOP = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };

function center(r: { x: number; z: number; w: number; d: number }) {
  return { x: r.x + r.w / 2, z: r.z + r.d / 2, w: r.w, d: r.d };
}

function Boxes({ items, castShadow, receiveShadow, facing, flat, hides, ...opts }: { /** These are backs (`WorldLayout.backs`). */ hides?: boolean; items: BoxInstance[]; castShadow?: boolean; receiveShadow?: boolean; /** Leave out the sides that can't be seen from the camera. */ facing?: boolean; /** Paint: only the top. */ flat?: boolean } & CityMaterialOptions) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => (flat ? new THREE.PlaneGeometry().rotateX(-Math.PI / 2).translate(0, 1, 0) : unitBox()), [flat]);
  const box = useMemo(() => new THREE.Box3().setFromPoints(items.flatMap((i) => [new THREE.Vector3(i.x - i.w / 2, i.y, i.z - i.d / 2), new THREE.Vector3(i.x + i.w / 2, i.y + i.h, i.z + i.d / 2)])), [items]);
  useFrame(({ camera }) => {
    if (facing) setFaces(geometry, useGame.getState().low ? facesFrom(camera.position, box) : CITY_FACES);
    // Walls that look west and north, seen from the south-east: nothing to see.
    if (hides) ref.current.visible = camera.position.x < box.max.x || camera.position.z < box.max.z;
  });
  const { cutaway, ground } = opts;
  const material = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ roughness: 0.9, ...(facing && { shadowSide: THREE.DoubleSide }), ...(flat && ON_TOP) }), { cutaway, ground }), [cutaway, ground, facing, flat]);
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
      applyCity(new THREE.MeshStandardMaterial({ color: surfaces.sidewalk, roughness: 0.95, ...ON_TOP }), { ground: 'pavers' }),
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
  return <Dressing pieces={layout.facades} blocks={layout.blocks} facing={facing} />;
}

/** The sides that look away from the city view: built the first time anyone goes down there, drawn only while they are. */
function Backs() {
  const { layout } = usePlay();
  const low = useGame((s) => s.low);
  const built = useRef(false);
  built.current ||= low;
  return built.current ? (
    <group visible={low}>
      <Dressing pieces={layout.backs} blocks={layout.blocks} facing backs />
    </group>
  ) : null;
}

/** The rest of the city, past the edge of the map: only outlines in the haze, seen from the street. */
function Skyline() {
  const { layout: { bounds }, environment: { atmosphere } } = usePlay();
  const low = useGame((s) => s.low);
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(unitBox, []);
  const material = useMemo(() => new THREE.MeshBasicMaterial(), []);
  const items = useMemo(() => {
    const out: BoxInstance[] = [];
    const rng = createRng(hashSeed('skyline', Math.round(bounds.w)));
    const haze = new THREE.Color(atmosphere.color);
    const dark = new THREE.Color('#4a4668');
    for (const [row, away] of [42, 80].entries()) {
      // Round the four sides, a street back from where you can walk.
      const [w, d] = [bounds.w + away * 2, bounds.d + away * 2];
      for (const [x, z, long, alongX] of [[bounds.x - away, bounds.z - away, w, true], [bounds.x - away, bounds.z + bounds.d + away, w, true], [bounds.x - away, bounds.z - away, d, false], [bounds.x + bounds.w + away, bounds.z - away, d, false]] as const)
        for (let u = 0; u < long; ) {
          const wide = rng.range(11, 24);
          const h = rng.range(9, 20) + row * rng.range(6, 24);
          const at = u + wide / 2;
          out.push({ x: alongX ? x + at : x, y: 0, z: alongX ? z : z + at, w: alongX ? wide : 14, d: alongX ? 14 : wide, h, color: dark.clone().lerp(haze, 0.35 + row * 0.25 + rng.range(-0.06, 0.06)) });
          u += wide + (rng.chance(0.25) ? rng.range(4, 9) : 0.6);
        }
    }
    return out;
  }, [bounds, atmosphere.color]);
  useLayoutEffect(() => fillInstances(ref.current, items), [items]);
  useEffect(() => () => [geometry, material].forEach((r) => r.dispose()), [geometry, material]);
  return <instancedMesh ref={ref} visible={low} args={[geometry, material, items.length]} />;
}

function Dressing({ pieces, blocks, facing, backs = false }: { pieces: WorldLayout['facades']; blocks: BlockLayout[]; facing: boolean; backs?: boolean }) {
  const [matte, glow] = useMemo(() => {
    const boxes = (list: typeof pieces) => list.map((p) => ({ ...p, color: facadeColor(p) }));
    return [byBlock(blocks, pieces.filter((p) => !glowing(p))).map(boxes), boxes(pieces.filter(glowing))];
  }, [blocks, pieces]);
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(unitBox, []);
  const low = useGame((s) => s.low);
  useLayoutEffect(() => void (facing && setFaces(geometry, low ? ALL_FACES : CITY_FACES)), [geometry, facing, low]);
  // Above 1 only slightly, so lit windows glow without washing out.
  const material = useMemo(() => applyCity(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1, 0.92) }), { cutaway: true }), []);
  useLayoutEffect(() => fillInstances(ref.current, glow), [glow]);
  return (
    <>
      {matte.map((items, i) => <Boxes key={i} items={items} facing={facing} cutaway hides={backs} castShadow={!backs} receiveShadow />)}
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

/** Shop fronts, which sit under their awnings, and things flat or all but flat on the ground. */
const SHADOWLESS = /-(window|door|paint)$|^(manhole|pond|meadow)$/;

/** All street furniture and stage dressing, merged: one lit draw per block, one glowing draw for all. */
function StreetProps() {
  const { layout } = usePlay();
  const { chunks, glow } = useMemo(() => {
    const built = byBlock(layout.blocks, layout.props).map((props) => {
      const kit = new PropKit();
      // What casts no shadow you would see goes last, so the shadow pass can stop before it (`casts`).
      props.filter((p) => !SHADOWLESS.test(p.kind)).forEach((p) => buildProp(kit, p));
      const casts = kit.litCount;
      props.filter((p) => SHADOWLESS.test(p.kind)).forEach((p) => buildProp(kit, p));
      return { ...kit.build(), casts };
    });
    const glows = built.map((b) => b.glow).filter((g) => g.attributes.position);
    const merged = glows.length ? mergeGeometries(glows)! : new THREE.BufferGeometry();
    glows.forEach((g) => g.dispose());
    return { chunks: built.map(({ lit, casts }) => ({ lit, casts })), glow: merged };
  }, [layout]);
  useEffect(() => () => [...chunks.map((c) => c.lit), glow].forEach((g) => g.dispose()), [chunks, glow]);
  const litMat = useMemo(() => applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 }), { cutaway: true }), []);
  const glowMat = useMemo(() => applyCity(new THREE.MeshBasicMaterial({ vertexColors: true }), { cutaway: true }), []);
  return (
    <>
      {chunks.map(({ lit, casts }, i) => (
        <mesh
          key={i}
          geometry={lit}
          material={litMat}
          castShadow
          receiveShadow
          onBeforeShadow={() => lit.setDrawRange(0, casts)}
          onAfterShadow={() => lit.setDrawRange(0, Infinity)}
        />
      ))}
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

/** Every landmark's name, on its roof (W10) and over its front door, in one draw. Canvas texture, no font download. */
function LandmarkSigns({ lots }: { lots: BuildingLot[] }) {
  const made = useMemo(() => {
    const [W, H, columns] = [512, 128, 2];
    const rows = Math.ceil(lots.length / columns);
    const canvas = document.createElement('canvas');
    canvas.width = W * columns;
    canvas.height = H * rows;
    const ctx = canvas.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const boards = lots.flatMap((lot, i) => {
      const [x, y] = [(i % columns) * W, Math.floor(i / columns) * H];
      ctx.fillStyle = landmarkSign[lot.landmark ?? ''] ?? '#333';
      ctx.fillRect(x, y, W, H);
      ctx.fillStyle = '#fff';
      const name = lot.roofSign!;
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.font = `bold ${Math.min(84, (84 * (W - 60)) / ctx.measureText(name).width)}px system-ui, sans-serif`;
      ctx.fillText(name, x + W / 2, y + 68);
      /** Onto this sign's part of the sheet. `edge` is a plain corner of it. */
      const onSheet = (g: THREE.BufferGeometry, edge: (vertex: number) => boolean) => {
        const uv = g.attributes.uv!;
        for (let v = 0; v < uv.count; v++) {
          const [a, b] = edge(v) ? [0.01, 0.04] : [uv.getX(v), uv.getY(v)];
          uv.setXY(v, (x + 2 + a * (W - 4)) / canvas.width, 1 - (y + H - 2 - b * (H - 4)) / canvas.height);
        }
        return g;
      };
      const cx = lot.rect.x + lot.rect.w / 2;
      const w = Math.min(lot.rect.w - 1.5, 12);
      return [
        // Text runs along x and reads upright for a camera looking from +x+z.
        onSheet(new THREE.PlaneGeometry(w, w / 4), () => false).rotateX(-Math.PI / 2).translate(cx, lot.height + CURB_HEIGHT + 0.06, lot.rect.z + 1 + w / 8),
        // Over the front door, sitting on the shop's sign band. Lettering on the front only.
        onSheet(new THREE.BoxGeometry(4.4, 1.1, 0.12), (v) => v < 16 || v > 19).translate(cx, CURB_HEIGHT + (isShop(lot.landmark) ? 3.15 : 3.4), lot.rect.z + lot.rect.d - 0.3 + 0.28),
      ];
    });
    const geometry = mergeGeometries(boards)!;
    boards.forEach((b) => b.dispose());
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = applyCity(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }), { cutaway: true });
    return { geometry, texture, material };
  }, [lots]);
  useEffect(() => () => Object.values(made).forEach((m) => m.dispose()), [made]);
  return <mesh geometry={made.geometry} material={made.material} receiveShadow />;
}

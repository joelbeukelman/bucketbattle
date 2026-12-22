import { useEffect, useMemo, useRef, type ElementRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { CURB_HEIGHT, type WorldLayout } from '@bb/world';
import { buildCharacter } from '@bb/characters';
import { City, Encounters, isoOffset, Lighting, PlayProvider, palette, PEOPLE_SCALE, type PlayWorld } from '@bb/play';

interface Props {
  play: PlayWorld;
  /** What the camera looks at, in world metres. */
  focus: [number, number];
  /** `game` locks to the framing players get; `free` orbits, starting `distance` metres away. */
  camera: 'game' | 'free';
  distance?: number;
  /** Turn off to see the whole map from far away. */
  haze?: boolean;
  selected?: [number, number] | null;
  onPickBlock?: (block: [number, number]) => void;
}

/** The game's own city, looked at from the outside: used by the map and environment editors. */
export function WorldStage({ play, focus, camera, distance, haze, selected, onPickBlock }: Props) {
  const at = useRef({ x: focus[0], z: focus[1] });
  const pick = (x: number, z: number, ray: THREE.Ray) => {
    const b = blockAlong(play.layout, ray) ?? play.layout.blocks.find(({ outer: o }) => x >= o.x && x <= o.x + o.w && z >= o.z && z <= o.z + o.d);
    if (b) onPickBlock?.([b.row, b.col]);
  };
  return (
    <Canvas shadows={{ type: THREE.PCFSoftShadowMap }} dpr={[1, 2]} camera={{ fov: play.environment.camera.fov, near: 5, far: 1200 }}>
      <PlayProvider value={play}>
        <Lighting follow={() => at.current} haze={haze} />
        <City onGround={pick} />
        <Encounters />
        <StartMarker play={play} />
        {selected && <Highlight play={play} block={selected} />}
        <StageCamera play={play} focus={focus} mode={camera} distance={distance} at={at.current} />
      </PlayProvider>
    </Canvas>
  );
}

function StageCamera({ play, focus, mode, distance, at }: { play: PlayWorld; focus: [number, number]; mode: 'game' | 'free'; distance?: number; at: { x: number; z: number } }) {
  const { camera, size } = useThree();
  const controls = useRef<ElementRef<typeof OrbitControls>>(null);
  const framing = play.environment.camera;
  const portrait = size.width < size.height;
  const [x, z] = focus;

  // The free camera starts from the game's angle and then belongs to the user.
  const place = (d?: number) => {
    const o = isoOffset(framing, d, portrait);
    camera.position.set(x + o.x, o.y, z + o.z);
    camera.lookAt(x, 1, z);
    controls.current?.target.set(x, 1, z);
    controls.current?.update();
    Object.assign(at, { x, z });
  };
  useEffect(() => {
    if (mode === 'free') place(distance);
  }, [mode, x, z, distance, portrait]);
  useEffect(() => {
    if (mode === 'game') place();
  }, [mode, x, z, framing, portrait]);
  useEffect(() => {
    (camera as THREE.PerspectiveCamera).fov = framing.fov;
    camera.updateProjectionMatrix();
  }, [camera, framing.fov]);
  // Shadows cover a square around the focus, so carry it along when the view is panned.
  useFrame(() => {
    if (mode === 'free' && controls.current) Object.assign(at, { x: controls.current.target.x, z: controls.current.target.z });
  });
  return mode === 'free' ? <OrbitControls ref={controls} makeDefault maxPolarAngle={1.45} minDistance={15} maxDistance={420} /> : null;
}

function StartMarker({ play }: { play: PlayWorld }) {
  const built = useMemo(() => buildCharacter(play.player, 'map', 'idle'), [play.player]);
  useEffect(() => () => built.dispose(), [built]);
  return (
    <group position={[play.spawn[0], CURB_HEIGHT, play.spawn[1]]} rotation-y={THREE.MathUtils.degToRad(play.world.spawn.facing)}>
      <primitive object={built.root} scale={PEOPLE_SCALE} dispose={null} />
      <mesh position={[0, 0.1, 1.6]} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.6, 1.2, 3]} />
        <meshBasicMaterial color={palette.player} />
      </mesh>
    </group>
  );
}

function Highlight({ play, block: [row, col] }: { play: PlayWorld; block: [number, number] }) {
  const o = play.layout.blocks.find((b) => b.row === row && b.col === col)?.outer;
  if (!o) return null;
  return (
    <group position={[o.x + o.w / 2, 0.3, o.z + o.d / 2]}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 0, (s * (o.d + 1)) / 2]}>
            <boxGeometry args={[o.w + 1.6, 0.6, 0.6]} />
            <meshBasicMaterial color={palette.accent} />
          </mesh>
          <mesh position={[(s * (o.w + 1)) / 2, 0, 0]}>
            <boxGeometry args={[0.6, 0.6, o.d + 1.6]} />
            <meshBasicMaterial color={palette.accent} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** The block whose building a ray hits first. The city itself is never raycast, so test the massing here. */
function blockAlong(layout: WorldLayout, ray: THREE.Ray) {
  const box = new THREE.Box3();
  const hit = new THREE.Vector3();
  let best: WorldLayout['blocks'][number] | undefined;
  let nearest = Infinity;
  for (const b of layout.blocks)
    for (const lot of b.lots) {
      if (lot.kind !== 'building') continue;
      const { x, z, w, d } = lot.rect;
      box.min.set(x, 0, z);
      box.max.set(x + w, lot.height, z + d);
      const dist = ray.intersectBox(box, hit)?.distanceTo(ray.origin) ?? Infinity;
      if (dist < nearest) [nearest, best] = [dist, b];
    }
  return best;
}

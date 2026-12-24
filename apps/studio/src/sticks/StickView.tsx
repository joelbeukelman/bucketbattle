import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { EnvironmentDef, StickLook } from '@bb/schema';
import { applyPose, buildCharacter, buildStick, STICK_LENGTH, stickMaterial } from '@bb/characters';
import { characters } from '../shared/docs';
import { Room } from '../shared/Room';

export type StickViewKind = 'pair' | 'hero' | 'map';

/** Both sticks upright, tips up, as big as the character they belong to. */
function Pair({ look }: { look: StickLook }) {
  const geometry = useMemo(() => buildStick(look, 'hand'), [look]);
  const material = useMemo(stickMaterial, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={geometry} material={material} castShadow scale={1.5 / STICK_LENGTH} position={[side * 0.16, 1.55, 0]} rotation={[0, side * 0.5, Math.PI - side * 0.06]} />
      ))}
    </>
  );
}

/** Carried by the player, as they walk around or as they stand in the street. */
function Carried({ look, rendition }: { look: StickLook; rendition: 'hero' | 'map' }) {
  const player = characters.useAll().find((c) => c.role === 'player')!;
  const built = useMemo(() => buildCharacter({ ...player, instrument: { kind: 'none', color: player.instrument.color, pair: look } }, rendition, 'idle'), [player, look, rendition]);
  useEffect(() => () => built.dispose(), [built]);
  useFrame(({ clock }) => applyPose(built.rig, 'idle', clock.elapsedTime));
  return <primitive object={built.root} dispose={null} />;
}

function Turn({ on, children }: { on: boolean; children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    if (on) group.current.rotation.y += dt * 0.6;
  });
  return <group ref={group}>{children}</group>;
}

export function StickView({ look, view, turn, environment }: { look: StickLook; view: StickViewKind; turn: boolean; environment: EnvironmentDef }) {
  return (
    <Canvas key={view} shadows dpr={[1, 2]} camera={{ fov: 30, position: view === 'pair' ? [0, 1.15, 3.6] : [-0.9, 1.1, 3.8], near: 0.05, far: 100 }}>
      <Room environment={environment} />
      <Turn on={turn}>{view === 'pair' ? <Pair look={look} /> : <Carried look={look} rendition={view} />}</Turn>
      <OrbitControls target={[0, view === 'map' ? 0.6 : 0.8, 0]} enablePan minDistance={0.4} maxDistance={8} makeDefault />
    </Canvas>
  );
}

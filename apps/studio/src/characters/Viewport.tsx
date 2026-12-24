import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { buildCharacter, applyPose, type Pose } from '@bb/characters';
import type { CharacterDef, EnvironmentDef, Rendition } from '@bb/schema';
import { Room } from '../shared/Room';
import { useView } from './view';

/** Live stats for the toolbar, written by the model and read by the UI. */
export const stats = { triangles: 0, height: 0 };

function Model({ def, rendition, pose, x }: { def: CharacterDef; rendition: Rendition; pose: Pose; x: number }) {
  const built = useMemo(() => buildCharacter(def, rendition, pose), [def, rendition, pose]);
  useEffect(() => () => built.dispose(), [built]);
  useEffect(() => {
    if (rendition === 'hero' || x === 0) Object.assign(stats, { triangles: built.triangles, height: built.height });
  }, [built, rendition, x]);
  useFrame(({ clock }) => applyPose(built.rig, pose, clock.elapsedTime));
  return <primitive object={built.root} position={[x, 0, 0]} dispose={null} />;
}

function Stage({ def }: { def: CharacterDef }) {
  const wanted = useView((s) => s.pose);
  const pose = wanted === 'drum' && def.instrument.kind === 'none' ? 'idle' : wanted;
  const view = useView((s) => s.view);
  const turntable = useView((s) => s.turntable);
  const group = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    if (turntable) group.current.rotation.y += dt * 0.6;
  });
  const spread = def.body.height * 0.55;
  return (
    <group ref={group}>
      {view !== 'map' && <Model def={def} rendition="hero" pose={pose} x={view === 'both' ? -spread : 0} />}
      {view !== 'hero' && <Model def={def} rendition="map" pose={pose} x={view === 'both' ? spread : 0} />}
    </group>
  );
}

export function Viewport({ def, environment }: { def: CharacterDef; environment: EnvironmentDef }) {
  const view = useView((s) => s.view);
  const h = def.body.height;
  const target: [number, number, number] = [0, h * (view === 'map' ? 0.38 : 0.54), 0];
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 30, position: [0, h * 0.66, h * (view === 'both' ? 3.5 : 2.75)], near: 0.05, far: 100 }}>
      <Room environment={environment} />
      <Stage def={def} />
      <OrbitControls target={target} enablePan minDistance={0.6} maxDistance={12} makeDefault />
    </Canvas>
  );
}

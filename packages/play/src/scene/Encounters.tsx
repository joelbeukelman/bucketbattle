import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURB_HEIGHT } from '@bb/world';
import { applyPose, buildCharacter } from '@bb/characters';
import type { CharacterDef } from '@bb/schema';
import { usePlay } from '../play-world';
import { palette } from '../palette';
import { useGame } from '../store';

/** Musicians stand larger than life so they win the squint test on a phone (W2, user decision). */
const MUSICIAN_SCALE = 2;

/**
 * Musicians on the street: the studio's map-rendition model (ADR-0002), drumming, with a
 * pulsing ring + light pool so they read at overview zoom (W2).
 */
export function Encounters() {
  const { encounters } = usePlay();
  return (
    <>
      {encounters.map((e) => (
        <Musician key={e.id} id={e.id} character={e.character} x={e.at[0]} z={e.at[1]} facing={THREE.MathUtils.degToRad(e.facing)} />
      ))}
    </>
  );
}

function Musician({ id, character, x, z, facing }: { id: string; character: CharacterDef; x: number; z: number; facing: number }) {
  const ring = useRef<THREE.Mesh>(null!);
  const built = useMemo(() => buildCharacter(character, 'map', 'drum'), [character]);
  useEffect(() => () => built.dispose(), [built]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const near = useGame.getState().nearbyEncounter === id;
    const s = 1 + ((t * 0.8) % 1) * (near ? 1.4 : 0.8);
    ring.current.scale.set(s, s, s);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1);
    applyPose(built.rig, 'drum', t);
  });
  return (
    <group position={[x, CURB_HEIGHT, z]} rotation-y={facing}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <circleGeometry args={[2.2, 32]} />
        <meshBasicMaterial color={palette.accent} transparent opacity={0.25} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.05}>
        <ringGeometry args={[1.2, 1.4, 32]} />
        <meshBasicMaterial color={palette.accent} transparent />
      </mesh>
      <primitive object={built.root} scale={MUSICIAN_SCALE} dispose={null} />
      {/* Warm light pool faked with an additive disc: a real point light per musician costs every lit pixel. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.04}>
        <circleGeometry args={[1.5, 24]} />
        <meshBasicMaterial color="#ffb347" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

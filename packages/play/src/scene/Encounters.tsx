import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURB_HEIGHT } from '@bb/world';
import { applyPose, buildCharacter } from '@bb/characters';
import type { CharacterDef } from '@bb/schema';
import { winsNeeded } from '@bb/battle';
import { usePlay } from '../play-world';
import { palette, PEOPLE_SCALE } from '../palette';
import { useGame } from '../store';

/**
 * Musicians on the street: the studio's map-rendition model (ADR-0002), drumming, with a
 * pulsing ring + light pool so they read at overview zoom (W2). Bosses get a red ring, and wait
 * with their drum beside them until they unlock.
 */
export function Encounters() {
  const { encounters } = usePlay();
  const won = useGame((s) => s.won);
  return (
    <>
      {encounters.map((e) => (
        <Musician key={e.id} id={e.id} character={e.character} x={e.at[0]} z={e.at[1]} facing={THREE.MathUtils.degToRad(e.facing)} boss={!!e.boss} locked={winsNeeded(encounters, e, won) > 0} />
      ))}
    </>
  );
}

function Musician({ id, character, x, z, facing, boss, locked }: { id: string; character: CharacterDef; x: number; z: number; facing: number; boss: boolean; locked: boolean }) {
  const ring = useRef<THREE.Mesh>(null!);
  const built = useMemo(() => buildCharacter(character, 'map', locked ? 'idle' : 'drum'), [character, locked]);
  useEffect(() => () => built.dispose(), [built]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const near = useGame.getState().nearbyEncounter === id;
    const s = 1 + ((t * 0.8) % 1) * (near ? 1.4 : 0.8);
    ring.current.scale.set(s, s, s);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1);
    applyPose(built.rig, locked ? 'idle' : 'drum', t);
  });
  const color = boss ? palette.boss : palette.accent;
  return (
    <group position={[x, CURB_HEIGHT, z]} rotation-y={facing}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <circleGeometry args={[2.2, 32]} />
        <meshBasicMaterial color={color} transparent opacity={locked ? 0.4 : 0.25} />
      </mesh>
      <mesh ref={ring} visible={!locked} rotation-x={-Math.PI / 2} position-y={0.05}>
        <ringGeometry args={[1.2, 1.4, 32]} />
        <meshBasicMaterial color={color} transparent />
      </mesh>
      <primitive object={built.root} scale={PEOPLE_SCALE} dispose={null} />
      {/* Warm light pool faked with an additive disc: a real point light per musician costs every lit pixel. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.04} visible={!locked}>
        <circleGeometry args={[1.5, 24]} />
        <meshBasicMaterial color="#ffb347" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

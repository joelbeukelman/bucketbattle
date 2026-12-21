import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live } from '../store';
import type { EnvironmentDef } from '@bb/schema';
import { usePlay } from '../play-world';

const SUN_DISTANCE = 74.3;

/** Where the sun sits relative to what it lights. */
export function sunOffset({ sunAzimuth, sunElevation }: EnvironmentDef['light'], distance = SUN_DISTANCE) {
  const az = THREE.MathUtils.degToRad(sunAzimuth);
  const el = THREE.MathUtils.degToRad(sunElevation);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(distance);
}

const followPlayer = () => live.player;

/**
 * W4: warm low key light with long shadows, cool sky fill. One 2048 shadow map that
 * follows the player (or whatever an editor looks at), so shadows stay
 * crisp without covering the world (perf budget §7). `haze` off is for editors that look from far away.
 */
export function Lighting({ follow = followPlayer, haze = true }: { follow?: () => { x: number; z: number }; haze?: boolean }) {
  const { light, atmosphere } = usePlay().environment;
  const sun = useRef<THREE.DirectionalLight>(null!);
  const offset = useMemo(() => sunOffset(light), [light]);
  useFrame(() => {
    const { x, z } = follow();
    sun.current.position.set(x + offset.x, offset.y, z + offset.z);
    sun.current.target.position.set(x, 0, z);
    sun.current.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
      <directionalLight
        ref={sun}
        color={light.sunColor}
        intensity={light.sunIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-near={1}
        shadow-camera-far={200}
      />
      {haze && <fog attach="fog" args={[atmosphere.color, atmosphere.fogNear, atmosphere.fogFar]} />}
      <color attach="background" args={[atmosphere.color]} />
    </>
  );
}

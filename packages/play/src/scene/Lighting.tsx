import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { QUALITY } from '@bb/engine';
import type { EnvironmentDef } from '@bb/schema';
import { live, useGame } from '../store';
import { STREET_HAZE } from './views';
import { usePlay } from '../play-world';
import { useQuality } from '../quality';
import { cityUniforms } from './city-material';

const SUN_DISTANCE = 74.3;
const UP = new THREE.Vector3(0, 1, 0);

/** Where the sun sits relative to what it lights. */
export function sunOffset({ sunAzimuth, sunElevation }: EnvironmentDef['light'], distance = SUN_DISTANCE) {
  const az = THREE.MathUtils.degToRad(sunAzimuth);
  const el = THREE.MathUtils.degToRad(sunElevation);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(distance);
}

/** Neutral keeps shade colourful where ACES crushes it to black (REF-001). Shared by the street and the battle stage. */
export function useToneMapping() {
  const gl = useThree((s) => s.gl);
  const { exposure } = usePlay().environment.finish;
  useEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);
}

/**
 * W4 / F1: everything here comes from the environment. One shadow map follows the player and fits the zoom
 * (perf budget §7). Editors pass `follow` (what they look at) and get a fixed, wide shadow box; `haze` off is
 * for editors that look from far away.
 */
export function Lighting({ follow, haze = true }: { follow?: () => { x: number; z: number }; haze?: boolean }) {
  const { light, atmosphere, camera: framing, finish } = usePlay().environment;
  const sun = useRef<THREE.DirectionalLight>(null!);
  /** 0 in the city view, 1 down on the street. */
  const closeness = useRef(0);
  const { shadow, clouds } = useQuality((s) => QUALITY[s.tier]);
  const axes = useMemo(() => {
    const dir = sunOffset(light);
    const right = new THREE.Vector3().crossVectors(UP, dir).normalize();
    return { dir, right, up: new THREE.Vector3().crossVectors(dir, right).normalize(), centre: new THREE.Vector3() };
  }, [light]);
  useToneMapping();

  useEffect(() => {
    cityUniforms.uBBCloudTint.value.set(finish.cloudColor);
    cityUniforms.uBBClouds.value = clouds;
  }, [finish.cloudColor, clouds]);
  useEffect(() => {
    const s = sun.current.shadow;
    s.mapSize.set(shadow, shadow);
    s.map?.dispose();
    s.map = null;
  }, [shadow]);

  useFrame(({ clock, scene }, dt) => {
    cityUniforms.uBBTime.value = clock.elapsedTime;
    // Haze starts behind the action at any zoom, so the overview stays clear.
    if (!follow && scene.fog instanceof THREE.Fog) {
      const zoomed = Math.max(0, live.cameraDist - framing.distance);
      const { view, low } = useGame.getState();
      closeness.current += ((view === 'city' ? 0 : 1) - closeness.current) * (1 - Math.exp(-dt * 6));
      if (!low) closeness.current = 0;
      scene.fog.near = THREE.MathUtils.lerp(atmosphere.fogNear + zoomed, STREET_HAZE.near, closeness.current);
      scene.fog.far = THREE.MathUtils.lerp(atmosphere.fogFar + zoomed, STREET_HAZE.far, closeness.current);
    }
    const s = sun.current;
    const cam = s.shadow.camera;
    // Tight box when close (crisp stick shadows), wide when zoomed out. Stepped so it rarely changes.
    const half = follow ? 72 : THREE.MathUtils.clamp(Math.ceil((live.cameraDist * 0.42) / 8) * 8, 24, 88);
    if (cam.right !== half) {
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.updateProjectionMatrix();
    }
    // Snap to whole shadow texels, otherwise edges shimmer while walking.
    const texel = (half * 2) / s.shadow.mapSize.x;
    const { x, z } = follow?.() ?? live.focus;
    const { centre, right, up, dir } = axes;
    centre.set(x, 0, z);
    const r = centre.dot(right);
    const u = centre.dot(up);
    centre.addScaledVector(right, Math.round(r / texel) * texel - r).addScaledVector(up, Math.round(u / texel) * texel - u);
    s.target.position.copy(centre);
    s.position.copy(centre).addScaledVector(dir, 1.6);
    s.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
      <directionalLight ref={sun} color={light.sunColor} intensity={light.sunIntensity} castShadow shadow-bias={-0.0004} shadow-normalBias={0.05} shadow-camera-near={1} shadow-camera-far={260} />
      {haze && <fog attach="fog" args={[atmosphere.color, atmosphere.fogNear, atmosphere.fogFar]} />}
      <color attach="background" args={[atmosphere.color]} />
    </>
  );
}

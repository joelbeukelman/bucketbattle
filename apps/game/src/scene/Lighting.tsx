import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { QUALITY } from '@bb/engine';
import { live } from '../store';
import { mood, useQuality } from '../quality';
import { cityUniforms } from './city-material';

const dir = new THREE.Vector3(...mood.sun.offset);
const up = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3().crossVectors(up, dir).normalize();
const lightUp = new THREE.Vector3().crossVectors(dir, right).normalize();
const centre = new THREE.Vector3();

/** W4 / F1: everything here comes from the mood preset. One shadow map follows the player and fits the zoom. */
export function Lighting() {
  const sun = useRef<THREE.DirectionalLight>(null!);
  const gl = useThree((s) => s.gl);
  const { shadow, clouds } = useQuality((s) => QUALITY[s.tier]);

  useEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = mood.exposure;
    cityUniforms.uBBCloudTint.value.set(mood.shadowTint);
  }, [gl]);
  useEffect(() => void (cityUniforms.uBBClouds.value = clouds), [clouds]);
  useEffect(() => {
    const s = sun.current.shadow;
    s.mapSize.set(shadow, shadow);
    s.map?.dispose();
    s.map = null;
  }, [shadow]);

  useFrame(({ clock, scene }) => {
    cityUniforms.uBBTime.value = clock.elapsedTime;
    // Haze starts behind the action at any zoom, so the overview stays clear.
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = live.cameraDist + 60;
      scene.fog.far = live.cameraDist + 340;
    }
    const light = sun.current;
    const cam = light.shadow.camera;
    // Tight box when close (crisp stick shadows), wide when zoomed out. Stepped so it rarely changes.
    const half = THREE.MathUtils.clamp(Math.ceil((live.cameraDist * 0.42) / 8) * 8, 24, 88);
    if (cam.right !== half) {
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.updateProjectionMatrix();
    }
    // Snap to whole shadow texels, otherwise edges shimmer while walking.
    const texel = (half * 2) / light.shadow.mapSize.x;
    centre.set(live.focus.x, 0, live.focus.z);
    const r = centre.dot(right);
    const u = centre.dot(lightUp);
    centre.addScaledVector(right, Math.round(r / texel) * texel - r).addScaledVector(lightUp, Math.round(u / texel) * texel - u);
    light.target.position.copy(centre);
    light.position.copy(centre).addScaledVector(dir, 1.6);
    light.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={[mood.hemisphere.sky, mood.hemisphere.ground, mood.hemisphere.intensity]} />
      <directionalLight ref={sun} color={mood.sun.color} intensity={mood.sun.intensity} castShadow shadow-bias={-0.0004} shadow-normalBias={0.05} shadow-camera-near={1} shadow-camera-far={260} />
      <fog attach="fog" args={[mood.background, 180, 420]} />
      <color attach="background" args={[mood.background]} />
    </>
  );
}

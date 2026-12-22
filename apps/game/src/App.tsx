import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { City } from './scene/City';
import { Player } from './scene/Player';
import { Encounters } from './scene/Encounters';
import { CameraRig, CAMERA } from './scene/CameraRig';
import { Lighting } from './scene/Lighting';
import { Stats } from './scene/Stats';
import { Ambient } from './scene/Ambient';
import { Effects } from './scene/Effects';
import { QUALITY } from '@bb/engine';
import { useQuality } from './quality';
import { audio } from './sound';
import { Hud } from './hud/Hud';

export function App() {
  const dpr = useQuality((s) => Math.min(window.devicePixelRatio, QUALITY[s.tier].dpr) * s.scale);
  useEffect(() => {
    // Browsers only allow sound after a gesture; any tap or key counts.
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      audio.dispose();
    };
  }, []);
  return (
    <>
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={dpr}
        camera={{ fov: CAMERA.fov, near: 5, far: 900 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Lighting />
        <City />
        <Encounters />
        <Player />
        <Ambient />
        <CameraRig />
        <Stats />
        <Effects />
      </Canvas>
      <Hud />
    </>
  );
}

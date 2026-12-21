import { useEffect, useLayoutEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { City } from './scene/City';
import { Player } from './scene/Player';
import { Encounters } from './scene/Encounters';
import { CameraRig } from './scene/CameraRig';
import { Lighting } from './scene/Lighting';
import { Stats } from './scene/Stats';
import { Hud } from './hud/Hud';
import { PlayProvider, type PlayWorld } from './play-world';
import { enableCutaway } from './scene/cutaway';
import { live, resetGame } from './store';
import './play.css';

/**
 * The whole playable game for one PlayWorld. `apps/game` ships it full-screen; the studio's
 * playtest mounts the same component. Mount one at a time: input and per-frame state are shared.
 */
export function Game({ play }: { play: PlayWorld }) {
  const { world, spawn } = play;
  // Start a fresh run whenever the start point moves; other edits (light, colours) keep the run going.
  useLayoutEffect(() => {
    resetGame();
    Object.assign(live.player, { x: spawn[0], z: spawn[1], heading: THREE.MathUtils.degToRad(world.spawn.facing) });
  }, [world.id, spawn[0], spawn[1], world.spawn.facing]);
  useEffect(() => enableCutaway(), []);

  return (
    <div className="bb-game">
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={[1, 2]}
        camera={{ fov: play.environment.camera.fov, near: 5, far: 900 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <PlayProvider value={play}>
          <Lighting />
          <City />
          <Encounters />
          <Player />
          <CameraRig />
          <Stats />
        </PlayProvider>
      </Canvas>
      <PlayProvider value={play}>
        <Hud />
      </PlayProvider>
    </div>
  );
}

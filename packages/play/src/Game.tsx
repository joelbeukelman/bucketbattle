import { useEffect, useLayoutEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { City } from './scene/City';
import { Player } from './scene/Player';
import { Encounters, StreetBand } from './scene/Encounters';
import { CameraRig } from './scene/CameraRig';
import { Lighting } from './scene/Lighting';
import { Stats } from './scene/Stats';
import { Hud } from './hud/Hud';
import { PlayProvider, type PlayWorld } from './play-world';
import { enableCutaway } from './scene/city-material';
import { Ambient } from './scene/Ambient';
import { Effects } from './scene/Effects';
import { useQuality } from './quality';
import { audio } from './sound';
import { QUALITY } from '@bb/engine';
import { Battle } from './battle/Battle';
import { live, resetGame, useGame } from './store';
import './play.css';

const leaveBattle = () => useGame.getState().setBattle(null);

export interface GameProps {
  play: PlayWorld;
  /** Battles already won when the game opens (saved progress). */
  won?: string[];
  /** Every battle won so far, after each win. */
  onWin?: (won: string[]) => void;
  /** Go on to `world.next`; offered once every battle here is won. */
  onNext?: () => void;
}

/**
 * The whole playable game for one PlayWorld. `apps/game` ships it full-screen; the studio's
 * playtest mounts the same component. Mount one at a time: input and per-frame state are shared.
 */
export function Game({ play, won, onWin, onNext }: GameProps) {
  const battle = useGame((s) => s.battle);
  const fighting = play.encounters.find((e) => e.id === battle);
  const allWon = useGame((s) => play.encounters.every((e) => s.won.has(e.id)));
  const { world, spawn } = play;
  // Start a fresh run whenever the start point moves; other edits (light, colours) keep the run going.
  useLayoutEffect(() => {
    resetGame(won);
    Object.assign(live.player, { x: spawn[0], z: spawn[1], heading: THREE.MathUtils.degToRad(world.spawn.facing) });
  }, [world.id, spawn[0], spawn[1], world.spawn.facing]);
  useEffect(() => enableCutaway(), []);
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
  // The street stops drawing during a battle, so nothing else would turn its music down.
  useEffect(() => {
    if (fighting) audio.setBandLevel(0);
  }, [fighting]);

  return (
    <div className="bb-game">
      <Canvas
        // The street holds still during a battle.
        frameloop={fighting ? 'never' : 'always'}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={dpr}
        camera={{ fov: play.environment.camera.fov, near: 5, far: 900 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <PlayProvider value={play}>
          <Lighting />
          <City />
          <Encounters />
          <StreetBand />
          <Player />
          <Ambient />
          <CameraRig />
          <Stats adapt />
          <Effects />
        </PlayProvider>
      </Canvas>
      <PlayProvider value={play}>
        {fighting ? (
          <Battle
            key={fighting.id}
            encounter={fighting}
            onWin={() => {
              useGame.getState().win(fighting.id);
              onWin?.([...useGame.getState().won]);
            }}
            onLeave={leaveBattle}
            onNext={allWon ? onNext : undefined}
          />
        ) : (
          <Hud onNext={allWon ? onNext : undefined} />
        )}
      </PlayProvider>
    </div>
  );
}

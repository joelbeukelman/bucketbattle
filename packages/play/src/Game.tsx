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

  return (
    <div className="bb-game">
      <Canvas
        // The street holds still during a battle.
        frameloop={fighting ? 'never' : 'always'}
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

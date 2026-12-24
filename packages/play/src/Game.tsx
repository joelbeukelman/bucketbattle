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
import { songsOf } from './radio/stations';
import { QUALITY } from '@bb/engine';
import { Battle } from './battle/Battle';
import { cut, flyHome, flyToFace, resetCut, useCut } from './battle/transition';
import { planWalk, stepBattle } from './battle/walk';
import { live, resetGame, useGame } from './store';
import './play.css';


export interface GameProps {
  play: PlayWorld;
  /** Battles already won when the game opens (saved progress). */
  won?: string[];
  /** Every battle won so far, after each win. */
  onWin?: (won: string[]) => void;
  /** Everybody here is beaten and the player is back on the street: play the next of `world.tiers`. */
  onTier?: (tier: number) => void;
  /** Go on to `world.next`; offered once every battle of the last tier is won. */
  onNext?: () => void;
}

/**
 * The whole playable game for one PlayWorld. `apps/game` ships it full-screen; the studio's
 * playtest mounts the same component. Mount one at a time: input and per-frame state are shared.
 */
export function Game({ play, won, onWin, onTier, onNext }: GameProps) {
  const battle = useGame((s) => s.battle);
  const fighting = play.encounters.find((e) => e.id === battle);
  const allWon = useGame((s) => play.encounters.every((e) => s.won.has(e.id)));
  const { world, spawn, tier } = play;
  const nextTier = world.tiers[world.tiers.indexOf(tier) + 1];
  const finished = allWon && nextTier === undefined;
  const { street, leaving } = useCut();
  // Start a fresh run whenever the start point moves; other edits (light, colours) keep the run going.
  useLayoutEffect(() => {
    resetGame(won);
    resetCut();
    Object.assign(live.player, { x: spawn[0], z: spawn[1], heading: THREE.MathUtils.degToRad(world.spawn.facing) });
  }, [world.id, spawn[0], spawn[1], world.spawn.facing]);
  useEffect(() => enableCutaway(), []);
  useEffect(() => {
    if (!allWon || battle || nextTier === undefined || !onTier) return;
    onTier(nextTier);
    useGame.getState().showToast('Everyone has new lessons for you');
  }, [allWon, battle, nextTier]);
  const dpr = useQuality((s) => Math.min(window.devicePixelRatio, QUALITY[s.tier].dpr) * s.scale);
  useEffect(() => {
    // Browsers only allow sound after a gesture; any tap or key counts.
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    // On touch screens only lifting the finger counts as one.
    window.addEventListener('pointerup', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('pointerup', unlock);
      window.removeEventListener('keydown', unlock);
      audio.dispose();
    };
  }, []);
  const station = useGame((s) => s.station);
  useEffect(() => audio.setStation(songsOf(station)), [station]);
  useEffect(() => audio.holdRadio(!!battle), [battle]);
  // Fly in when someone faces you, and give the street back once the camera is home again.
  const facing = !!fighting;
  useEffect(() => {
    if (!fighting) return;
    planWalk(fighting);
    flyToFace();
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!cut.held) stepBattle(Math.max(0, now - last) / 1000);
      last = now;
      if (cut.zoomTo === 0 && cut.zoom === 0) useGame.getState().setBattle(null);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      resetCut();
    };
  }, [facing]);
  // The street stops drawing during a battle, so nothing else would turn its music down.
  useEffect(() => {
    if (!street) audio.setBandLevel(0);
  }, [street]);

  return (
    <div className="bb-game">
      <Canvas
        // Nothing to draw while the stage covers it.
        frameloop={street ? 'always' : 'never'}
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
        {street && <Hud onNext={finished ? onNext : undefined} away={!!fighting && !leaving} />}
        {fighting && (
          <Battle
            key={fighting.id}
            encounter={fighting}
            onWin={() => {
              useGame.getState().win(fighting.id);
              onWin?.([...useGame.getState().won]);
            }}
            onLeave={flyHome}
            newLessons={allWon && nextTier !== undefined}
            onNext={finished ? onNext : undefined}
          />
        )}
      </PlayProvider>
    </div>
  );
}

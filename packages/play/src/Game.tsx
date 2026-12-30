import { useEffect, useLayoutEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { City } from './scene/City';
import { Player } from './scene/Player';
import { Encounters, StreetBand } from './scene/Encounters';
import { DoorLoop } from './places/DoorLoop';
import { CameraRig } from './scene/CameraRig';
import { Lighting } from './scene/Lighting';
import { Stats } from './scene/Stats';
import { Freeze } from './scene/Freeze';
import { Hud } from './hud/Hud';
import { PauseMenu, type Dressing } from './hud/Pause';
import { PlayProvider, type PlayWorld } from './play-world';
import { enableCutaway } from './scene/city-material';
import { Busking } from './scene/Busking';
import { Busk } from './hud/Busk';
import { cornerId, earn, refresh } from './busk';
import { Corners } from './scene/Corners';
import { Ambient } from './scene/Ambient';
import { Effects } from './scene/Effects';
import { useQuality } from './quality';
import { audio } from './sound';
import { useRadio } from './radio/RadioPlayer';
import { QUALITY } from '@bb/engine';
import { Visit } from './places/Visit';
import { Battle } from './battle/Battle';
import { cut, flyHome, flyToFace, resetCut, useCut } from './battle/transition';
import { planWalk, stepBattle } from './battle/walk';
import { live, resetGame, useGame } from './store';
import type { Spot } from './saves';
import { starCount, type Gear } from './career';
import type { Purse } from './purse';
import './play.css';


export interface GameProps {
  play: PlayWorld;
  /** Battles already won when the game opens (saved progress). */
  won?: string[];
  /** Best score in each of them. */
  best?: Record<string, number>;
  /** What the player drums with. */
  gear?: Gear;
  onGear?: (gear: Gear) => void;
  /** Tips earned and spent before now, and what they bought. */
  purse?: Purse;
  /** The purse after every tip you busk for, and after a finished battle opens the corners again. */
  onPurse?: (purse: Purse) => void;
  /** Every battle won so far and the best score in each, after each win. */
  onWin?: (won: string[], best: Record<string, number>) => void;
  /** Everybody here is beaten and the player is back on the street: play the next of `world.tiers`. */
  onTier?: (tier: number) => void;
  /** Go on to `world.next`; offered once every battle of the last tier is won, with `world.nextStars` stars. */
  onNext?: () => void;
  /** Where a saved game left off, on this map. */
  start?: { at: Spot | null; discovered: string[] };
  /** Every few seconds, on pause and on the way out: where to pick this game up again. Not during a battle. */
  onPlace?: (at: Spot, discovered: string[]) => void;
  /** Leave for the home screen. Without it, as in the studio, the pause menu doesn't offer it. */
  onHome?: () => void;
  /** Go and change how the player looks, or their drums. */
  onChangeLook?: (to: Dressing) => void;
  /** The street has been drawn. */
  onReady?: () => void;
}

const SAVE_EVERY = 3000;
/** Something Escape or P means while something else is in front. */
const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement;

/**
 * The whole playable game for one PlayWorld. `apps/game` ships it full-screen; the studio's
 * playtest mounts the same component. Mount one at a time: input and per-frame state are shared.
 */
export function Game({ play, won, best, gear, onGear, purse, onPurse, onWin, onTier, onNext, start, onPlace, onHome, onChangeLook, onReady }: GameProps) {
  const battle = useGame((s) => s.battle);
  const fighting = play.encounters.find((e) => e.id === battle);
  const busking = useGame((s) => s.busking?.id);
  const busker = play.encounters.find((e) => e.id === busking);
  const visiting = useGame((s) => s.visiting);
  const place = play.places.find((p) => p.id === visiting?.id);
  const equip = (gear: Gear) => {
    useGame.setState({ gear });
    onGear?.(gear);
  };
  const keep = (change: (purse: Purse) => Purse) => {
    const before = useGame.getState().purse;
    const purse = change(before);
    if (purse === before) return;
    useGame.setState({ purse });
    onPurse?.(purse);
  };
  const allWon = useGame((s) => play.encounters.every((e) => s.won.has(e.id)));
  const { world, spawn, tier } = play;
  const nextTier = world.tiers[world.tiers.indexOf(tier) + 1];
  const finished = allWon && nextTier === undefined;
  const stars = useGame((s) => starCount(s));
  const goOn = finished && stars >= world.nextStars ? onNext : undefined;
  const end = finished && !goOn ? { stars, needed: world.nextStars } : undefined;
  const { street, leaving } = useCut();
  // Start a fresh run whenever the start point moves; other edits (light, colours) keep the run going.
  useLayoutEffect(() => {
    resetGame({ won, best, gear, purse, discovered: start?.discovered });
    resetCut();
    Object.assign(live.player, start?.at ?? { x: spawn[0], z: spawn[1], heading: THREE.MathUtils.degToRad(world.spawn.facing) });
  }, [world.id, spawn[0], spawn[1], world.spawn.facing]);
  useEffect(() => enableCutaway(), []);
  useEffect(() => {
    if (!allWon || battle || nextTier === undefined || !onTier) return;
    onTier(nextTier);
    // A boss comes to town with their season (ADR-0020).
    const boss = world.encounters.find((e) => e.boss && e.tiers?.[0] === nextTier);
    const season = world.tiers.indexOf(nextTier) + 1;
    useGame.getState().showToast(boss ? `Season ${season}: harder songs, and ${boss.label} is in town` : `Season ${season}: everyone has harder songs for you`);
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
      // Going home, the music plays on.
      if (!onHome) audio.dispose();
    };
  }, []);
  const paused = useGame((s) => s.paused);
  useEffect(() => {
    if (!paused) return;
    audio.setPaused(true);
    return () => audio.setPaused(false);
  }, [paused]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const g = useGame.getState();
      const key = e.key.toLowerCase();
      if (e.repeat || typing(e) || (key !== 'escape' && key !== 'p')) return;
      if (g.mapOpen && !g.paused) return g.toggleMap(false);
      g.setPaused(!g.paused);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // The latest callback, for the listeners below that live as long as the game does.
  const savePlace = useRef(onPlace);
  savePlace.current = onPlace;
  useEffect(() => {
    const keep = () => {
      const g = useGame.getState();
      // Next to a musician you would walk straight into a battle on coming back.
      if (!g.battle && !g.visiting && !g.nearbyEncounter) savePlace.current?.({ ...live.player }, [...g.discovered]);
    };
    const timer = setInterval(() => !useGame.getState().paused && !document.hidden && keep(), SAVE_EVERY);
    const stop = useGame.subscribe((s, before) => s.paused && !before.paused && keep());
    window.addEventListener('pagehide', keep);
    return () => {
      clearInterval(timer);
      stop();
      window.removeEventListener('pagehide', keep);
      keep();
    };
  }, []);
  useRadio(!!battle || !!busking);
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
      if (!cut.held && !useGame.getState().paused) stepBattle(Math.max(0, now - last) / 1000);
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
    if (street) return;
    audio.setBandLevel(0);
    audio.setLoopLevel(0);
  }, [street]);

  return (
    <div className="bb-game">
     {/* Nothing behind the menu can be tapped or tabbed to. */}
     <div className="bb-fill" {...(paused && { inert: '' })}>
      <Canvas
        // Nothing to draw while the stage covers it.
        frameloop={street && visiting?.stage !== 'inside' ? 'always' : 'never'}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={dpr}
        camera={{ fov: play.environment.camera.fov, near: 5, far: 900 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <PlayProvider value={play}>
          <Lighting />
          <City />
          <Encounters />
          <Corners />
          <Busking />
          <StreetBand />
          <DoorLoop />
          <Player />
          <Ambient />
          <CameraRig />
          <Stats adapt />
          <Effects />
          <Freeze />
          {onReady && <Drawn onReady={onReady} />}
        </PlayProvider>
      </Canvas>
      <PlayProvider value={play}>
        {street && busker && <Busk key={busker.id} encounter={busker} onTips={(tips) => keep((p) => earn(p, cornerId(busker.id), tips))} />}
        {place && <Visit key={place.id} place={place} stage={visiting!.stage} onPurse={keep} onGear={equip} />}
        {street && !busker && visiting?.stage !== 'inside' && <Hud onNext={goOn} away={(!!fighting && !leaving) || !!place} />}
        {fighting && (
          <Battle
            key={fighting.id}
            encounter={fighting}
            onWin={(id, { score }) => {
              useGame.getState().win(id, score);
              const { won, best } = useGame.getState();
              onWin?.([...won], best);
            }}
            onFinish={() => keep(refresh)}
            onGear={equip}
            onLeave={flyHome}
            newLessons={allWon && nextTier !== undefined}
            end={end}
            onNext={goOn}
          />
        )}
      </PlayProvider>
     </div>
      {paused && (
        <PlayProvider value={play}>
          <PauseMenu end={end} busking={busker?.label} visiting={place?.label} fighting={fighting && !leaving ? fighting.label : undefined} onLeave={flyHome} onHome={onHome} onChangeLook={onChangeLook} />
        </PlayProvider>
      )}
    </div>
  );
}

/** Seconds: past this, a slow phone gets its picture anyway (the curtain's own limit is longer). */
const SETTLE_LIMIT = 4;
/**
 * Tells once the place is really ready to show: every shader compiled (in the background where the browser can,
 * so a phone doesn't freeze), then a few smooth frames in a row, so the curtain lifts on a picture that moves
 * instead of one still catching up.
 */
export function Drawn({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const at = useRef({ frames: 0, time: 0, smooth: 0, compiled: false, asked: false, told: false });
  useFrame((_, dt) => {
    const a = at.current;
    if (a.told) return;
    a.frames++;
    a.time += dt;
    // After the first frame everything in the place exists, so this compiles all of it at once.
    if (!a.asked) {
      a.asked = true;
      void gl.compileAsync(scene, camera).catch(() => {}).finally(() => void (a.compiled = true));
    }
    a.smooth = dt < 1 / 24 ? a.smooth + 1 : 0;
    if ((a.compiled && a.frames >= 3 && a.smooth >= 4) || a.time > SETTLE_LIMIT) {
      a.told = true;
      onReady();
    }
  });
  return null;
}

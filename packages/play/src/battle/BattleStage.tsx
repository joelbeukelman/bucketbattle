import { memo, useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { addGroove, addStride, applyPose, BONES, buildCharacter, createLife, restArms, playSticks, type Life, type Stroke } from '@bb/characters';
import { CURB_HEIGHT } from '@bb/world';
import { LIGHTING, QUALITY } from '@bb/engine';
import { useShallow } from 'zustand/react/shallow';
import type { CharacterDef } from '@bb/schema';
import type { Mark, Pad } from '@bb/battle';
import { PlayProvider, usePlay, type PlacedEncounter } from '../play-world';
import { palette } from '../palette';
import { useQuality } from '../quality';
import { Scenery } from '../scene/Ambient';
import { City } from '../scene/City';
import { cityUniforms, CUTAWAY_RADIUS, ownMaterials } from '../scene/city-material';
import { sunOffset, useToneMapping } from '../scene/Lighting';
import { Freeze } from '../scene/Freeze';
import { Pace } from '../scene/Pace';
import { Stats } from '../scene/Stats';
import { BattleCorners } from '../scene/Corners';
import { live, useGame } from '../store';
import { instrumentOf, playerDrums } from '../career';
import { Kit, type Taps } from './Kit';
import { povLayout } from './pov-layout';
import { battleStage, SPREAD, STAGE_SCALE, type Stage } from './stage-layout';
import { BESIDE, gait, onKerb, OPPOSITE } from './walk';
import { aimCamera, cameraPose, crane, cut, ramp, reducedMotion, turnTo, type CameraPose } from './transition';

/** Where each stick is between two hits, read every frame. */
export type Strokes = Record<Pad, Stroke>;
export interface Performance {
  them: Strokes;
  you: Strokes;
  /** Whose turn it is, for the camera and the spotlight. */
  turn: 'them' | 'you' | null;
  /** Quarter notes since the round began, for heads and feet to move to; null when nothing plays. */
  beats: number | null;
  /** Your latest hit and how it matched (null = no note there). `count` goes up with every hit. */
  heard: { mark: Mark | null; count: number };
  /** Who took the battle, once it is over. */
  winner: 'them' | 'you' | null;
}
export const restStrokes = (): Strokes => ({ low: { since: 9, until: 9, next: 0.6 }, high: { since: 9, until: 9, next: 0.6 } });
export const atRest = (): Performance => ({ them: restStrokes(), you: restStrokes(), turn: null, beats: null, heard: { mark: null, count: 0 }, winner: null });

/** The musician's place in stage units, and which way they turn when you stand beside them. */
const THEM = { x: -SPREAD, turn: 0.42 };
/** Eye height in first person. */
const EYES = 1.36;
/** Where the camera waits for the player to walk out in front: straight behind their spot, a little over the shoulder. */
const BEHIND = { x: OPPOSITE.x + 0.42, y: 1.72, z: 7.6 };

export const stageMatrix = (stage: Stage) => new THREE.Matrix4().compose(new THREE.Vector3(...stage.position), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stage.yaw), new THREE.Vector3().setScalar(STAGE_SCALE));

/** Reused every frame: the walking pose, to blend with the drumming one. */
const walking = Object.fromEntries(BONES.map((b) => [b, new THREE.Quaternion()])) as Record<(typeof BONES)[number], THREE.Quaternion>;

/** Order among see-through things: first the body's depth, then its colour. */
const DEPTH = 1;
const COLOUR = 2;

function useDrummer(def: CharacterDef, fades = false) {
  const made = useMemo(() => {
    const built = buildCharacter(def, 'hero', 'drum');
    const materials: THREE.Material[] = [];
    // The player fades out. Always on, so nothing recompiles mid-move.
    const release = ownMaterials(built.root, (m) => {
      m.transparent = fades;
      materials.push(m);
    });
    // Drums that stand on the ground, as opposed to worn ones, which move with the body.
    const standing = built.root.children.filter((o) => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh));
    // Depth first, so only the front surface shows: the body fades as one solid shape, never see-through to its insides.
    const shells: THREE.SkinnedMesh[] = [];
    if (fades)
      for (const o of built.root.children.filter((c) => c instanceof THREE.SkinnedMesh)) {
        const material = (o.material as THREE.Material).clone();
        material.colorWrite = false;
        const shell = new THREE.SkinnedMesh(o.geometry, material);
        shell.bind(o.skeleton, o.bindMatrix);
        shell.frustumCulled = false;
        shell.renderOrder = DEPTH;
        o.renderOrder = COLOUR;
        shells.push(shell);
      }
    if (shells.length) built.root.add(...shells);
    return {
      ...built,
      materials,
      shells,
      standing,
      release: () => {
        release();
        for (const s of shells) (s.material as THREE.Material).dispose();
      },
    };
  }, [def, fades]);
  useEffect(() => () => {
    made.release();
    made.dispose();
  }, [made]);
  return made;
}

/** Plays a move the moment the battle is decided. */
function verdict(life: Life, seen: { winner: Performance['winner'] }, winner: Performance['winner'], me: 'them' | 'you') {
  if (winner === seen.winner) return;
  seen.winner = winner;
  if (!winner) return;
  // Held until the camera is back to see it.
  setTimeout(() => life.play(winner === me ? (me === 'you' ? 'cheer' : 'pump') : me === 'you' ? 'shrug' : 'nod'), 1100);
}

const feel = (beats: number | null, amount: number) => (beats === null || reducedMotion() ? null : { beats, amount });

/** Where the player stands, in stage units: what the musician looks at. */
const you = new THREE.Vector3();

/** The musician never leaves their spot. They only turn: to you beside them, then to you in front. */
function Them({ encounter, stage, performance }: { encounter: PlacedEncounter; stage: Stage; performance: MutableRefObject<Performance> }) {
  const { root, rig } = useDrummer(encounter.character);
  const life = useMemo(() => createLife(rig, encounter.character.id), [rig]);
  const seen = useRef({ winner: null as Performance['winner'], count: 0, rest: 1 });
  const met = THREE.MathUtils.degToRad(encounter.facing) - stage.yaw;
  useFrame((_, dt) => {
    const { them, turn, beats, heard, winner } = performance.current;
    root.position.x = THEM.x;
    root.rotation.y = turnTo(turnTo(met, THEM.turn, ramp(cut.zoom, 0.5, 1)), 0, ramp(cut.pov, 0.1, 0.6));
    applyPose(rig, 'drum', 0);
    playSticks(rig, them.low, them.high);
    // Not their turn: the sticks come off the drum, and are back on it before the next stroke.
    const busy = turn === 'them' || Math.min(them.low.until, them.high.until) < 0.7;
    seen.current.rest += (Number(!busy) - seen.current.rest) * (1 - Math.exp(-dt * (busy ? 14 : 5)));
    restArms(rig, seen.current.rest);
    if (beats !== null && !reducedMotion()) addGroove(rig, beats, turn === 'them' ? 1 : 0.6);
    verdict(life, seen.current, winner, 'them');
    if (heard.count !== seen.current.count) {
      seen.current.count = heard.count;
      if (heard.count) life.flash(heard.mark === 'perfect' ? 'surprised' : heard.mark === 'good' ? 'happy' : 'wince', 0.45);
    }
    life.mood = winner ? (winner === 'them' ? 'smug' : 'happy') : turn === 'them' ? 'focus' : turn === 'you' ? 'curious' : 'smug';
    // Eyes on the drum while they play, on you the rest of the time.
    const away = Math.atan2(you.x - THEM.x, you.z) - root.rotation.y;
    life.step(dt, { look: turn === 'them' ? { yaw: 0, pitch: -0.22 } : { yaw: turnTo(0, away, 1), pitch: 0 }, music: feel(beats, turn === 'them' ? 1 : 0.6) });
  });
  return <primitive object={root} dispose={null} />;
}

/** Points on the way to first person: your hands come up, you fade, your drums grow into the big ones. */
const HANDS = [0.52, 0.64] as const;
const FADE = [0.62, 0.86] as const;
const DRUMS = [0.62, 0.97] as const;

/** You, wherever the walk has got to (walk.ts): the same walk the street shows. Drums out once you stand. */
function You({ def, stage, performance }: { def: CharacterDef; stage: Stage; performance: MutableRefObject<Performance> }) {
  const { layout } = usePlay();
  const { root, rig, standing, materials, shells } = useDrummer(def, true);
  const life = useMemo(() => createLife(rig, 'player'), [rig]);
  const seen = useRef({ winner: null as Performance['winner'] });
  const toStage = useMemo(() => stageMatrix(stage).invert(), [stage]);
  const drums = useRef(0);
  useFrame(({ clock }, dt) => {
    const { you: strokes, turn, beats, winner } = performance.current;
    const p = live.player;
    root.position.set(p.x, stage.position[1], p.z).applyMatrix4(toStage);
    you.copy(root.position);
    root.position.y = onKerb(layout, p.x, p.z) ? 0 : -CURB_HEIGHT / STAGE_SCALE;
    root.rotation.y = p.heading - stage.yaw;

    const beside = Math.hypot(root.position.x - BESIDE.x, root.position.z - BESIDE.z) < 0.12 && cut.pov < 0.5;
    drums.current = cut.skip || reducedMotion() ? Number(beside) : THREE.MathUtils.clamp(drums.current + (beside ? dt : -dt) / 0.3, 0, 1);
    const out = ramp(drums.current);
    // Facing them, the hands come up to play too, but the drums are the first-person ones (Kit.tsx).
    const playing = Math.max(out, ramp(cut.pov, ...HANDS));
    // Walk, then blend into the drumming pose.
    applyPose(rig, 'idle', clock.elapsedTime);
    addStride(rig, gait.phase, gait.amount, gait.run);
    const hips = rig.Hips.position.y;
    for (const b of BONES) walking[b].copy(rig[b].quaternion);
    applyPose(rig, 'drum', 0);
    playSticks(rig, strokes.low, strokes.high);
    for (const b of BONES) rig[b].quaternion.slerp(walking[b], 1 - playing);
    rig.Hips.position.y = THREE.MathUtils.lerp(hips, rig.Hips.position.y, playing);
    if (beats !== null && !reducedMotion()) addGroove(rig, beats, playing);
    verdict(life, seen.current, winner, 'you');
    life.mood = winner ? (winner === 'you' ? 'thrilled' : 'wince') : 'happy';
    const across = turnTo(0, Math.atan2(THEM.x - root.position.x, -root.position.z) - root.rotation.y, 1);
    life.step(dt, { look: turn === 'you' ? null : { yaw: across, pitch: 0 }, music: feel(beats, playing) });
    // Buckets are put down in front of you, and picked up again before you walk off.
    for (const o of standing) {
      o.visible = out > 0;
      o.scale.setScalar(Math.max(0.001, out));
    }

    // The camera walks into you: from here on you are them. Your shadow stays, so nothing on the ground blinks out.
    const gone = reducedMotion() ? Math.round(cut.pov) : ramp(cut.pov, ...FADE);
    for (const s of shells) s.visible = gone > 0 && gone < 1;
    for (const m of materials) {
      m.opacity = 1 - gone;
      m.colorWrite = m.depthWrite = gone < 1;
    }
  });
  return <primitive object={root} dispose={null} />;
}

/** Lights for people on a stage. As in the studio: the sun keeps its side but comes from the front, so faces are lit. */
export function StageLights() {
  const { light } = usePlay().environment;
  // They aim at the people, not at the map's corner.
  const target = useMemo(() => new THREE.Object3D(), []);
  const sun = sunOffset(light, 12);
  return (
    <>
      <primitive object={target} />
      <directionalLight target={target} position={[sun.x, sun.y, Math.abs(sun.z) * 1.5]} color={light.sunColor} intensity={light.sunIntensity} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-far={60} shadow-bias={-0.0005} shadow-normalBias={0.03} />
      <directionalLight target={target} position={[...LIGHTING.portraitFill.position]} color={LIGHTING.portraitFill.color} intensity={LIGHTING.portraitFill.intensity} />
    </>
  );
}

export function ToneMapping() {
  useToneMapping();
  return null;
}

/** The place they were met: the same city, minus whatever would stand between the camera and the drummers. */
function Place({ stage, children }: { stage: Stage; children: ReactNode }) {
  const play = usePlay();
  const value = useMemo(() => ({ ...play, layout: stage.layout }), [play, stage]);
  useFrame(({ clock, camera, scene }) => {
    cityUniforms.uBBTime.value = clock.elapsedTime;
    // The same cutaway as the street's while the camera comes down; none once it has arrived.
    cityUniforms.uBBCamera.value.copy(camera.position);
    cityUniforms.uBBPlayer.value.set(live.player.x, 1, live.player.z).lerp(cut.stage.target, ramp(cut.zoom));
    cityUniforms.uBBRadius.value = reducedMotion() ? 0 : CUTAWAY_RADIUS * (1 - ramp(cut.zoom, 0.7, 1));
    // Haze hides the edge of the kept city. It backs off with the camera, or the flight would start in fog.
    if (scene.fog instanceof THREE.Fog) {
      const away = Math.max(0, camera.position.distanceTo(cut.stage.target) - cut.stage.position.distanceTo(cut.stage.target));
      scene.fog.near = FOG[0] + away * 1.5;
      scene.fog.far = FOG[1] + away * 2;
    }
  });
  return (
    <PlayProvider value={value}>
      <City tap={false} />
      <Scenery />
      {children}
    </PlayProvider>
  );
}
export const FOG = [26, 92] as const;

const between = (a: CameraPose, b: CameraPose, k: number, out: CameraPose) => {
  out.position.lerpVectors(a.position, b.position, k);
  out.target.lerpVectors(a.target, b.target, k);
  out.fov = THREE.MathUtils.lerp(a.fov, b.fov, k);
  return out;
};

/**
 * One camera for the whole battle. Side by side it frames both drummers whatever the screen shape, leaning towards
 * whoever is playing; `cut.zoom` brings it in from the street and `cut.pov` takes it into the player's eyes.
 */
function BattleCamera({ performance, stage, taps, pov, asking }: { performance: MutableRefObject<Performance>; stage: Stage; taps: MutableRefObject<Taps>; pov: CameraPose; asking: boolean }) {
  const lean = useRef(0);
  /** 1 while a card is up: the two drummers make room, to the left half of a roomy screen (play.css), or upwards on an upright one. */
  const aside = useRef<number>();
  const glow = useRef<THREE.Mesh>(null!);
  const toCity = useMemo(() => stageMatrix(stage), [stage]);
  const face = useRef(cameraPose());
  const shoulder = useRef(cameraPose());
  const shot = useRef(cameraPose());
  const flight = useRef(cameraPose());
  useFrame(({ camera, size, clock }, dt) => {
    const { turn } = performance.current;
    const reduced = reducedMotion();
    const want = turn === 'them' ? -1 : turn === 'you' ? 1 : 0;
    lean.current += (want - lean.current) * (1 - Math.exp(-dt * 3));
    const half = Math.tan(THREE.MathUtils.degToRad(FACE_FOV / 2));
    const inPov = reduced ? Math.round(cut.pov) : cut.pov;
    const roomy = size.width > size.height && size.width >= 800 && size.height > 480;
    const upright = size.width < size.height;
    const to = asking && (roomy || upright) ? 1 : 0;
    aside.current = aside.current === undefined || reduced ? to : aside.current + (to - aside.current) * (1 - Math.exp(-dt * 4));
    // Not on the street and not in first person: there the drums you see must be the drums you hit.
    const away = aside.current * (1 - ramp(inPov, 0, 0.5)) * (reduced ? 1 : cut.zoom);
    const beside = upright ? 0 : away;
    const fit = Math.max(2.35 / 2 / half, (3.2 - beside * 0.6) / 2 / (half * (size.width / size.height) * (1 - beside / 2)));
    const x = reduced ? 0 : lean.current * 0.14 * (1 - inPov);
    const f = face.current;
    f.position.set(x * 2, 1.5, fit * (1 - Math.abs(x / 0.14) * 0.05) + 0.4);
    f.target.set(x * 2, 0.98, 0);
    f.fov = FACE_FOV;

    // Ease straight back to give the player room to walk out in front, then straight forward into their eyes.
    // The heading never changes: every pose looks along the stage's own depth.
    const behind = shoulder.current;
    behind.position.set(BEHIND.x, BEHIND.y, Math.max(BEHIND.z, f.position.z * 0.85));
    behind.target.set(BEHIND.x, 1, 0);
    behind.fov = 34;
    const view = between(between(f, behind, ramp(inPov, 0, 0.6), shot.current), pov, ramp(inPov, 0.52, 1), shot.current);
    if (inPov > 0 && !reduced) {
      // Breathing, a glance up at them on their turn, and a knock with every hit.
      const t = clock.elapsedTime;
      const since = (window.performance.now() - Math.max(taps.current.low.time, taps.current.high.time)) / 1000;
      const knock = Math.exp(-since / 0.07) * 0.008;
      view.position.y += (Math.sin(t * 1.7) * 0.003 - knock) * inPov;
      view.target.y += (Math.max(0, -lean.current) * 0.09 - knock * 2) * inPov;
    }
    for (const v of [view.position, view.target]) v.applyMatrix4(toCity);
    cut.stage.position.copy(view.position);
    cut.stage.target.copy(view.target);
    cut.stage.fov = view.fov;
    aimCamera(camera, cut.zoom < 1 && !reduced ? crane(cut.street, cut.stage, cut.zoom, flight.current) : view);
    const lens = camera as THREE.PerspectiveCamera;
    if (away > 1e-3) lens.setViewOffset(size.width, size.height, (beside * size.width) / 4, (away - beside) * size.height * 0.13, size.width, size.height);
    else if (lens.view?.enabled) lens.clearViewOffset();

    // In first person only their spot lights up: yours is under your feet.
    glow.current.position.x = lean.current * SPREAD;
    (glow.current.material as THREE.MeshBasicMaterial).opacity = Math.max(-lean.current, lean.current * (1 - inPov)) * (0.5 + Math.sin(clock.elapsedTime * 6) * 0.06);
  });
  return (
    <mesh ref={glow} rotation-x={-Math.PI / 2} position={[0, 0.03, 0.15]}>
      <circleGeometry args={[0.85, 40]} />
      <meshBasicMaterial color={palette.accent} transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}
const FACE_FOV = 30;

/** The view through the player's eyes for this screen shape, and the drums that belong in it. */
function FirstPerson({ performance, stage, taps, asking }: { performance: MutableRefObject<Performance>; stage: Stage; taps: MutableRefObject<Taps>; asking: boolean }) {
  const drums = usePlayerDrums();
  const aspect = useThree((s) => s.size.width / s.size.height);
  const layout = useMemo(() => povLayout(aspect), [aspect]);
  const pov = useMemo((): CameraPose => ({ position: new THREE.Vector3(OPPOSITE.x, EYES, OPPOSITE.z), target: new THREE.Vector3(OPPOSITE.x, 0.78, 0), fov: layout.fov }), [layout]);
  return (
    <>
      <BattleCamera performance={performance} stage={stage} taps={taps} pov={pov} asking={asking} />
      <Kit drums={drums} pose={pov} layout={layout} taps={taps} shown={kitShown} />
    </>
  );
}
const kitShown = () => (reducedMotion() ? Math.round(cut.pov) : ramp(cut.pov, ...DRUMS));

/** Starts the flight once the stage has really been drawn: the first frame compiles every shader. */
function Ready() {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3) cut.ready = true;
  });
  return null;
}

/** This level's drum, the way the player likes it. */
export function usePlayerDrums() {
  const { playerInstrument } = usePlay().world;
  const { gear, purse } = useGame(useShallow(({ gear, purse }) => ({ gear, purse })));
  return useMemo(() => playerDrums(playerInstrument, gear, purse), [playerInstrument, gear, purse]);
}

/** `asking`: a card is up. Every tap redraws the battle's own page, which must not go through this whole scene each time. */
export const BattleStage = memo(function BattleStage({ encounter, performance, taps, asking = false }: { encounter: PlacedEncounter; performance: MutableRefObject<Performance>; taps: MutableRefObject<Taps>; asking?: boolean }) {
  const { player, layout, environment: { light, atmosphere } } = usePlay();
  const drums = usePlayerDrums();
  // As sharp as the street, which has already found out what this device can draw.
  const dpr = useQuality((s) => Math.min(window.devicePixelRatio, QUALITY[s.tier].dpr) * s.scale);
  const stage = useMemo(() => battleStage(layout, encounter), [layout, encounter]);
  const you = useMemo((): CharacterDef => ({ ...player, instrument: instrumentOf(drums) }), [player, drums]);
  return (
    <Canvas frameloop="never" shadows dpr={dpr} camera={{ fov: FACE_FOV, near: 0.15, far: 240, position: [0, 1.5, 5] }}>
      <color attach="background" args={[atmosphere.color]} />
      <fog attach="fog" args={[atmosphere.color, ...FOG]} />
      <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
      <Place stage={stage}>
        <BattleCorners encounter={encounter} performance={performance} />
      </Place>
      <group position={stage.position} rotation-y={stage.yaw} scale={STAGE_SCALE}>
        <StageLights />
        <Them encounter={encounter} stage={stage} performance={performance} />
        <You def={you} stage={stage} performance={performance} />
        <FirstPerson performance={performance} stage={stage} taps={taps} asking={asking} />
      </group>
      <Ready />
      <Pace />
      <Freeze />
      <Stats adapt />
      <ToneMapping />
    </Canvas>
  );
});

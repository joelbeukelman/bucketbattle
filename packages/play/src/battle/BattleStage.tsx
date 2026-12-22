import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { addStride, applyPose, BONES, buildCharacter, setSticks, type Rig } from '@bb/characters';
import { CURB_HEIGHT } from '@bb/world';
import { LIGHTING } from '@bb/engine';
import type { CharacterDef } from '@bb/schema';
import type { Pad } from '@bb/battle';
import { PlayProvider, usePlay, type PlacedEncounter } from '../play-world';
import { palette } from '../palette';
import { Scenery } from '../scene/Ambient';
import { City } from '../scene/City';
import { cityUniforms, CUTAWAY_RADIUS, ownMaterials } from '../scene/city-material';
import { sunOffset, useToneMapping } from '../scene/Lighting';
import { Stats } from '../scene/Stats';
import { live } from '../store';
import { Kit, type Taps } from './Kit';
import { povLayout } from './pov-layout';
import { battleStage, SPREAD, STAGE_SCALE, type Stage } from './stage-layout';
import { BESIDE, gait, onKerb, OPPOSITE } from './walk';
import { aimCamera, cameraPose, crane, cut, ramp, reducedMotion, turnTo, type CameraPose } from './transition';

/** Seconds since each stick last struck and until it strikes next, read every frame. */
export type Strokes = Record<Pad, { since: number; until: number }>;
export interface Performance {
  them: Strokes;
  you: Strokes;
  /** Whose turn it is, for the camera and the spotlight. */
  turn: 'them' | 'you' | null;
}
export const restStrokes = (): Strokes => ({ low: { since: 9, until: 9 }, high: { since: 9, until: 9 } });

/** Stick height through a stroke: snaps down onto the beat, rebounds, hovers. */
const lift = ({ since, until }: Strokes[Pad]) => Math.min(Math.min(1, since / 0.13) * 0.55, Math.max(0, until / 0.06));

/** The musician's place in stage units, and which way they turn when you stand beside them. */
const THEM = { x: -SPREAD, turn: 0.42 };
/** Eye height in first person. */
const EYES = 1.36;
/** Where the camera waits for the player to walk out in front: straight behind their spot, a little over the shoulder. */
const BEHIND = { x: OPPOSITE.x + 0.42, y: 1.72, z: 7.6 };

const stageMatrix = (stage: Stage) => new THREE.Matrix4().compose(new THREE.Vector3(...stage.position), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stage.yaw), new THREE.Vector3().setScalar(STAGE_SCALE));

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

/** Head dips with every stroke, and whoever waits looks across at the other. */
function nod(rig: Rig, s: Strokes, look: number, dt: number, state: { look: number }) {
  rig.Head.rotation.x += Math.max(0, 1 - Math.min(s.low.since, s.high.since) / 0.2) * 0.12;
  state.look += (look - state.look) * Math.min(1, dt * 6);
  rig.Head.rotation.y += state.look;
}

/** The musician never leaves their spot. They only turn: to you beside them, then to you in front. */
function Them({ encounter, stage, performance }: { encounter: PlacedEncounter; stage: Stage; performance: MutableRefObject<Performance> }) {
  const { root, rig } = useDrummer(encounter.character);
  const head = useRef({ look: 0 });
  const met = THREE.MathUtils.degToRad(encounter.facing) - stage.yaw;
  useFrame((_, dt) => {
    const { them, turn } = performance.current;
    root.position.x = THEM.x;
    root.rotation.y = turnTo(turnTo(met, THEM.turn, ramp(cut.zoom, 0.5, 1)), 0, ramp(cut.pov, 0.1, 0.6));
    applyPose(rig, 'drum', 0);
    setSticks(rig, lift(them.low), lift(them.high));
    // Their eyes follow you as you walk round.
    nod(rig, them, turn === 'you' && cut.pov === 0 ? -THEM.turn * 0.7 : 0, dt, head.current);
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
  const head = useRef({ look: 0 });
  const toStage = useMemo(() => stageMatrix(stage).invert(), [stage]);
  const drums = useRef(0);
  useFrame(({ clock }, dt) => {
    const { you, turn } = performance.current;
    const p = live.player;
    root.position.set(p.x, stage.position[1], p.z).applyMatrix4(toStage);
    root.position.y = onKerb(layout, p.x, p.z) ? 0 : -CURB_HEIGHT / STAGE_SCALE;
    root.rotation.y = p.heading - stage.yaw;

    const beside = Math.hypot(root.position.x - BESIDE.x, root.position.z - BESIDE.z) < 0.12 && cut.pov < 0.5;
    drums.current = cut.skip || reducedMotion() ? Number(beside) : THREE.MathUtils.clamp(drums.current + (beside ? dt : -dt) / 0.3, 0, 1);
    const out = ramp(drums.current);
    // Facing them, the hands come up to play too, but the drums are the first-person ones (Kit.tsx).
    const playing = Math.max(out, ramp(cut.pov, ...HANDS));
    // Walk, then blend into the drumming pose.
    applyPose(rig, 'idle', clock.elapsedTime);
    addStride(rig, gait.phase, gait.amount);
    const hips = rig.Hips.position.y;
    for (const b of BONES) walking[b].copy(rig[b].quaternion);
    applyPose(rig, 'drum', 0);
    setSticks(rig, lift(you.low), lift(you.high));
    for (const b of BONES) rig[b].quaternion.slerp(walking[b], 1 - playing);
    rig.Hips.position.y = THREE.MathUtils.lerp(hips, rig.Hips.position.y, playing);
    nod(rig, you, turn === 'them' && cut.pov === 0 ? -BESIDE.turn * 0.7 : 0, dt, head.current);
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

function ToneMapping() {
  useToneMapping();
  return null;
}

/** The place they were met: the same city, minus whatever would stand between the camera and the drummers. */
function Place({ stage }: { stage: Stage }) {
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
    </PlayProvider>
  );
}
const FOG = [26, 92] as const;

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
function BattleCamera({ performance, stage, taps, pov }: { performance: MutableRefObject<Performance>; stage: Stage; taps: MutableRefObject<Taps>; pov: CameraPose }) {
  const lean = useRef(0);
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
    const fit = Math.max(2.35 / 2 / half, 3.2 / 2 / (half * (size.width / size.height)));
    const inPov = reduced ? Math.round(cut.pov) : cut.pov;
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
function FirstPerson({ performance, stage, taps }: { performance: MutableRefObject<Performance>; stage: Stage; taps: MutableRefObject<Taps> }) {
  const { world } = usePlay();
  const aspect = useThree((s) => s.size.width / s.size.height);
  const layout = useMemo(() => povLayout(aspect), [aspect]);
  const pov = useMemo((): CameraPose => ({ position: new THREE.Vector3(OPPOSITE.x, EYES, OPPOSITE.z), target: new THREE.Vector3(OPPOSITE.x, 0.78, 0), fov: layout.fov }), [layout]);
  return (
    <>
      <BattleCamera performance={performance} stage={stage} taps={taps} pov={pov} />
      <Kit instrument={world.playerInstrument} pose={pov} layout={layout} taps={taps} shown={kitShown} />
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

export function BattleStage({ encounter, performance, taps }: { encounter: PlacedEncounter; performance: MutableRefObject<Performance>; taps: MutableRefObject<Taps> }) {
  const { player, world, layout, environment: { light, atmosphere } } = usePlay();
  const stage = useMemo(() => battleStage(layout, encounter), [layout, encounter]);
  // Lights aim at the drummers, not at the map's corner.
  const target = useMemo(() => new THREE.Object3D(), []);
  const you = useMemo((): CharacterDef => ({ ...player, instrument: world.playerInstrument }), [player, world.playerInstrument]);
  const sun = sunOffset(light, 12);
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: FACE_FOV, near: 0.15, far: 240, position: [0, 1.5, 5] }}>
      <color attach="background" args={[atmosphere.color]} />
      <fog attach="fog" args={[atmosphere.color, ...FOG]} />
      <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
      <Place stage={stage} />
      <group position={stage.position} rotation-y={stage.yaw} scale={STAGE_SCALE}>
        <primitive object={target} />
        {/* As in the studio: the sun keeps its side but comes from the front, so faces are lit. */}
        <directionalLight target={target} position={[sun.x, sun.y, Math.abs(sun.z) * 1.5]} color={light.sunColor} intensity={light.sunIntensity} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-far={60} shadow-bias={-0.0005} shadow-normalBias={0.03} />
        <directionalLight target={target} position={[...LIGHTING.portraitFill.position]} color={LIGHTING.portraitFill.color} intensity={LIGHTING.portraitFill.intensity} />
        <Them encounter={encounter} stage={stage} performance={performance} />
        <You def={you} stage={stage} performance={performance} />
        <FirstPerson performance={performance} stage={stage} taps={taps} />
      </group>
      <Ready />
      <Stats />
      <ToneMapping />
    </Canvas>
  );
}

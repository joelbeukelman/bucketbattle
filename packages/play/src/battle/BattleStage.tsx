import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { applyPose, buildCharacter, setSticks } from '@bb/characters';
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
import { battleStage, STAGE_SCALE, type Stage } from './stage-layout';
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

const SPREAD = 0.82;
/** Where a drummer stands in stage space, and which way they face. */
interface Mark {
  x: number;
  z: number;
  turn: number;
}
const MARKS: Record<'them' | 'you', Mark> = { them: { x: -SPREAD, z: 0, turn: 0.42 }, you: { x: SPREAD, z: 0, turn: -0.42 } };
/** First person: straight across from them, eyes at the player's height. */
const EYES = { x: -SPREAD + 0.03, y: 1.36, z: 4.4 };
/** Where the jump to first person passes over the player's shoulder. */
const SHOULDER = { x: 0.62, y: 1.95, z: 6.1 };

const stageMatrix = (stage: Stage) => new THREE.Matrix4().compose(new THREE.Vector3(...stage.position), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stage.yaw), new THREE.Vector3().setScalar(STAGE_SCALE));

/** A hop from one spot to the next: up, over, and a small squash on landing. Returns how squashed they are. */
function hop(o: THREE.Object3D, from: Mark, to: Mark, k: number, height: number) {
  const e = ramp(k);
  o.position.set(THREE.MathUtils.lerp(from.x, to.x, e), Math.sin(Math.PI * e) * height, THREE.MathUtils.lerp(from.z, to.z, e));
  o.rotation.y = turnTo(from.turn, to.turn, e);
  // Crouch before, stretch in the air, squash after (anticipation and follow-through).
  const crouch = Math.sin(Math.PI * THREE.MathUtils.clamp(k / 0.22, 0, 1)) + Math.sin(Math.PI * THREE.MathUtils.clamp((k - 0.8) / 0.2, 0, 1)) * 1.3;
  const s = 1 + (Math.sin(Math.PI * e) * 0.07 - crouch * 0.07) * Math.min(1, height * 3);
  o.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
}

function Drummer({ def, side, street, performance }: { def: CharacterDef; side: 'them' | 'you'; street: Mark; performance: MutableRefObject<Performance> }) {
  const [built, release, materials] = useMemo(() => {
    const b = buildCharacter(def, 'hero', 'drum');
    const own: THREE.Material[] = [];
    // The player dissolves in grain, like the cutaway. Always on, so nothing recompiles mid-move.
    const release = ownMaterials(b.root, (m) => {
      if (side === 'you') m.alphaHash = true;
      own.push(m);
    });
    return [b, release, own] as const;
  }, [def, side]);
  useEffect(() => () => {
    release();
    built.dispose();
  }, [built, release]);
  const nod = useRef(0);
  const inFront = useMemo((): Mark => ({ x: EYES.x, z: EYES.z, turn: Math.PI }), []);
  const across = useMemo((): Mark => ({ ...MARKS.them, turn: 0 }), []);
  useFrame((_, dt) => {
    const p = performance.current;
    const s = p[side];
    const mark = MARKS[side];
    const { root, rig } = built;
    const reduced = reducedMotion();
    // From where they stood on the street to their mark, while the camera swoops in; you land just after them.
    const arrive = reduced ? 1 : THREE.MathUtils.clamp((cut.zoom - (side === 'them' ? 0.42 : 0.5)) / 0.42, 0, 1);
    if (side === 'them') {
      hop(root, street, mark, arrive, 0.22);
      root.rotation.y = turnTo(root.rotation.y, across.turn, ramp(cut.pov, 0.1, 0.6));
    } else {
      const jump = reduced ? Math.round(cut.pov) : THREE.MathUtils.clamp((cut.pov - 0.02) / 0.5, 0, 1);
      if (jump > 0) hop(root, mark, inFront, jump, 0.55);
      else hop(root, street, mark, arrive, 0.3);
    }
    applyPose(rig, 'drum', 0);
    setSticks(rig, lift(s.low), lift(s.high));
    // Head dips with every stroke; whoever is waiting looks across at the other.
    const struck = Math.min(s.low.since, s.high.since);
    rig.Head.rotation.x = Math.max(0, 1 - struck / 0.2) * 0.12;
    const look = p.turn && p.turn !== side && cut.pov === 0 ? -mark.turn * 0.7 : 0;
    nod.current += (look - nod.current) * Math.min(1, dt * 6);
    rig.Head.rotation.y = nod.current;
  });
  // As the camera passes the player's shoulder they dissolve: from here on you are them.
  useFrame(() => {
    if (side !== 'you') return;
    const gone = ramp(cut.pov, 0.34, 0.47);
    built.root.visible = gone < 1;
    for (const m of materials) m.opacity = 1 - gone;
  });
  return <primitive object={built.root} dispose={null} />;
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
    f.target.set(x, 0.98, 0);
    f.fov = FACE_FOV;

    // Back over the player's shoulder as they jump in front, then forward into their eyes: two overlapping moves, no stop between.
    const over = shoulder.current;
    over.position.set(SHOULDER.x, SHOULDER.y, Math.max(SHOULDER.z, Math.min(f.position.z, 8)));
    over.target.set(-0.35, 1.02, 0);
    over.fov = 34;
    const view = between(between(f, over, ramp(inPov, 0, 0.62), shot.current), pov, ramp(inPov, 0.4, 1), shot.current);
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
  const pov = useMemo((): CameraPose => ({ position: new THREE.Vector3(EYES.x, EYES.y, EYES.z), target: new THREE.Vector3(EYES.x, 0.78, 0), fov: layout.fov }), [layout]);
  return (
    <>
      <BattleCamera performance={performance} stage={stage} taps={taps} pov={pov} />
      <Kit instrument={world.playerInstrument} pose={pov} layout={layout} taps={taps} shown={kitShown} />
    </>
  );
}
const kitShown = () => (reducedMotion() ? Math.round(cut.pov) : THREE.MathUtils.clamp((cut.pov - 0.6) / 0.36, 0, 1));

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
  // Both start where they stood on the street, so the change of models doesn't show as a jump.
  const street = useMemo(() => {
    const toStage = stageMatrix(stage).invert();
    const spot = (x: number, z: number, heading: number): Mark => {
      const p = new THREE.Vector3(x, stage.position[1], z).applyMatrix4(toStage);
      return { x: p.x, z: p.z, turn: heading - stage.yaw };
    };
    const { x, z, heading } = live.player;
    return { them: spot(...encounter.at, THREE.MathUtils.degToRad(encounter.facing)), you: spot(x, z, heading) };
  }, [stage, encounter]);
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
        <Drummer def={encounter.character} side="them" street={street.them} performance={performance} />
        <Drummer def={you} side="you" street={street.you} performance={performance} />
        <FirstPerson performance={performance} stage={stage} taps={taps} />
      </group>
      <Ready />
      <Stats />
      <ToneMapping />
    </Canvas>
  );
}

import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { applyPose, buildCharacter, setSticks } from '@bb/characters';
import { LIGHTING } from '@bb/engine';
import type { CharacterDef } from '@bb/schema';
import type { Pad } from '@bb/battle';
import { PlayProvider, usePlay, type PlacedEncounter } from '../play-world';
import { palette } from '../palette';
import { Scenery } from '../scene/Ambient';
import { City } from '../scene/City';
import { cityUniforms, ownMaterials } from '../scene/city-material';
import { sunOffset, useToneMapping } from '../scene/Lighting';
import { Stats } from '../scene/Stats';
import { battleStage, STAGE_SCALE, type Stage } from './stage-layout';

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

function Drummer({ def, x, turn, side, performance }: { def: CharacterDef; x: number; turn: number; side: 'them' | 'you'; performance: MutableRefObject<Performance> }) {
  const [built, release] = useMemo(() => {
    const b = buildCharacter(def, 'hero', 'drum');
    return [b, ownMaterials(b.root)] as const;
  }, [def]);
  useEffect(() => () => {
    release();
    built.dispose();
  }, [built, release]);
  const nod = useRef(0);
  useFrame((_, dt) => {
    const p = performance.current;
    const s = p[side];
    applyPose(built.rig, 'drum', 0);
    setSticks(built.rig, lift(s.low), lift(s.high));
    // Head dips with every stroke; whoever is waiting looks across at the other.
    const struck = Math.min(s.low.since, s.high.since);
    built.rig.Head.rotation.x = Math.max(0, 1 - struck / 0.2) * 0.12;
    const look = p.turn && p.turn !== side ? -turn * 0.7 : 0;
    nod.current += (look - nod.current) * Math.min(1, dt * 6);
    built.rig.Head.rotation.y = nod.current;
  });
  return <primitive object={built.root} position={[x, 0, 0]} rotation-y={turn} dispose={null} />;
}

const SPREAD = 0.82;

function ToneMapping() {
  useToneMapping();
  return null;
}

/** The place they were met: the same city, minus whatever would stand between the camera and the drummers. */
function Place({ stage }: { stage: Stage }) {
  const play = usePlay();
  const value = useMemo(() => ({ ...play, layout: stage.layout }), [play, stage]);
  useFrame(({ clock, camera }) => {
    cityUniforms.uBBTime.value = clock.elapsedTime;
    // Nothing to cut away here: with player and camera in one place the street's cutaway never fires.
    cityUniforms.uBBCamera.value.copy(camera.position);
    cityUniforms.uBBPlayer.value.copy(camera.position);
  });
  return (
    <PlayProvider value={value}>
      <City tap={false} />
      <Scenery />
    </PlayProvider>
  );
}

/** Frames both drummers whatever the screen shape, leaning towards whoever is playing. */
function BattleCamera({ performance, stage }: { performance: MutableRefObject<Performance>; stage: Stage }) {
  const lean = useRef(0);
  const glow = useRef<THREE.Mesh>(null!);
  const toCity = useMemo(() => new THREE.Matrix4().compose(new THREE.Vector3(...stage.position), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stage.yaw), new THREE.Vector3().setScalar(STAGE_SCALE)), [stage]);
  const aim = useRef(new THREE.Vector3());
  useFrame(({ camera, size, clock }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const { turn } = performance.current;
    const want = turn === 'them' ? -1 : turn === 'you' ? 1 : 0;
    lean.current += (want - lean.current) * Math.min(1, dt * 3);
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const fit = Math.max(2.35 / 2 / half, 3.2 / 2 / (half * (size.width / size.height)));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const x = reduced ? 0 : lean.current * 0.14;
    cam.position.set(x * 2, 1.5, fit * (1 - Math.abs(reduced ? 0 : lean.current) * 0.05) + 0.4).applyMatrix4(toCity);
    cam.lookAt(aim.current.set(x, 0.98, 0).applyMatrix4(toCity));
    glow.current.position.x = lean.current * SPREAD;
    (glow.current.material as THREE.MeshBasicMaterial).opacity = Math.abs(lean.current) * (0.5 + Math.sin(clock.elapsedTime * 6) * 0.06);
  });
  return (
    <mesh ref={glow} rotation-x={-Math.PI / 2} position={[0, 0.03, 0.15]}>
      <circleGeometry args={[0.85, 40]} />
      <meshBasicMaterial color={palette.accent} transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

export function BattleStage({ encounter, performance }: { encounter: PlacedEncounter; performance: MutableRefObject<Performance> }) {
  const { player, world, layout, environment: { light, atmosphere } } = usePlay();
  const stage = useMemo(() => battleStage(layout, encounter), [layout, encounter]);
  // Lights aim at the drummers, not at the map's corner.
  const target = useMemo(() => new THREE.Object3D(), []);
  const you = useMemo((): CharacterDef => ({ ...player, instrument: world.playerInstrument }), [player, world.playerInstrument]);
  const sun = sunOffset(light, 12);
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 30, near: 0.5, far: 160, position: [0, 1.5, 5] }}>
      <color attach="background" args={[atmosphere.color]} />
      <fog attach="fog" args={[atmosphere.color, 26, 92]} />
      <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
      <Place stage={stage} />
      <group position={stage.position} rotation-y={stage.yaw} scale={STAGE_SCALE}>
        <primitive object={target} />
        {/* As in the studio: the sun keeps its side but comes from the front, so faces are lit. */}
        <directionalLight target={target} position={[sun.x, sun.y, Math.abs(sun.z) * 1.5]} color={light.sunColor} intensity={light.sunIntensity} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-far={60} shadow-bias={-0.0005} shadow-normalBias={0.03} />
        <directionalLight target={target} position={[...LIGHTING.portraitFill.position]} color={LIGHTING.portraitFill.color} intensity={LIGHTING.portraitFill.intensity} />
        <Drummer def={encounter.character} x={-SPREAD} turn={0.42} side="them" performance={performance} />
        <Drummer def={you} x={SPREAD} turn={-0.42} side="you" performance={performance} />
        <BattleCamera performance={performance} stage={stage} />
      </group>
      <Stats />
      <ToneMapping />
    </Canvas>
  );
}

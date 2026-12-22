import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { applyPose, buildCharacter, setSticks } from '@bb/characters';
import { LIGHTING } from '@bb/engine';
import type { CharacterDef } from '@bb/schema';
import type { Pad } from '@bb/battle';
import { usePlay, type PlacedEncounter } from '../play-world';
import { openGround, palette, wallColor } from '../palette';
import { ownMaterials } from '../scene/city-material';
import { sunOffset, useToneMapping } from '../scene/Lighting';
import { Stats } from '../scene/Stats';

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

/** The place they were met, as a small stage: its ground, its trees, and the block's buildings in the haze. */
function Place({ encounter }: { encounter: PlacedEncounter }) {
  const { layout, environment: { surfaces, atmosphere } } = usePlay();
  const { ground, trees, walls } = useMemo(() => {
    const [x, z] = encounter.at;
    const within = (r: { x: number; z: number; w: number; d: number }) => x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d;
    const block = layout.blocks.find((b) => within(b.outer));
    const lot = block?.lots.find((l) => within(l.rect));
    const feature = lot?.kind === 'open' ? lot.feature : null;
    const green = feature === 'park' || feature === 'garden';
    return { ground: feature ? openGround[feature] : surfaces.sidewalk, trees: green ? 9 : feature === 'court' || feature === 'skate' ? 2 : 4, walls: wallColor(block?.def.theme ?? 'shops', 0.5) };
  }, [layout, encounter, surfaces]);
  const props = useMemo(() => {
    const wobble = (i: number, k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
    const buildings = Array.from({ length: 11 }, (_, i) => {
      const a = ((i - 5) / 11) * Math.PI * 1.15;
      const h = 2.6 + wobble(i, 1) * 3.6;
      return { x: Math.sin(a) * 15, z: -Math.cos(a) * 15 + 1, a: -a, h, w: 2.9 + wobble(i, 2) * 0.9 };
    });
    const greens = Array.from({ length: trees }, (_, i) => {
      const a = ((i + 0.5) / trees - 0.5) * 2.1;
      const r = 5 + wobble(i, 3) * 4;
      return { x: Math.sin(a) * r, z: -Math.cos(a) * r, s: 0.8 + wobble(i, 4) * 0.5 };
    });
    return { buildings, greens };
  }, [trees]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02}>
        <circleGeometry args={[40, 48]} />
        <meshStandardMaterial color={surfaces.asphalt} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[9.5, 48]} />
        <meshStandardMaterial color={ground} roughness={1} />
      </mesh>
      {props.buildings.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2, b.z]} rotation-y={b.a}>
          <boxGeometry args={[b.w, b.h, 3]} />
          <meshStandardMaterial color={new THREE.Color(walls).multiplyScalar(0.72).lerp(new THREE.Color(atmosphere.color), (i % 3) * 0.14)} flatShading />
        </mesh>
      ))}
      {props.greens.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
          <mesh position-y={0.7}>
            <cylinderGeometry args={[0.09, 0.13, 1.4, 5]} />
            <meshStandardMaterial color={palette.trunk} flatShading />
          </mesh>
          <mesh position-y={2} rotation-y={i}>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={surfaces.canopy} flatShading />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Frames both drummers whatever the screen shape, leaning towards whoever is playing. */
function BattleCamera({ performance }: { performance: MutableRefObject<Performance> }) {
  const lean = useRef(0);
  const glow = useRef<THREE.Mesh>(null!);
  useFrame(({ camera, size, clock }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const { turn } = performance.current;
    const want = turn === 'them' ? -1 : turn === 'you' ? 1 : 0;
    lean.current += (want - lean.current) * Math.min(1, dt * 3);
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const fit = Math.max(2.35 / 2 / half, 3.2 / 2 / (half * (size.width / size.height)));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const x = reduced ? 0 : lean.current * 0.14;
    cam.position.set(x * 2, 1.5, fit * (1 - Math.abs(reduced ? 0 : lean.current) * 0.05) + 0.4);
    cam.lookAt(x, 0.98, 0);
    glow.current.position.x = lean.current * SPREAD;
    (glow.current.material as THREE.MeshBasicMaterial).opacity = Math.abs(lean.current) * (0.5 + Math.sin(clock.elapsedTime * 6) * 0.06);
  });
  return (
    <mesh ref={glow} rotation-x={-Math.PI / 2} position={[0, 0.01, 0.15]}>
      <circleGeometry args={[0.85, 40]} />
      <meshBasicMaterial color={palette.accent} transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

export function BattleStage({ encounter, performance }: { encounter: PlacedEncounter; performance: MutableRefObject<Performance> }) {
  const { player, world, environment: { light, atmosphere } } = usePlay();
  const you = useMemo((): CharacterDef => ({ ...player, instrument: world.playerInstrument }), [player, world.playerInstrument]);
  const sun = sunOffset(light, 6);
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 30, near: 0.1, far: 60, position: [0, 1.5, 5] }}>
      <color attach="background" args={[atmosphere.color]} />
      <fog attach="fog" args={[atmosphere.color, 14, 46]} />
      <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
      {/* As in the studio: the sun keeps its side but comes from the front, so faces are lit. */}
      <directionalLight position={[sun.x, sun.y, Math.abs(sun.z) * 1.5]} color={light.sunColor} intensity={light.sunIntensity} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0005} />
      <directionalLight position={[...LIGHTING.portraitFill.position]} color={LIGHTING.portraitFill.color} intensity={LIGHTING.portraitFill.intensity} />
      <Place encounter={encounter} />
      <Drummer def={encounter.character} x={-SPREAD} turn={0.42} side="them" performance={performance} />
      <Drummer def={you} x={SPREAD} turn={-0.42} side="you" performance={performance} />
      <Stats />
      <ToneMapping />
      <BattleCamera performance={performance} />
    </Canvas>
  );
}

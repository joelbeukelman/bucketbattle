import { useDeferredValue, useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { addGroove, applyPose, buildCharacter, createLife, playSticks, type Gesture, type Mood } from '@bb/characters';
import { strokeAt, streetGroove } from '@bb/audio';
import type { CharacterDef } from '@bb/schema';
import { PlayProvider, usePlay } from '../play-world';
import { Drawn } from '../Game';
import { FOG, StageLights, stageMatrix, ToneMapping } from '../battle/BattleStage';
import { battleStage, SPREAD, STAGE_SCALE } from '../battle/stage-layout';
import { aimCamera, cameraPose, reducedMotion, turnTo } from '../battle/transition';
import { Scenery } from '../scene/Ambient';
import { City } from '../scene/City';
import { cityUniforms, ownMaterials } from '../scene/city-material';
import { Stats } from '../scene/Stats';
import { audio } from '../sound';
import { crop, type Area } from './crop';

/** What just happened, for the character to answer. A new object every time. */
export interface Reaction {
  gesture?: Gesture;
  mood?: Mood;
}
export interface FrontStageProps {
  look: CharacterDef;
  /** 'pair' shows you with Gallon; otherwise the part of you being changed. */
  shot: 'pair' | Area;
  /** The part of the screen no panel covers: people are framed inside it. */
  view: RefObject<HTMLElement>;
  /** How far the character has been turned by hand, in radians. */
  spin: MutableRefObject<number>;
  reaction: Reaction | null;
  onReady: () => void;
}

const FOV = 28;
const FIDGETS: Gesture[] = ['airdrum', 'wave', 'peek', 'preen', 'stretch', 'shoes'];
const YOU = { x: SPREAD, turn: -0.3 };
const HIM = { x: -SPREAD, turn: 0.34 };

function useHero(def: CharacterDef, pose: 'idle' | 'drum') {
  const made = useMemo(() => {
    const built = buildCharacter(def, 'hero', pose);
    return { ...built, release: ownMaterials(built.root, () => {}) };
  }, [def, pose]);
  useEffect(() => () => {
    made.release();
    made.dispose();
  }, [made]);
  return made;
}

function You({ look, shot, spin, reaction }: Pick<FrontStageProps, 'look' | 'shot' | 'spin' | 'reaction'>) {
  // Sliders and colour taps come faster than a phone can rebuild a character.
  const { root, rig } = useHero(useDeferredValue(look), 'idle');
  const life = useRef<ReturnType<typeof createLife>>();
  life.current ??= createLife(rig, 'player');
  life.current.wear(rig);
  life.current.mood = 'happy';
  life.current.fidgets = shot === 'pair' || shot === 'all' ? FIDGETS : [];
  const time = useRef(0);
  const pop = useRef(1);
  const turn = useRef(0);
  const glance = useRef({ in: 4, at: 0 });
  useEffect(() => {
    if (!reaction) return;
    if (reaction.gesture) life.current!.play(reaction.gesture);
    if (reaction.mood) life.current!.flash(reaction.mood, 1.1);
    pop.current = 0;
  }, [reaction]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    time.current += dt;
    applyPose(rig, 'idle', time.current);
    // Turned by hand and let go: they stay that way until you leave the creator.
    if (shot === 'pair') spin.current *= Math.exp(-dt * 6);
    turn.current += (spin.current - turn.current) * (1 - Math.exp(-dt * 14));
    root.rotation.y = (shot === 'pair' ? YOU.turn : -0.14) + turn.current;
    // Mostly looks at you, now and then across at the drummer.
    const g = glance.current;
    if ((g.in -= dt) < 0) Object.assign(g, g.at ? { in: 3 + Math.random() * 4, at: 0 } : { in: 1.6, at: 1 });
    const want = shot === 'pair' && g.at ? -Math.PI / 2 : 0;
    const yaw = turnTo(0, want - root.rotation.y, 1);
    life.current!.step(dt, { look: Math.abs(yaw) > 1.7 ? null : { yaw, pitch: 0 } });
    // New clothes land with a small bounce.
    pop.current = Math.min(1, pop.current + dt / 0.42);
    const k = reducedMotion() ? 0 : Math.sin(pop.current * Math.PI * 3) * (1 - pop.current) ** 2 * 0.07;
    root.scale.set(1 + k * 0.6, 1 - k, 1 + k * 0.6);
  });
  return <primitive object={root} dispose={null} position-x={YOU.x} />;
}

/** The first musician of the game, playing outside the record shop: you hear exactly what he does. */
function Drummer() {
  const { encounters } = usePlay();
  const first = encounters[0]!;
  const { root, rig } = useHero(first.character, 'drum');
  const life = useMemo(() => createLife(rig, first.character.id), [rig]);
  const groove = useMemo(() => streetGroove(first.battle.lessons[0]!), [first]);
  const glance = useRef({ in: 3, at: 0 });
  useEffect(() => audio.setBand(groove, first.character.instrument.kind), [groove]);
  useEffect(() => () => audio.setBand(null), []);
  useFrame((_, dt) => {
    const now = audio.now();
    applyPose(rig, 'drum', 0);
    playSticks(rig, strokeAt(groove, 'L', now), strokeAt(groove, 'R', now));
    addGroove(rig, (now * groove.bpm) / 60, 1);
    const g = glance.current;
    if ((g.in -= dt) < 0) Object.assign(g, g.at ? { in: 3 + Math.random() * 3, at: 0 } : { in: 2, at: 1 });
    life.mood = g.at ? 'happy' : 'groove';
    life.step(dt, { look: g.at ? { yaw: 1, pitch: 0 } : { yaw: 0, pitch: -0.15 }, music: { beats: (now * groove.bpm) / 60, amount: g.at ? 0.6 : 1 } });
  });
  return <primitive object={root} dispose={null} position-x={HIM.x} rotation-y={HIM.turn} />;
}

/** Frames whoever matters inside the uncovered part of the screen, whatever shape that is. */
function FrontCamera({ look, shot, view, stage }: Pick<FrontStageProps, 'look' | 'shot' | 'view'> & { stage: ReturnType<typeof battleStage> }) {
  const toCity = useMemo(() => stageMatrix(stage), [stage]);
  const now = useRef<{ x: number; y: number; far: number; cx: number; cy: number } | null>(null);
  const pose = useRef(cameraPose());
  const time = useRef(0);
  useFrame(({ camera, size, gl }, raw) => {
    const dt = Math.min(raw, 0.05);
    time.current += dt;
    const box = gl.domElement.getBoundingClientRect();
    const free = view.current?.getBoundingClientRect() ?? box;
    const [w, h] = [Math.max(80, free.width), Math.max(80, free.height)];
    const c = shot === 'pair' ? { y: 0.92, height: 2, width: 2.75 } : crop(look, shot);
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    // Far enough that the subject fills the free part, not the whole screen.
    const far = Math.max((c.height * size.height) / h, (c.width * size.height) / w) / 2 / half + 0.45;
    const to = { x: shot === 'pair' ? 0 : YOU.x, y: c.y, far, cx: size.width / 2 - (free.left - box.left + free.width / 2), cy: size.height / 2 - (free.top - box.top + free.height / 2) };
    const k = now.current && !reducedMotion() ? 1 - Math.exp(-dt * 5.5) : 1;
    now.current ??= to;
    const n = now.current;
    for (const key of ['x', 'y', 'far', 'cx', 'cy'] as const) n[key] += (to[key] - n[key]) * k;
    const p = pose.current;
    // A slow drift, so the picture is never quite still (F4).
    const drift = reducedMotion() ? 0 : Math.sin(time.current * 0.35) * 0.012 * n.far;
    p.position.set(n.x + drift, n.y + n.far * 0.07, n.far);
    p.target.set(n.x, n.y, 0);
    p.fov = FOV;
    p.position.applyMatrix4(toCity);
    p.target.applyMatrix4(toCity);
    aimCamera(camera, p);
    (camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, n.cx, n.cy, size.width, size.height);
    cityUniforms.uBBCamera.value.copy(p.position);
  });
  return null;
}

function Place({ stage }: { stage: ReturnType<typeof battleStage> }) {
  const world = usePlay();
  const value = useMemo(() => ({ ...world, layout: stage.layout }), [world, stage]);
  useFrame(({ clock }) => {
    cityUniforms.uBBTime.value = clock.elapsedTime;
    cityUniforms.uBBRadius.value = 0;
  });
  return (
    <PlayProvider value={value}>
      <City tap={false} />
      <Scenery />
    </PlayProvider>
  );
}

/** The home screen and the character creator share one place: the corner where the game begins. */
export function FrontStage(props: FrontStageProps) {
  const world = usePlay();
  const { light, atmosphere } = world.environment;
  const stage = useMemo(() => battleStage(world.layout, world.encounters[0]!), [world]);
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: FOV, near: 0.15, far: 240 }}>
      <PlayProvider value={world}>
        <color attach="background" args={[atmosphere.color]} />
        <fog attach="fog" args={[atmosphere.color, ...FOG]} />
        <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
        <Place stage={stage} />
        <group position={stage.position} rotation-y={stage.yaw} scale={STAGE_SCALE}>
          <StageLights />
          <You {...props} />
          <Drummer />
        </group>
        <FrontCamera {...props} stage={stage} />
        <Drawn onReady={props.onReady} />
        <Stats />
        <ToneMapping />
      </PlayProvider>
    </Canvas>
  );
}

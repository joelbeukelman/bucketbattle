import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { applyPose, buildCharacter, createLife, type Gesture, type Mood } from '@bb/characters';
import type { CharacterDef } from '@bb/schema';
import { aimCamera, cameraPose, reducedMotion } from '../battle/transition';
import { ToneMapping } from '../battle/BattleStage';
import { Drawn } from '../Game';
import { PlayProvider, usePlay } from '../play-world';
import { ownMaterials } from '../scene/city-material';
import { Freeze } from '../scene/Freeze';
import { Stats } from '../scene/Stats';
import type { RoomPlan, View } from './plan';
import type { Ray } from './ShopFrame';

/** Something the shopkeeper answers. A new object every time. */
export interface Remark {
  gesture?: Gesture;
  mood?: Mood;
}
/** When each of their feet last came down, in milliseconds. */
type Feet = Partial<Record<'L' | 'R', number>>;
export type Dancing = MutableRefObject<{ you: Feet; keeper: Feet }>;
export interface RoomStageProps {
  keeper: CharacterDef;
  /** You, with the sticks in your hands. */
  you: CharacterDef;
  /** Which thing on the wall is picked. */
  picked: number | null;
  remark: Remark | null;
  /** The part of the screen no panel covers. */
  view: RefObject<HTMLElement>;
  /** One button per thing on the wall, laid over it every frame. */
  pegs: MutableRefObject<(HTMLElement | null)[]>;
  /** Filled in here: where on the wall a finger is. */
  ray?: Ray;
  /** The room for the free part of the screen, in pixels. */
  planFor: (width: number, height: number) => RoomPlan;
  /** The room itself and what is on the wall. */
  children: (plan: RoomPlan) => ReactNode;
  onReady: () => void;
  /** The colour of the lamps. */
  light?: Light;
  /** Go in close, where the room has something to watch, or to this part of it. */
  near?: boolean | ((plan: RoomPlan) => View);
  /** Somebody is tap dancing. */
  dance?: Dancing;
}
/** `key` is the lamp that throws the shadows; `from` is where it hangs. */
const LAMPS = {
  warm: { back: '#3a2418', sky: '#fff2dc', ground: '#8a5a3c', key: '#ffe6c2', fill: '#fff1e0', from: [1.6, 6, 8], power: 2.3, sun: 1.5, dust: '#fff3cf' },
  /** Strip lights on wet tiles. */
  bright: { back: '#7fb9b6', sky: '#f2fffb', ground: '#7fb0a8', key: '#fffbe8', fill: '#e2fbff', from: [-1.5, 7, 7], power: 2.2, sun: 1.75, dust: null },
  /** Bulbs round mirrors. */
  rosy: { back: '#3a1a1c', sky: '#fff0dc', ground: '#a0584c', key: '#ffe9c4', fill: '#ffdcd0', from: [0.4, 4.5, 9], power: 2.3, sun: 1.5, dust: null },
  /** One lamp in a dark den. */
  amber: { back: '#160e0a', sky: '#ffeed6', ground: '#6a4a3a', key: '#ffe3b8', fill: '#e8c0a0', from: [-2.2, 4.5, 8], power: 2.7, sun: 1.25, dust: '#ffd98a' },
  /** Fire below, lanterns above. */
  ember: { back: '#0f2224', sky: '#fff0dc', ground: '#8a5a48', key: '#ffe9cc', fill: '#ffc9a0', from: [2.8, 5, 8], power: 2.4, sun: 1.4, dust: null },
  /** Screens in the dark. */
  arcade: { back: '#120c26', sky: '#cfc4ff', ground: '#5a3f8a', key: '#ffe0f0', fill: '#8fe6ff', from: [2.4, 5, 8], power: 2.1, sun: 1.25, dust: null },
  /** A skylight, and washed cotton. */
  noon: { back: '#f0dcb8', sky: '#fffaf0', ground: '#c9a07a', key: '#fff6e0', fill: '#ffeedd', from: [-0.8, 9, 6], power: 2.1, sun: 1.75, dust: '#fff6dc' },
  /** Clear light over white paper. */
  paper: { back: '#cfc4ac', sky: '#fffdf6', ground: '#9a948c', key: '#fff8ea', fill: '#e6f0ff', from: [3, 6, 7], power: 2.4, sun: 1.45, dust: null },
  /** Gas in glass. */
  night: { back: '#0d0916', sky: '#d9c0ff', ground: '#7a3f7a', key: '#ffe2d0', fill: '#ff9ad8', from: [-2, 4, 9], power: 1.9, sun: 1.15, dust: null },
  /** One lamp on a stage. */
  stage: { back: '#0c0709', sky: '#ffe6d0', ground: '#7a3a34', key: '#fff0cc', fill: '#ffc0a0', from: [0.2, 9, 9], power: 2.9, sun: 1.05, dust: '#ffeeb8' },
  /** After the last bell, sun through tall windows. */
  school: { back: '#8a7a5a', sky: '#fff6e0', ground: '#a07a54', key: '#ffdf9a', fill: '#e4f0ff', from: [-5, 5, 6], power: 2.7, sun: 1.45, dust: '#fff0b8' },
  /** Under glass. */
  leafy: { back: '#bfe0e8', sky: '#f4fff0', ground: '#8aa860', key: '#fff8d8', fill: '#dcffe8', from: [2.6, 8, 5], power: 2.5, sun: 1.6, dust: '#ffffe0' },
  cool: { back: '#c9d6df', sky: '#f2f7ff', ground: '#a9b7c4', key: '#eaf3ff', fill: '#eef5ff', from: [1.6, 6, 8], power: 2.1, sun: 1.6, dust: null },
} satisfies Record<string, { back: string; sky: string; ground: string; key: string; fill: string; from: [number, number, number]; power: number; sun: number; dust: string | null }>;
export type Light = keyof typeof LAMPS;

/** The free part of the screen, in the canvas's own pixels. */
interface Free {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FOV = 28;
function useHero(def: CharacterDef) {
  const made = useMemo(() => {
    const built = buildCharacter(def, 'hero', 'idle');
    return { ...built, release: ownMaterials(built.root, () => {}) };
  }, [def]);
  useEffect(() => () => {
    made.release();
    made.dispose();
  }, [made]);
  return made;
}

/** Somebody standing in the shop, looking at the other one, at what you picked, or at you behind the glass. */
function Standing({ def, seed, at, turn, looks, remark, feet }: { def: CharacterDef; seed: string; at: [number, number]; turn: number; /** Where to look, off straight ahead. */ looks: { yaw: number; pitch: number }; remark?: Remark | null; feet?: () => Feet }) {
  const { root, rig } = useHero(def);
  const life = useRef<ReturnType<typeof createLife>>();
  life.current ??= createLife(rig, seed);
  life.current.wear(rig);
  life.current.mood = 'happy';
  useEffect(() => {
    if (remark?.gesture) life.current!.play(remark.gesture);
    if (remark?.mood) life.current!.flash(remark.mood, 1.4);
  }, [remark]);
  useFrame(({ clock }, dt) => {
    applyPose(rig, 'idle', clock.elapsedTime);
    life.current!.step(Math.min(dt, 0.05), { look: looks });
    if (!feet) return;
    // A tap: that knee comes up and the foot snaps down, and the rest of them goes with it.
    let [lift, lean] = [0, 0];
    for (const [side, foot, s] of [['Left', 'L', 1], ['Right', 'R', -1]] as const) {
      const k = Math.exp(-(performance.now() - (feet()[foot] ?? -1e6)) / 110);
      rig[`${side}UpLeg`].rotation.x -= 0.55 * k;
      rig[`${side}Leg`].rotation.x += 0.85 * k;
      rig[`${side}Foot`].rotation.x -= 0.45 * k;
      lift = Math.max(lift, k);
      lean += s * k;
    }
    const still = reducedMotion() ? 0 : 1;
    root.position.y = still * lift * 0.035;
    root.rotation.z = still * lean * 0.05;
  });
  return <primitive object={root} dispose={null} position={[at[0], 0, at[1]]} rotation-y={turn} />;
}

/** Keeps the room inside the free part of the screen and the buttons on what is for sale. */
function ShopCamera({ plan, pegs, ray, free, near }: Pick<RoomStageProps, 'pegs' | 'ray' | 'near'> & { plan: RoomPlan; free: Free }) {
  const seen = useRef<{ plan: RoomPlan; view: View }>();
  const pose = useRef(cameraPose());
  const p3 = useMemo(() => new THREE.Vector3(), []);
  const { camera: eye, gl } = useThree();
  useEffect(() => {
    if (!ray) return;
    ray.current = (px, py) => {
      const box = gl.domElement.getBoundingClientRect();
      p3.set(((px - box.left) / box.width) * 2 - 1, 1 - ((py - box.top) / box.height) * 2, 0.5).unproject(eye).sub(eye.position);
      const t = ((plan.out ?? 0) + 0.12 - eye.position.z) / p3.z;
      return [eye.position.x + p3.x * t, eye.position.y + p3.y * t];
    };
    return () => void (ray.current = null);
  }, [plan, eye, gl, ray]);
  useFrame(({ camera, size }, dt) => {
    const want = typeof near === 'function' ? near(plan) : (near && plan.close) || plan.view;
    // There at once when the room is new, or for anybody who would rather not be moved about.
    if (seen.current?.plan !== plan || reducedMotion()) seen.current = { plan, view: { ...want } };
    const view = seen.current!.view;
    const ease = 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    for (const k of ['x', 'y', 'width', 'height'] as const) view[k] += (want[k] - view[k]) * (Math.abs(want[k] - view[k]) < 0.001 ? 1 : ease);
    const { x, y, width, height } = view;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const far = Math.max((height * size.height) / free.h, (width * size.height) / free.w) / 2 / half;
    const [right, up] = plan.eye ?? [0, 0.03];
    pose.current.position.set(x + far * right, y + far * up, far);
    pose.current.target.set(x, y, 0);
    pose.current.fov = FOV;
    aimCamera(camera, pose.current);
    (camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, size.width / 2 - (free.x + free.w / 2), size.height / 2 - (free.y + free.h / 2), size.width, size.height);
    camera.updateMatrixWorld();
    plan.pegs.forEach(([px, py], i) => {
      const el = pegs.current[i];
      if (!el) return;
      const corner = (sx: number, sy: number) => {
        p3.set(px + (sx * plan.cell[0]) / 2, py + (sy * plan.cell[1]) / 2, plan.out ?? 0).project(camera);
        return [((p3.x + 1) / 2) * size.width, ((1 - p3.y) / 2) * size.height] as const;
      };
      const [[l, t], [r, b]] = [corner(-1, 1), corner(1, -1)];
      const box = [l, t, r - l, b - t].map((n) => n.toFixed(1)).join();
      if (el.dataset.box === box) return;
      el.dataset.box = box;
      Object.assign(el.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
    });
  });
  return null;
}

function People({ keeper, you, picked, remark, dance, plan }: Pick<RoomStageProps, 'keeper' | 'you' | 'picked' | 'remark' | 'dance'> & { plan: RoomPlan }) {
  const left = plan.you[0] < plan.keeper[0];
  const [turn, back] = left ? [-0.35, 0.95] : [0.35, -0.95];
  /** From somebody to the thing you picked, as they would turn their head. */
  const towards = ([x]: readonly [number, number], turned: number) => {
    if (picked === null) return { yaw: turned * -0.4 + (turned > 0 ? 0.3 : -0.3) * (Math.abs(turned) > 0.5 ? -1 : 1), pitch: 0 };
    const [px, py] = plan.pegs[picked]!;
    return { yaw: Math.sign(px - x) * 0.45, pitch: Math.min(0.35, (py - 1.4) * 0.2) };
  };
  return (
    <>
      <Standing def={keeper} seed={keeper.id} at={plan.keeper} turn={turn} looks={towards(plan.keeper, turn)} remark={remark} feet={dance && (() => dance.current.keeper)} />
      <Standing def={you} seed="player" at={plan.you} turn={back} looks={towards(plan.you, back)} feet={dance && (() => dance.current.you)} />
    </>
  );
}

/** Dust in the lamplight. */
function Motes({ plan: { walls, view }, color }: { plan: RoomPlan; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < 30; i++) {
      const at = (n: number) => (i * n) % 1;
      const s = 0.006 + at(0.37) * 0.007;
      m4.makeScale(s, s, s).setPosition(walls[0] + 0.3 + at(0.618) * (walls[1] - walls[0] - 0.6) + Math.sin(t * 0.21 + i) * 0.2, view.y + ((at(0.443) + 1 - ((t * (0.004 + at(0.71) * 0.006)) % 1)) % 1 - 0.5) * view.height, 0.5 + at(0.29) * 2);
      ref.current.setMatrixAt(i, m4);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 30]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={color} transparent opacity={0.6} />
    </instancedMesh>
  );
}

/** Whatever a room is furnished with. Only `lit` throws shadows: nothing may darken what is for sale. */
export function Furniture({ plan, furnish }: { plan: RoomPlan; furnish: (plan: RoomPlan) => Record<'lit' | 'around' | 'glow', THREE.BufferGeometry> }) {
  const { lit, around, glow } = useMemo(() => furnish(plan), [plan, furnish]);
  useEffect(() => () => [lit, around, glow].forEach((g) => g.dispose()), [lit, around, glow]);
  return (
    <>
      <mesh geometry={lit} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.82} />
      </mesh>
      <mesh geometry={around} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.82} />
      </mesh>
      <mesh geometry={glow}>
        <meshBasicMaterial vertexColors />
      </mesh>
    </>
  );
}

/** A room from inside: its own small scene, so the street's budget (ADR-0008) is not touched. */
export function RoomStage({ view, pegs, ray, onReady, planFor, light = 'warm', near, children, ...people }: RoomStageProps) {
  const world = usePlay();
  const [free, setFree] = useState<Free | null>(null);
  useEffect(() => {
    const el = view.current!;
    const measure = () => {
      const [r, box] = [el.getBoundingClientRect(), el.closest('.shop')!.getBoundingClientRect()];
      setFree({ x: r.left - box.left, y: r.top - box.top, w: Math.max(80, r.width), h: Math.max(80, r.height) });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(el.closest('.shop')!);
    return () => ro.disconnect();
  }, []);
  const plan = useMemo(() => free && planFor(free.w, free.h), [free, planFor]);
  if (!plan) return null;
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: FOV, near: 1, far: 80 }}>
      <PlayProvider value={world}>
        <color attach="background" args={[LAMPS[light].back]} />
        <hemisphereLight args={[LAMPS[light].sky, LAMPS[light].ground, LAMPS[light].sun]} />
        <directionalLight position={LAMPS[light].from} color={LAMPS[light].key} intensity={LAMPS[light].power} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={7} shadow-camera-bottom={-6} shadow-camera-far={24} shadow-bias={-0.0005} shadow-normalBias={0.02} />
        <directionalLight position={[-3, 2.5, 9]} color={LAMPS[light].fill} intensity={0.8} />
        {children(plan)}
        {LAMPS[light].dust && <Motes plan={plan} color={LAMPS[light].dust!} />}
        <People {...people} plan={plan} />
        <ShopCamera plan={plan} pegs={pegs} ray={ray} free={free!} near={near} />
        <Drawn onReady={onReady} />
        <Freeze />
        <Stats />
        <ToneMapping />
      </PlayProvider>
    </Canvas>
  );
}

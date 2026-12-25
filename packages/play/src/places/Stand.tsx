import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { soundsOf, stepAt, type Loop } from '@bb/audio';
import type { StopDef } from '@bb/schema';
import { reducedMotion } from '../battle/transition';
import { carrying, sticksOf } from '../career';
import { usePlay } from '../play-world';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { planShelves, type RoomPlan, type View } from './plan';
import { Furniture, RoomStage, type Dancing, type Remark } from './RoomStage';
import type { Model, Show, StopSet } from './sets/kit';
import { model } from './sets/kit';
import { SETS } from './sets';
import { Shop, type ShopProps } from './ShopFrame';
import { leaveBeat, leftAt, stepOf, type Bar } from './stop';
import type { RoomProps } from './Visit';

/** When each thing last sounded, in milliseconds. */
type Hits = MutableRefObject<Record<string, number>>;

/** Things under a finger: where they are carried, and how far the moving part is pulled, from 0 to 1. */
export type Held = MutableRefObject<{ carry?: Record<string, readonly [number, number] | undefined>; pull?: Record<string, number> }>;

/** One thing on its shelf. It jumps each time it sounds, in the loop or under your finger. */
function Thing({ id, def, hand, at, out = 0, size = 1, hits, off, held }: { held?: Held; id: string; def: Model; hand: StopSet['hand']; at: [number, number]; out?: number; size?: number; hits: Hits; off?: boolean }) {
  const { body, moving, part } = useMemo(() => ({ body: model(def.body, hand), moving: def.part && model(def.part.draw, hand), part: def.part }), [def, hand]);
  useEffect(() => () => [body, moving].forEach((g) => (g?.lit.dispose(), g?.glow?.dispose())), [body, moving]);
  const all = useRef<THREE.Group>(null!);
  const bit = useRef<THREE.Group>(null);
  const spot = useRef<THREE.Group>(null!);
  const placed = useRef(false);
  useFrame((_, dt) => {
    const to = held?.current.carry?.[id];
    if (held?.current.carry) {
      const ease = reducedMotion() || to || !placed.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 14);
      const { position: p } = spot.current;
      p.set(p.x + ((to ?? at)[0] - p.x) * ease, p.y + ((to ?? at)[1] - 0.27 * size - p.y) * ease, 0.11 + out + (to ? 0.12 : 0));
      placed.current = true;
    }
    const age = (performance.now() - (hits.current[id] ?? -1e6)) / 1000;
    const k = age > 0.6 ? 0 : Math.exp(-age * 7);
    const pull = held?.current.pull?.[id] ?? k;
    const still = reducedMotion();
    all.current.scale.set(1 + k * (still ? 0.03 : 0.07), 1 + k * (still ? 0.03 : 0.12) * Math.cos(age * 26), 1);
    all.current.rotation.z = still ? 0 : k * 0.09 * Math.sin(age * 30);
    if (!bit.current || !part) return;
    const [x, y, z] = part.at;
    const [sx, sy, sz] = part.swing ?? [0, 0, 0];
    bit.current.position.set(x + sx * pull, y + sy * pull, z + sz * pull);
    const [rx, ry, rz] = part.turn ?? [0, 0, 0];
    bit.current.rotation.set(rx * pull, ry * pull, rz * pull);
  });
  const paint = (g: NonNullable<ReturnType<typeof model>>) => (
    <>
      {g.lit.attributes.position && (
        <mesh geometry={g.lit} castShadow>
          <meshStandardMaterial key={String(off)} vertexColors flatShading roughness={0.65} color={off ? '#8d949c' : '#ffffff'} />
        </mesh>
      )}
      {g.glow && (
        <mesh geometry={g.glow}>
          <meshBasicMaterial key={String(off)} vertexColors color={off ? '#59616a' : '#ffffff'} />
        </mesh>
      )}
    </>
  );
  return (
    <group ref={spot} position={held?.current.carry ? undefined : [at[0], at[1] - 0.27 * size, 0.11 + out]} scale={size}>
      <group ref={all}>
        {paint(body)}
        {moving && (
          <group ref={bit} position={part!.at}>
            {paint(moving)}
          </group>
        )}
      </group>
    </group>
  );
}

function Set({ plan, set, stop, loop, done, hits, off, show, order, held }: { order?: readonly string[]; held?: Held; plan: RoomPlan; set: StopSet; stop: StopDef; loop: Loop | null; done: boolean; hits: Hits; off?: ReadonlySet<string>; show?: Show }) {
  const last = useRef(-1);
  useFrame(() => {
    if (!loop) return;
    const now = stepAt(loop, audio.now());
    if (now === last.current) return;
    last.current = now;
    const sounds = soundsOf(loop.sounds[now % loop.sounds.length]);
    for (const t of stop.things) if (sounds.includes(t.sound)) hits.current[t.id] = performance.now();
  });
  const Extra = set.Extra;
  return (
    <>
      <Furniture plan={plan} furnish={set.furnish} />
      {stop.things.map(({ id }, i) => (
        <Thing key={id} id={id} def={set.things[id]!} hand={set.hand} at={plan.pegs[order ? order.indexOf(id) : i]!} held={held} out={plan.out} size={plan.size} hits={hits} off={off?.has(id)} />
      ))}
      {Extra && <Extra plan={plan} step={stepOf(stop)} done={done} show={show} />}
    </>
  );
}

export type PlayProps<S extends StopDef = StopDef> = RoomProps & { stop: S };
/** `Drag`, and where everything is. */
export interface OnWall {
  start: (p: [number, number], at: number, i: number | null, plan: RoomPlan) => void;
  move: (p: [number, number], at: number, plan: RoomPlan) => void;
  end?: (at: number, plan: RoomPlan) => void;
}
export interface StandProps extends Pick<ShopProps, 'picked' | 'onPick' | 'line' | 'action' | 'children' | 'drums' | 'only'> {
  props: PlayProps;
  /** Named on the wall as part of the beat. */
  used: (id: string) => boolean;
  loop: Loop | null;
  hits: Hits;
  remark: Remark | null;
  /** You have been here and left something playing. */
  done: boolean;
  off?: ReadonlySet<string>;
  /** What the game in it puts in the room. */
  show?: Show;
  near?: boolean | ((plan: RoomPlan) => View);
  /** Which thing is in each place, if they can be moved. */
  order?: readonly string[];
  held?: Held;
  /** A finger goes across the room. */
  drag?: OnWall;
  dance?: Dancing;
}
/** The room, whoever runs it, and whatever goes round in it. */
export function Stand({ props: { place, stop, onLeave, onReady }, used, loop, hits, remark, done, off, show, near, dance, order, held, drag, ...shop }: StandProps) {
  const { player } = usePlay();
  const { gear, purse } = useGame(useShallow((s) => ({ gear: s.gear, purse: s.purse })));
  const you = useMemo(() => carrying(player, sticksOf(gear, purse)), [player, gear, purse.sticks]);
  const set = SETS[place.kind]!;
  const planFor = useMemo(() => set.plan ?? ((w: number, h: number) => planShelves(stop.things.length, w, h)), [set, stop]);
  const where = useRef<RoomPlan | null>(null);
  // No radio in here: that is the point.
  useEffect(() => {
    audio.holdRadio(true);
    return () => {
      audio.setLoopLevel(0);
      audio.holdRadio(false);
    };
  }, []);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      audio.setLoop(loop);
      audio.setLoopLevel(loop ? 1 : 0);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [loop]);
  return (
    <Shop
      label={place.label}
      title={place.label}
      wares={(order?.map((id) => stop.things.find((t) => t.id === id)!) ?? stop.things).map(({ id, name, word }) => ({ id, name, yours: used(id), tag: word }))}
      room={(refs) => (
        <RoomStage {...refs} keeper={place.keeper} you={you} picked={shop.picked} remark={remark} planFor={planFor} light={set.light} near={near} dance={dance} onReady={onReady}>
          {(plan) => ((where.current = plan), <Set plan={plan} set={set} stop={stop} loop={loop} done={done} hits={hits} off={off} show={show} order={order} held={held} />)}
        </RoomStage>
      )}
      onLeave={onLeave}
      drag={drag && { start: (p, at, i) => drag.start(p, at, i, where.current!), move: (p, at) => drag.move(p, at, where.current!), end: (at) => drag.end?.(at, where.current!) }}
      {...shop}
    />
  );
}

/** Lights the pip the loop is on. */
export function useNow(loop: Loop | null) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!loop) return;
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = stepAt(loop, audio.now()) % loop.sounds.length;
      [...(row.current?.children ?? [])].forEach((el, i) => el.classList.toggle('now', i === now));
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      [...(row.current?.children ?? [])].forEach((el) => el.classList.remove('now'));
    };
  }, [loop]);
  return row;
}
const HELLO: Remark = { gesture: 'wave', mood: 'happy' };
export const THRILLED: Remark = { gesture: 'nod', mood: 'thrilled' };

/** What every way to play shares: the last thing you tapped, what they make of it, and leaving your beat behind. */
export function useStand({ stop, onPurse }: PlayProps) {
  const left = leftAt(stop, useGame((s) => s.purse));
  const hits: Hits = useRef({});
  const [picked, setPicked] = useState<number | null>(null);
  const [remark, setRemark] = useState<Remark | null>(HELLO);
  /** `drumming`: in time with something. Wireless headphones would answer late, so it is seen and not heard. Choosing a thing always sounds. */
  const strike = (i: number, pitch = 0, drumming = false) => {
    const thing = stop.things[i]!;
    if (!drumming || audio.wireless === null) audio.thing(thing.sound, 0, pitch);
    hits.current[thing.id] = performance.now();
    setPicked(i);
    return thing.id;
  };
  const leave = (bar: Bar) => {
    onPurse((p) => leaveBeat(p, stop, bar));
    play(left ? 'pick' : 'prize');
    setRemark({ ...THRILLED });
  };
  return { left, hits, picked, setPicked, remark, setRemark, strike, leave };
}

/** Seconds since a finger landed, by the stamp on its event: a busy frame may tell us late. */
export const since = (at: number) => performance.now() / 1000 - at;

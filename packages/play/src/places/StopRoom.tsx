import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { soundsOf, stepAt, type Loop } from '@bb/audio';
import type { StopDef, StopOf } from '@bb/schema';
import { reducedMotion } from '../battle/transition';
import { carrying, sticksOf } from '../career';
import { usePlay } from '../play-world';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { planShelves, type RoomPlan } from './plan';
import { Furniture, RoomStage, type Remark } from './RoomStage';
import type { Model, StopSet } from './sets/kit';
import { model } from './sets/kit';
import { SETS } from './sets';
import { Shop, type ShopProps } from './ShopFrame';
import { DONE, echo, leaveBeat, leftAt, loopOf, soundOf, steady, stepOf, stopOf, type Bar, type Tap } from './stop';
import type { RoomProps } from './Visit';

/** When each thing last sounded, in milliseconds. */
type Hits = MutableRefObject<Record<string, number>>;

/** One thing on its shelf. It jumps each time it sounds, in the loop or under your finger. */
function Thing({ id, def, hand, at, out = 0, size = 1, hits, off }: { id: string; def: Model; hand: StopSet['hand']; at: [number, number]; out?: number; size?: number; hits: Hits; off?: boolean }) {
  const { body, moving, part } = useMemo(() => ({ body: model(def.body, hand), moving: def.part && model(def.part.draw, hand), part: def.part }), [def, hand]);
  useEffect(() => () => [body, moving].forEach((g) => (g?.lit.dispose(), g?.glow?.dispose())), [body, moving]);
  const all = useRef<THREE.Group>(null!);
  const bit = useRef<THREE.Group>(null);
  useFrame(() => {
    const age = (performance.now() - (hits.current[id] ?? -1e6)) / 1000;
    const k = age > 0.6 ? 0 : Math.exp(-age * 7);
    const still = reducedMotion();
    all.current.scale.set(1 + k * (still ? 0.03 : 0.07), 1 + k * (still ? 0.03 : 0.12) * Math.cos(age * 26), 1);
    all.current.rotation.z = still ? 0 : k * 0.09 * Math.sin(age * 30);
    if (!bit.current || !part) return;
    const [x, y, z] = part.at;
    const [sx, sy, sz] = part.swing ?? [0, 0, 0];
    bit.current.position.set(x + sx * k, y + sy * k, z + sz * k);
    const [rx, ry, rz] = part.turn ?? [0, 0, 0];
    bit.current.rotation.set(rx * k, ry * k, rz * k);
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
    <group position={[at[0], at[1] - 0.27 * size, 0.11 + out]} scale={size}>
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

function Set({ plan, set, stop, loop, done, hits, off }: { plan: RoomPlan; set: StopSet; stop: StopDef; loop: Loop | null; done: boolean; hits: Hits; off?: ReadonlySet<string> }) {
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
        <Thing key={id} id={id} def={set.things[id]!} hand={set.hand} at={plan.pegs[i]!} out={plan.out} size={plan.size} hits={hits} off={off?.has(id)} />
      ))}
      {Extra && <Extra plan={plan} step={stepOf(stop)} done={done} />}
    </>
  );
}

type PlayProps<S extends StopDef = StopDef> = RoomProps & { stop: S };
interface StandProps extends Pick<ShopProps, 'picked' | 'onPick' | 'line' | 'action' | 'children' | 'drums'> {
  props: PlayProps;
  /** Named on the wall as part of the beat. */
  used: (id: string) => boolean;
  loop: Loop | null;
  hits: Hits;
  remark: Remark | null;
  /** You have been here and left something playing. */
  done: boolean;
  off?: ReadonlySet<string>;
}
/** The room, whoever runs it, and whatever goes round in it. */
function Stand({ props: { place, stop, onLeave, onReady }, used, loop, hits, remark, done, off, ...shop }: StandProps) {
  const { player } = usePlay();
  const { gear, purse } = useGame(useShallow((s) => ({ gear: s.gear, purse: s.purse })));
  const you = useMemo(() => carrying(player, sticksOf(gear, purse)), [player, gear, purse.sticks]);
  const set = SETS[place.kind]!;
  const planFor = useMemo(() => set.plan ?? ((w: number, h: number) => planShelves(stop.things.length, w, h)), [set, stop]);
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
      wares={stop.things.map(({ id, name, word }) => ({ id, name, yours: used(id), tag: word }))}
      room={(refs) => (
        <RoomStage {...refs} keeper={place.keeper} you={you} picked={shop.picked} remark={remark} planFor={planFor} light={set.light} onReady={onReady}>
          {(plan) => <Set plan={plan} set={set} stop={stop} loop={loop} done={done} hits={hits} off={off} />}
        </RoomStage>
      )}
      onLeave={onLeave}
      {...shop}
    />
  );
}

/** Lights the pip the loop is on. */
function useNow(loop: Loop | null) {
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
const THRILLED: Remark = { gesture: 'nod', mood: 'thrilled' };

/** What every way to play shares: the last thing you tapped, what they make of it, and leaving your beat behind. */
function useStand({ stop, onPurse }: PlayProps) {
  const left = leftAt(stop, useGame((s) => s.purse));
  const hits: Hits = useRef({});
  const [picked, setPicked] = useState<number | null>(null);
  const [remark, setRemark] = useState<Remark | null>(HELLO);
  const strike = (i: number) => {
    const thing = stop.things[i]!;
    audio.thing(thing.sound);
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

/** Fill the gaps between somebody's knocks. */
function Build({ stop, ...rest }: PlayProps<StopOf<'build'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [bar, setBar] = useState<Bar>(() => left ?? stop.gaps.map(() => null));
  /** The gap the next thing goes in. */
  const [gap, setGap] = useState(0);
  const loop = useMemo(() => loopOf(stop, bar), [bar]);
  const row = useNow(loop);
  const full = !bar.includes(null);
  const playing = left?.join() === bar.join();
  const put = (i: number) => {
    const id = strike(i);
    const next = bar.map((was, g) => (g === gap ? id : was));
    setBar(next);
    // On to the next empty gap; once they are full, round and round.
    const empty = [1, 2, 3, 4].map((n) => (gap + n) % next.length).find((g) => next[g] === null);
    setGap(empty ?? (gap + 1) % next.length);
    setRemark(!next.includes(null) && !full ? { ...THRILLED } : { mood: 'happy' });
  };
  return (
    <Stand
      {...stand}
      props={props}
      used={(id) => bar.includes(id)}
      loop={loop}
      done={!!left}
      onPick={put}
      line={playing ? stop.says.after : full ? stop.says.full : bar.some(Boolean) ? stop.says.going : stop.says.hello}
      action={playing ? { label: 'Playing' } : !full ? undefined : { label: left ? 'Leave this one on' : 'Leave it on', onClick: () => leave(bar) }}
    >
      <div className="stop-bar" role="group" aria-label="The beat" ref={row}>
        {loop.sounds.map((_, step) => {
          const g = stop.gaps.indexOf(step);
          if (g < 0) return <i key={step} className={stop.knock.includes(step) ? 'knock' : ''} />;
          const thing = stop.things.find((t) => t.id === bar[g]);
          return (
            <button key={step} className={thing ? 'full' : ''} aria-pressed={g === gap} aria-label={`Gap ${g + 1}, ${thing ? thing.name : 'empty'}`} onClick={() => setGap(g)}>
              {thing?.word}
            </button>
          );
        })}
      </div>
    </Stand>
  );
}

/** Everything is on. Take things out until there is room for somebody. */
function Quiet({ stop, ...rest }: PlayProps<StopOf<'quiet'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [on, setOn] = useState<readonly string[]>(() => left ?? stop.things.map((t) => t.id));
  const loop = useMemo(() => loopOf(stop, on), [on]);
  const row = useNow(loop);
  const off = useMemo(() => new globalThis.Set(stop.things.map((t) => t.id).filter((id) => !on.includes(id))), [on]);
  const enough = on.length > 0 && on.length <= stop.leave;
  const playing = left?.join() === on.join();
  const flip = (i: number) => {
    const id = strike(i);
    const next = stop.things.map((t) => t.id).filter((t) => (t === id ? !on.includes(t) : on.includes(t)));
    setOn(next);
    setRemark(next.length === stop.leave && next.length < on.length ? { ...THRILLED } : { mood: 'happy' });
  };
  return (
    <Stand
      {...stand}
      props={props}
      used={(id) => on.includes(id)}
      loop={loop}
      off={off}
      done={!!left}
      onPick={flip}
      line={playing ? stop.says.after : enough ? stop.says.full : on.length < stop.things.length ? stop.says.going : stop.says.hello}
      action={playing ? { label: 'Playing' } : !enough ? undefined : { label: left ? 'Leave this one on' : 'Leave it on', onClick: () => leave(on) }}
    >
      <div className="stop-bar pips" aria-hidden ref={row}>
        {loop.sounds.map((s, step) => (
          <i key={step} style={{ height: 8 + soundsOf(s).length * 9 }} className={soundsOf(s).length ? 'knock' : ''} />
        ))}
      </div>
    </Stand>
  );
}

/** Keep one thing going at a time, until it carries on by itself under the next. */
function Hold({ stop, ...rest }: PlayProps<StopOf<'hold'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [round, setRound] = useState(left ? stop.rounds.length : 0);
  const [good, setGood] = useState(0);
  const last = useRef(0);
  const now = stop.rounds[round];
  const loop = useMemo(() => loopOf({ ...stop, rounds: stop.rounds.slice(0, round + 1) }, DONE), [round]);
  // What to keep going is marked on the wall from the start.
  useEffect(() => {
    if (now) stand.setPicked(stop.things.findIndex((t) => t.id === now.thing));
  }, [round]);
  const tap = (i: number, at: number) => {
    const id = strike(i);
    if (id !== now?.thing) return;
    const between = at - last.current;
    last.current = at;
    const next = steady(between, now.every * stepOf(stop)) ? good + 1 : Math.max(1, good - 1);
    if (next < now.taps) return setGood(next);
    setGood(0);
    last.current = 0;
    setRound(round + 1);
    if (round + 1 === stop.rounds.length) leave(DONE);
    else {
      play('pick');
      setRemark({ ...THRILLED });
    }
  };
  return (
    <Stand
      {...stand}
      props={props}
      drums
      used={(id) => stop.rounds.slice(0, round).some((r) => r.thing === id)}
      loop={loop}
      done={!!left}
      onPick={tap}
      line={!now ? stop.says.after : [stop.says.hello, stop.says.going, stop.says.full][Math.min(round, 2)]!}
      action={now ? undefined : { label: 'Once more', onClick: () => (setRound(0), setGood(0)) }}
    >
      {now && (
        <div className="stop-bar pips" role="progressbar" aria-label="In step" aria-valuemax={now.taps} aria-valuenow={good}>
          {Array.from({ length: now.taps }, (_, i) => <i key={i} className={i < good ? 'knock got' : 'knock'} />)}
          <span>{round + 1} of {stop.rounds.length}</span>
        </div>
      )}
    </Stand>
  );
}

/** Hear it, then tap it back. */
function Answer({ stop, ...rest }: PlayProps<StopOf<'answer'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const paused = useGame((s) => s.paused);
  const [round, setRound] = useState(left ? stop.calls.length : 0);
  /** `call`: they are playing. `yours`: your turn. */
  const [turn, setTurn] = useState<'idle' | 'call' | 'yours'>('idle');
  const [slip, setSlip] = useState(false);
  /** How many of the call have sounded, or been tapped back. */
  const [at, setAt] = useState(0);
  const taps = useRef<Tap[]>([]);
  const call = stop.calls[round];
  const loop = useMemo(() => (call ? null : loopOf(stop, DONE)), [!call]);
  useEffect(() => {
    if (turn !== 'call' || paused || !call) return;
    taps.current = [];
    setAt(0);
    const timers = call.map(([step, id], n) => {
      const wait = 0.7 + (step - call[0]![0]) * stepOf(stop);
      return setTimeout(() => {
        audio.thing(soundOf(stop, id)!);
        stand.hits.current[id] = performance.now();
        stand.setPicked(stop.things.findIndex((t) => t.id === id));
        setAt(n + 1);
      }, wait * 1000);
    });
    const over = 0.7 + (call.at(-1)![0] - call[0]![0] + 1.5) * stepOf(stop);
    timers.push(setTimeout(() => (setTurn('yours'), setAt(0), stand.setPicked(null)), over * 1000));
    return () => timers.forEach(clearTimeout);
  }, [turn, round, paused]);
  const again = (slipped: boolean) => {
    setSlip(slipped);
    setTurn('idle');
    setTimeout(() => setTurn('call'), 60);
  };
  const tap = (i: number, when: number) => {
    // Let them finish.
    if (turn === 'call') return;
    const id = strike(i);
    if (turn !== 'yours' || !call) return;
    taps.current.push({ id, at: when });
    const said = echo(call, stepOf(stop), taps.current);
    setAt(taps.current.length);
    if (said === 'more') return;
    if (said === 'no') {
      setRemark({ mood: 'happy' });
      return again(true);
    }
    setSlip(false);
    setAt(0);
    setRound(round + 1);
    if (round + 1 === stop.calls.length) {
      setTurn('idle');
      leave(DONE);
    } else {
      play('pick');
      setRemark({ ...THRILLED });
      again(false);
    }
  };
  const begun = turn !== 'idle' || round > 0;
  return (
    <Stand
      {...stand}
      props={props}
      drums
      used={(id) => !!call?.some(([, t], n) => t === id && turn === 'yours' && n < at)}
      loop={loop}
      done={!!left}
      onPick={tap}
      line={!call ? stop.says.after : slip ? stop.says.oops! : !begun ? stop.says.hello : round + 1 === stop.calls.length ? stop.says.full : stop.says.going}
      action={!call ? { label: 'Once more', onClick: () => (setRound(0), setTurn('call')) } : { label: turn === 'call' ? 'Listen…' : !begun ? 'Play one' : 'Hear it again', onClick: turn === 'call' ? undefined : () => again(false) }}
    >
      {call && (
        <div className={`stop-bar pips ${turn}`} aria-hidden>
          {Array.from({ length: stop.steps }, (_, step) => {
            const n = call.findIndex(([s]) => s === step);
            return <i key={step} className={n < 0 ? '' : n < at ? 'knock got' : 'knock'} />;
          })}
          <span>{turn === 'yours' ? 'Your turn' : `${round + 1} of ${stop.calls.length}`}</span>
        </div>
      )}
    </Stand>
  );
}

/** A place where you do something small with a beat (ADR-0015). What, is in stops.json; how it looks, in `sets/`. */
export function StopRoom(props: RoomProps) {
  const stop = stopOf(props.place.kind)!;
  switch (stop.play) {
    case 'build':
      return <Build {...props} stop={stop} />;
    case 'hold':
      return <Hold {...props} stop={stop} />;
    case 'answer':
      return <Answer {...props} stop={stop} />;
    case 'quiet':
      return <Quiet {...props} stop={stop} />;
  }
}

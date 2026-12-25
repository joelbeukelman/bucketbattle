import { useEffect, useMemo, useRef, useState } from 'react';
import { soundsOf } from '@bb/audio';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { ArcadeGame } from './ArcadeGame';
import { ConductGame } from './ConductGame';
import { DanceGame } from './DanceGame';
import { DripGame } from './DripGame';
import { PrintGame } from './PrintGame';
import { ScratchGame } from './ScratchGame';
import { TraceGame } from './TraceGame';
import { Stand, THRILLED, useNow, useStand, type PlayProps } from './Stand';
import { DONE, echo, loopOf, soundOf, steady, stepOf, stopOf, type Bar, type Tap } from './stop';
import type { RoomProps } from './Visit';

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
    case 'march':
      return <ArcadeGame {...props} stop={stop} />;
    case 'steps':
      return <DanceGame {...props} stop={stop} />;
    case 'layer':
      return <PrintGame {...props} stop={stop} />;
    case 'conduct':
      return <ConductGame {...props} stop={stop} />;
    case 'trace':
      return <TraceGame {...props} stop={stop} />;
    case 'scratch':
      return <ScratchGame {...props} stop={stop} />;
    case 'drip':
      return <DripGame {...props} stop={stop} />;
  }
}

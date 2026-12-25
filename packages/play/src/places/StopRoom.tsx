import { useMemo, useState } from 'react';
import { soundsOf } from '@bb/audio';
import type { StopOf } from '@bb/schema';
import { ArcadeGame } from './ArcadeGame';
import { ChopGame } from './ChopGame';
import { ConductGame } from './ConductGame';
import { DanceGame } from './DanceGame';
import { DripGame } from './DripGame';
import { FilmGame } from './FilmGame';
import { LockGame } from './LockGame';
import { PrintGame } from './PrintGame';
import { ScratchGame } from './ScratchGame';
import { TraceGame } from './TraceGame';
import { TrimGame } from './TrimGame';
import { Stand, THRILLED, useNow, useStand, type PlayProps } from './Stand';
import { loopOf, stopOf, type Bar } from './stop';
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

/** A place where you do something small with a beat (ADR-0015). What, is in stops.json; how it looks, in `sets/`. */
export function StopRoom(props: RoomProps) {
  const stop = stopOf(props.place.kind)!;
  switch (stop.play) {
    case 'build':
      return <Build {...props} stop={stop} />;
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
    case 'film':
      return <FilmGame {...props} stop={stop} />;
    case 'chop':
      return <ChopGame {...props} stop={stop} />;
    case 'trim':
      return <TrimGame {...props} stop={stop} />;
    case 'lock':
      return <LockGame {...props} stop={stop} />;
  }
}

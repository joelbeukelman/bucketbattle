import { useMemo, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { allMet, cueAt, fine, gone, hitsOf, type Met } from './cues';
import type { Film } from './film';
import { Stand, THRILLED, useStand, type PlayProps } from './Stand';
import { DONE, loopOf, stepOf } from './stop';
import { useRun } from './useRun';

/** The Majestic: the film has no sound but you. A ring closes on each thing in it at the moment it needs one (cues.ts). */
export function FilmGame({ stop, ...rest }: PlayProps<StopOf<'film'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [reel, setReel] = useState(0);
  const [on, setOn] = useState<Film['on']>('idle');
  const [met, setMet] = useState<Met>({});
  const step = stepOf(stop);
  const { help, cues: list } = stop.reels[Math.min(reel, stop.reels.length - 1)]!;
  const cues = useMemo(() => list.map(([at, id]) => ({ at, id, who: stop.things.findIndex((t) => t.id === id) })), [list]);
  // It changes every frame, so it lives outside React.
  const film = useRef<Film>(null!);
  film.current ??= { on: 'idle', title: 'The Storm', cues, met: {}, t: 0, step, stray: null };
  const knocked = useRef(-1);
  const loop = useMemo(() => (left && on !== 'play' ? loopOf(stop, DONE) : null), [!left, on === 'play']);

  const roll = (n: number) => {
    const next = stop.reels[n]!.cues.map(([at, id]) => ({ at, id }));
    Object.assign(film.current, { on: 'play', cues: next, met: {}, t: 0, stray: null });
    knocked.current = -1;
    setReel(n);
    setMet({});
    setOn('play');
    stand.setPicked(null);
    run.restart();
  };
  const settle = (now: Met) => {
    if (now === film.current.met) return;
    film.current.met = now;
    setMet(now);
  };
  const run = useRun(on === 'play', (t) => {
    const f = film.current;
    if (f.on !== 'play') return;
    f.t = t / step;
    // He keeps time with his stick on the boards. Played early enough to be heard on it.
    const beat = Math.floor((t + (audio.wireless ?? 0)) / step / 4);
    if (beat !== knocked.current) (knocked.current = beat), audio.thing('knock');
    settle(gone(cues, f.met, f.t, step));
    if (help) {
      const next = cues.findIndex((c, n) => !(n in f.met) && (c.at - f.t) * step < 1.25);
      if (next >= 0) stand.setPicked(cues[next]!.who);
      else stand.setPicked(null);
    }
    if (!allMet(cues, f.met) || (f.t - cues.at(-1)!.at) * step < 1.1) return;
    f.on = 'over';
    setOn('over');
    stand.setPicked(null);
    if (!fine(cues, f.met)) return setRemark({ mood: 'happy' });
    setReel(reel + 1);
    if (reel + 1 === stop.reels.length) leave(DONE);
    else {
      play('pick');
      setRemark({ ...THRILLED });
    }
  });
  const tap = (i: number, at: number) => {
    strike(i, 0, true);
    const f = film.current;
    if (f.on !== 'play') {
      f.stray = { id: stop.things[i]!.id, at: performance.now() / 1000 };
      return;
    }
    if (!help) stand.setPicked(null);
    const n = cueAt(cues, f.met, i, run.when(at) / step, step);
    // The wrong one gets a laugh, which is also something.
    if (n === null) f.stray = { id: stop.things[i]!.id, at: performance.now() / 1000 };
    else settle({ ...f.met, [n]: true });
  };
  const { says } = stop;
  const good = fine(cues, met);
  const finished = reel === stop.reels.length;
  const line = on === 'play' ? (help ? says.going : says.full) : finished || (left && on === 'idle') ? says.after : on === 'over' && !good ? says.oops! : reel ? says.going : says.hello;
  return (
    <Stand
      {...stand}
      props={props}
      drums
      used={() => false}
      loop={loop}
      done={!!left}
      show={{ film: film.current }}
      onPick={tap}
      line={line}
      action={on === 'play' ? undefined : { label: finished ? 'Once more' : on === 'over' && !good ? 'Roll it again' : reel ? 'Next reel' : 'Roll the film', onClick: () => roll(finished ? 0 : reel) }}
    >
      <div className="stop-bar pips" role="img" aria-label={`${hitsOf(met)} of ${cues.length} in time`}>
        {cues.map((_, n) => <i key={n} className={met[n] ? 'knock got' : met[n] === false ? '' : 'knock'} />)}
        <span>{on === 'idle' ? `${stop.reels.length} reels` : `${hitsOf(met)} of ${cues.length}`}</span>
      </div>
    </Stand>
  );
}

import { useMemo, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { chopsOf } from './board';
import { allMet, cueAt, fine, gone, hitsOf, type Met } from './cues';
import type { Show } from './sets/kit';
import { Stand, THRILLED, useStand, type PlayProps } from './Stand';
import { DONE, loopOf, stepOf } from './stop';
import { useRun } from './useRun';

/** Board & Broth: vegetables ride past the big knife, then the small one, then into the pot. Cut on the marks (board.ts). */
export function ChopGame({ stop, ...rest }: PlayProps<StopOf<'chop'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [course, setCourse] = useState(0);
  const [on, setOn] = useState<'idle' | 'play' | 'over'>('idle');
  const [met, setMet] = useState<Met>({});
  const now = useRef<Met>({});
  const step = stepOf(stop);
  const chops = useMemo(() => chopsOf(stop.courses[Math.min(course, stop.courses.length - 1)]!, stop.across), [course]);
  const board = useRef<NonNullable<Show['board']>['current']>(null);
  const ticked = useRef(-1);
  const loop = useMemo(() => (left && on !== 'play' ? loopOf(stop, DONE) : null), [!left, on === 'play']);

  const settle = (next: Met) => {
    if (next === now.current) return;
    now.current = next;
    setMet(next);
  };
  const serve = (n: number) => {
    const to = chopsOf(stop.courses[n]!, stop.across);
    now.current = {};
    board.current = { course: stop.courses[n]!, across: stop.across, t: 0, cut: (veg, mark, who) => !!now.current[to.findIndex((c) => c.veg === veg && c.mark === mark && c.who === who)] };
    ticked.current = -1;
    setMet({});
    setCourse(n);
    setOn('play');
    stand.setPicked(null);
    run.restart();
  };
  const run = useRun(on === 'play', (t) => {
    if (!board.current) return;
    const at = (board.current.t = t / step);
    // The board goes round on a wooden wheel: that is your beat. Played early enough to be heard on it.
    const beat = Math.floor((t + (audio.wireless ?? 0)) / step / 2);
    if (beat !== ticked.current) (ticked.current = beat), audio.thing('tick');
    settle(gone(chops, now.current, at, step));
    if (!allMet(chops, now.current) || (at - chops.at(-1)!.at) * step < 0.6) return;
    board.current = null;
    setOn('over');
    if (!fine(chops, now.current)) return setRemark({ mood: 'happy' });
    setCourse(course + 1);
    if (course + 1 === stop.courses.length) leave(DONE);
    else {
      play('pick');
      setRemark({ ...THRILLED });
    }
  });
  const tap = (i: number, at: number) => {
    strike(i, 0, true);
    stand.setPicked(null);
    if (!board.current) return;
    const n = cueAt(chops, now.current, i, run.when(at) / step, step);
    if (n !== null) settle({ ...now.current, [n]: true });
  };
  const { says } = stop;
  const finished = course === stop.courses.length;
  // The card still shows how the last one went.
  const last = Object.keys(met).length;
  const bad = on === 'over' && !finished && hitsOf(met) < Math.ceil(last * 0.7);
  return (
    <Stand
      {...stand}
      props={props}
      drums
      used={() => false}
      loop={loop}
      done={!!left}
      show={{ board }}
      onPick={tap}
      line={finished || (left && on === 'idle') ? says.after : bad ? says.oops! : course + 1 === stop.courses.length ? says.full : course ? says.going : says.hello}
      action={on === 'play' ? undefined : { label: finished ? 'Once more' : bad ? 'Again' : course ? 'Next one' : 'Start chopping', onClick: () => serve(finished ? 0 : course) }}
    >
      <div className="stop-bar pips score" role="img" aria-label={`${hitsOf(met)} neat cuts`}>
        <b>{stop.courses.map((_, n) => <i key={n} className={n < course ? 'knock got' : 'knock'} />)}</b>
        <strong>{hitsOf(met)}</strong>
        <span>{on === 'play' ? `of ${chops.length}` : on === 'idle' ? 'Neat cuts' : `of ${last}`}</span>
      </div>
    </Stand>
  );
}

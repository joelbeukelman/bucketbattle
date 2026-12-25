import { useEffect, useMemo, useRef, useState } from 'react';
import { soundsOf } from '@bb/audio';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { between, type RoomPlan } from './plan';
import { LINES } from './sets/neon-shop';
import { Stand, THRILLED, useNow, useStand, type OnWall, type PlayProps } from './Stand';
import { loopOf } from './stop';
import { follow, lengths, passed, pitchOf } from './trace';

/** Glow & Co.: the signs are dark. Follow the glass of one with a finger and it lights, and joins in (trace.ts). A tap on each bend does the same. */
export function TraceGame({ stop, ...rest }: PlayProps<StopOf<'trace'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [on, setOn] = useState<readonly string[]>(() => left ?? []);
  const [open, setOpen] = useState<number | null>(null);
  const loop = useMemo(() => loopOf(stop, on), [on]);
  const row = useNow(loop);
  const off = useMemo(() => new Set(stop.things.map((t) => t.id).filter((id) => !on.includes(id))), [on]);
  const glass = useRef<{ id: string | null; lit: number }>({ id: null, lit: 0 });
  const s = useRef(0);
  const [bend, setBend] = useState(0);
  const thing = open === null ? null : stop.things[open]!;
  const line = thing && LINES[thing.id]!;
  const enough = on.length >= stop.least;
  const playing = left?.join() === on.join();
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = (i: number | null) => {
    clearTimeout(timer.current);
    s.current = 0;
    setBend(0);
    glass.current = { id: i === null ? null : stop.things[i]!.id, lit: 0 };
    setOpen(i);
  };
  const light = (to: number) => {
    if (!thing || !line || to <= s.current || glass.current.lit === 1) return;
    const { all, bends } = lengths(line);
    const new_ = passed(line, s.current, to);
    s.current = to;
    glass.current.lit = to / all;
    for (const n of new_) audio.thing(thing.sound, 0, pitchOf(n));
    if (new_.length) setBend(new_.at(-1)! + 1);
    if (to < all) return;
    glass.current.lit = 1;
    setBend(bends.length);
    play('pick');
    const next = stop.things.map((t) => t.id).filter((id) => id === thing.id || on.includes(id));
    setOn(next);
    setRemark(next.length === stop.least ? { ...THRILLED } : { mood: 'happy' });
    // Long enough to look at it.
    timer.current = window.setTimeout(() => show(null), 750);
  };
  /** From the wall to the sign's own metres. */
  const local = ([x, y]: [number, number], { pegs, size = 1 }: RoomPlan) => [(x - pegs[open!]![0]) / size, (y - pegs[open!]![1]) / size + 0.27] as const;
  const drag: OnWall = {
    start: (p, _, __, plan) => line && light(follow(line, s.current, local(p, plan), true)),
    move: (p, _, plan) => line && light(follow(line, s.current, local(p, plan))),
  };
  const pick = (i: number) => {
    if (i === open) return light(lengths(line!).bends.find((d) => d > s.current + 0.004) ?? s.current);
    if (open !== null) return show(i);
    const { id } = stop.things[i]!;
    if (!on.includes(id)) return show(i);
    // Off again.
    strike(i);
    stand.setPicked(null);
    setOn(on.filter((t) => t !== id));
  };
  // Close enough for a finger, with the wall it hangs on round it.
  const near = useMemo(() => (open === null ? undefined : (plan: RoomPlan) => {
    const [[x, y], [w, h]] = [plan.pegs[open]!, plan.cell];
    return between(x - w * 0.58, x + w * 0.58, y - h * 0.56, y + h * 0.6);
  }), [open]);
  const { says } = stop;
  return (
    <Stand
      {...stand}
      picked={null}
      props={props}
      drums
      drag={open === null ? undefined : drag}
      only={open}
      near={near}
      used={(id) => on.includes(id)}
      loop={loop}
      off={off}
      done={!!left}
      show={{ glass }}
      onPick={pick}
      line={playing && open === null ? says.after : enough ? says.full : on.length || bend ? says.going : says.hello}
      action={open !== null ? { label: 'Back', onClick: () => show(null) } : playing ? { label: 'Playing' } : !enough ? undefined : { label: left ? 'Leave these on' : 'Leave them on', onClick: () => leave(on) }}
    >
      {line ? (
        <div className="stop-bar pips" role="img" aria-label={`${thing!.name}, ${bend} of ${line.bends.length} lit`}>
          {line.bends.map((_, n) => <i key={n} className={n < bend ? 'knock got' : 'knock'} />)}
        </div>
      ) : (
        <div className="stop-bar pips" aria-hidden ref={row}>
          {loop.sounds.map((sounds, step) => <i key={step} style={{ height: 8 + soundsOf(sounds).length * 5 }} className={soundsOf(sounds).length ? 'knock' : ''} />)}
          <span>{on.length} lit</span>
        </div>
      )}
    </Stand>
  );
}

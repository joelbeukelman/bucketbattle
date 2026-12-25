import { useEffect, useMemo, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { Stand, THRILLED, useNow, useStand, type OnWall, type PlayProps } from './Stand';
import { loopOf, stepOf } from './stop';

/** The Glasshouse: four leaks, four things to stand under them. What goes where is the beat. Drag one onto another, or tap one and then the other. */
export function DripGame({ stop, ...rest }: PlayProps<StopOf<'drip'>>) {
  const props = { stop, ...rest };
  const { left, leave, setRemark, ...stand } = useStand(props);
  const [order, setOrder] = useState<readonly string[]>(() => left ?? stop.things.map((t) => t.id));
  const [round, setRound] = useState(left ? stop.wants.length : 0);
  /** The place whose pot is waiting for another. */
  const [lifted, setLifted] = useState<number | null>(null);
  const [hers, setHers] = useState(false);
  const want = stop.wants[round];
  const loop = useMemo(() => loopOf(stop, hers && want ? want : order), [order, hers, want]);
  const grid = useNow(loop);
  const held = useRef({ carry: {} as Record<string, readonly [number, number] | undefined> });
  const hand = useRef<{ i: number; from: [number, number]; moved: boolean } | null>(null);
  const playing = left?.join() === order.join();
  const drips = useMemo(() => ({ every: stop.every, now: () => audio.now() / stepOf(stop) }), [stop]);
  // Once round, the way she hums it.
  useEffect(() => {
    if (!hers) return;
    const timer = setTimeout(() => setHers(false), stop.steps * stepOf(stop) * 1000);
    return () => clearTimeout(timer);
  }, [hers]);

  const swap = (a: number, b: number) => {
    const next = order.map((id, i) => (i === a ? order[b]! : i === b ? order[a]! : id));
    setOrder(next);
    setLifted(null);
    setHers(false);
    audio.thing(stop.things.find((t) => t.id === order[a])!.sound);
    if (want?.join() !== next.join()) return setRemark({ mood: 'happy' });
    setRound(round + 1);
    play('pick');
    setRemark({ ...THRILLED });
  };
  const tap = (i: number) => {
    if (lifted !== null && lifted !== i) return swap(lifted, i);
    if (lifted === null) audio.thing(stop.things.find((t) => t.id === order[i])!.sound);
    setLifted(lifted === i ? null : i);
  };
  const drag: OnWall = {
    start: (p, _, i) => void (hand.current = i === null ? null : { i, from: p, moved: false }),
    move([x, y], _, { pegs }) {
      const h = hand.current;
      if (!h || (!h.moved && Math.hypot(x - h.from[0], y - h.from[1]) < 0.06)) return;
      h.moved = true;
      const [px, py] = pegs[h.i]!;
      held.current.carry[order[h.i]!] = [px + x - h.from[0], py + y - h.from[1]];
    },
    end(_, { pegs, cell }) {
      const h = hand.current;
      hand.current = null;
      if (!h) return;
      if (!h.moved) return tap(h.i);
      const [x, y] = held.current.carry[order[h.i]!]!;
      held.current.carry = {};
      const to = pegs.findIndex(([px, py]) => Math.abs(px - x) < cell[0] * 0.6 && Math.abs(py - y) < cell[1] * 0.75);
      if (to >= 0 && to !== h.i) swap(h.i, to);
      else setLifted(null);
    },
  };
  const beats = (list: readonly string[], id: string, step: number) => step % stop.every[list.indexOf(id)]! === 0;
  const { says } = stop;
  return (
    <Stand
      {...stand}
      picked={lifted}
      props={props}
      drums
      drag={drag}
      order={order}
      held={held}
      used={() => false}
      loop={loop}
      done={!!left}
      show={{ drips }}
      onPick={tap}
      line={playing ? says.after : !want ? says.full : round ? says.going : says.hello}
      action={want ? { label: hers ? 'Listen…' : 'Hum it', onClick: hers ? undefined : () => setHers(true) } : playing ? { label: 'Playing' } : { label: left ? 'Leave this one on' : 'Leave it on', onClick: () => leave(order) }}
    >
      <div className="stop-drips" role="img" aria-label={want ? `She hums ${want.map((id) => stop.things.find((t) => t.id === id)!.name).join(', ')}, from the left` : 'Your beat'}>
        <div>
          {stop.things.map((t, r) => (
            <b key={t.id} className={want && order.indexOf(t.id) === want.indexOf(t.id) ? 'right' : ''} style={{ gridRow: r + 1 }}>{t.word}</b>
          ))}
        </div>
        <div ref={grid}>
          {loop.sounds.map((_, step) => (
            <span key={step}>
              {stop.things.map((t, r) => (
                <i key={t.id} className={`pot${r} ${beats(hers && want ? want : order, t.id, step) ? 'on' : ''} ${want && beats(want, t.id, step) ? 'want' : ''}`} />
              ))}
            </span>
          ))}
        </div>
      </div>
    </Stand>
  );
}

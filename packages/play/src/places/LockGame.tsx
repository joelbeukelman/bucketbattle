import { useEffect, useMemo, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { ahead, CLOSE, HELD, kick, letGo, push, thumps, type Drum } from './spin';
import { Stand, THRILLED, useStand, type OnWall, type PlayProps } from './Stand';
import { DONE, stepOf } from './stop';
import { useRun } from './useRun';

/** Metres across a drum that push it all the way round. */
const ROUND = 1.5;

/** Spin Cycle: the washer is right, the others drift. Push a drum round, or kick it on the beat, until they thump together (spin.ts). */
export function LockGame({ stop, ...rest }: PlayProps<StopOf<'lock'>>) {
  const props = { stop, ...rest };
  const { left, strike: _, leave, setRemark, ...stand } = useStand(props);
  const [round, setRound] = useState(left ? stop.rounds.length : 0);
  const [on, setOn] = useState(!!left);
  const now = stop.rounds[round];
  const loose = useMemo(() => new Set(now?.map((d) => d.thing)), [now]);
  const first = stop.things[0]!.id;
  const turn = stop.turn * stepOf(stop);
  const lead = useRef(0);
  /** All that turn but the first, and since which of its turns they have agreed. */
  const drums = useRef<Record<string, Drum>>({});
  const since = useRef(0);
  const held = useRef({ pull: Object.fromEntries(stop.things.map((t) => [t.id, 0])) as Record<string, number> });
  const needles = useRef<Record<string, HTMLElement | null>>({});
  const bar = useRef<HTMLElement>(null);
  /** The drum under your finger. */
  const hand = useRef<{ id: string; x: number; moved: boolean; at: number } | null>(null);
  const perOf = (id: string) => stop.rounds.flat().find((d) => d.thing === id)!.per;

  const load = (n: number) => {
    since.current = lead.current;
    for (const { thing, per, drift } of stop.rounds[n] ?? []) {
      // Not where it should be, and not at the speed it should go.
      const was = drums.current[thing];
      drums.current[thing] = { per, rate: drift, phase: was ? was.phase : lead.current * per + 0.35 };
    }
  };
  const begin = () => {
    drums.current = {};
    setRound(0);
    setOn(true);
    load(0);
  };
  if (on && round === stop.rounds.length && !Object.keys(drums.current).length) for (const t of stop.things.slice(1)) drums.current[t.id] = { per: perOf(t.id), rate: 1, phase: lead.current * perOf(t.id) };

  /** When each was last heard to thump, in turns of the first. */
  const played = useRef<Record<string, number>>({});
  const seen = (id: string) => void (stand.hits.current[id] = performance.now());
  const sound = (id: string) => audio.thing(stop.things.find((t) => t.id === id)!.sound);
  /** A drum goes round on its own, so its thump is known beforehand: wireless headphones get it that much earlier, and it reaches you as you see it. */
  const turned = (id: string, was: Drum, now: Drum) => {
    if (thumps(was, now)) seen(id);
    if (audio.wireless === null) return void (thumps(was, now) && sound(id));
    // A kick or a push may bring back a thump that is on its way already. Once is enough.
    if (!thumps(was, now, audio.wireless / turn) || lead.current - (played.current[id] ?? -9) < 0.5 / now.per) return;
    played.current[id] = lead.current;
    sound(id);
  };
  useRun(true, (_t, dt) => {
    const was = lead.current;
    lead.current += Math.min(dt, 0.25) / turn;
    turned(first, { phase: was, rate: 1, per: 1 }, { phase: lead.current, rate: 1, per: 1 });
    held.current.pull[first] = lead.current % 1;
    let worst = 0;
    for (const [id, d] of Object.entries(drums.current)) {
      const pushed = hand.current?.id === id && hand.current.moved;
      const next = loose.has(id) ? { ...d, phase: d.phase + (Math.min(dt, 0.25) / turn) * d.per * d.rate } : { ...d, phase: lead.current * d.per };
      turned(id, d, next);
      drums.current[id] = next;
      held.current.pull[id] = next.phase - Math.floor(next.phase);
      if (!loose.has(id)) continue;
      const off = ahead(next, lead.current);
      worst = Math.max(worst, pushed ? 1 : Math.abs(off));
      const needle = needles.current[id];
      if (needle) needle.style.left = `${50 + off * 92}%`;
    }
    if (!on || !now) return;
    if (worst > CLOSE) since.current = lead.current;
    const there = Math.min(1, (lead.current - since.current) / HELD);
    if (bar.current) bar.current.style.transform = `scaleX(${there})`;
    if (there < 1) return;
    setRound(round + 1);
    if (round + 1 === stop.rounds.length) leave(DONE);
    else {
      load(round + 1);
      play('pick');
      setRemark({ ...THRILLED });
    }
  });
  // For the browser checks: where everything is.
  useEffect(() => {
    const dev = window as unknown as { __bbSpin?: { lead: () => number; drums: () => Record<string, Drum> } };
    dev.__bbSpin = { lead: () => lead.current, drums: () => drums.current };
    return () => void delete dev.__bbSpin;
  }, []);
  const hit = (i: number) => {
    const { id } = stop.things[i]!;
    seen(id);
    // Your own foot would come late through wireless headphones.
    if (audio.wireless === null) sound(id);
    if (!on || !loose.has(id)) return;
    drums.current[id] = kick(drums.current[id]!, lead.current);
  };
  const drag: OnWall = {
    start: ([x], at, i) => void (hand.current = i === null ? null : { id: stop.things[i]!.id, x, moved: false, at }),
    move([x], _at, { size = 1 }) {
      const h = hand.current;
      if (!h || (!h.moved && Math.abs(x - h.x) < 0.04)) return;
      h.moved = true;
      if (on && loose.has(h.id)) drums.current[h.id] = push(drums.current[h.id]!, (x - h.x) / ROUND / (size / 1.34));
      h.x = x;
    },
    end() {
      const h = hand.current;
      hand.current = null;
      if (!h) return;
      if (!h.moved) hit(stop.things.findIndex((t) => t.id === h.id));
      else if (on && loose.has(h.id)) drums.current[h.id] = letGo(drums.current[h.id]!, lead.current);
    },
  };
  const { says } = stop;
  return (
    <Stand
      {...stand}
      picked={on && now?.length === 1 ? stop.things.findIndex((t) => t.id === now[0]!.thing) : null}
      props={props}
      drums
      drag={drag}
      held={held}
      used={(id) => on && id !== first && !loose.has(id) && id in drums.current}
      loop={null}
      done={!!left}
      onPick={hit}
      line={!on ? says.hello : !now ? says.after : round + 1 === stop.rounds.length ? says.full : says.going}
      action={!on ? { label: 'Switch it on', onClick: begin } : !now ? { label: 'Once more', onClick: begin } : undefined}
    >
      {now && (
        <>
          <p className="shop-note">Push a drum round, or kick it on the thump</p>
          <div className="stop-bar pips tempo dial" role="img" aria-label="In step when it is in the middle">
            <b ref={bar} style={{ transform: 'scaleX(0)' }} />
            <u />
            {on && now.map((d) => <s key={d.thing} ref={(el) => void (needles.current[d.thing] = el)} className={d.thing === stop.things[1]!.id ? '' : 'other'} />)}
          </div>
        </>
      )}
    </Stand>
  );
}

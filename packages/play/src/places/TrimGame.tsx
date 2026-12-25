import { useMemo, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { play } from '../sound';
import type { RoomPlan } from './plan';
import { headOf } from './sets/barbershop';
import { Stand, THRILLED, useStand, type OnWall, type PlayProps } from './Stand';
import { loopOf } from './stop';
import { BANDS, NEAT, SHAGGY, stroke, type Trim } from './trim';

/** How far a hand goes before it is a stroke, in metres, and how far back before it can be another. */
const [FAR, BACK] = [0.17, 0.07];
const HOW = ['Comb down, strip by strip', 'Now snip upwards', 'A little water'];

/** Marlow's: comb it down, cut it up, wet it, all in even strokes, and a haircut comes out from under it (trim.ts). */
export function TrimGame({ stop, ...rest }: PlayProps<StopOf<'trim'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [cut, setCut] = useState<string>(left?.[0] ?? stop.cuts[0]!.id);
  const [trim, setTrim] = useState<Trim>(left ? NEAT : SHAGGY);
  const [begun, setBegun] = useState(!!left);
  const hair = useRef({ trim, cut });
  hair.current.cut = cut;
  const loop = useMemo(() => (trim.tool > 2 ? loopOf(stop, [cut]) : null), [trim.tool > 2]);
  const hand = useRef<{ y: number; end: number; at: number; way: number; fired: boolean; moved: boolean; x: number; i: number | null } | null>(null);

  const go = (x: number | null, at: number) => {
    const was = hair.current.trim;
    if (was.tool > 2 || !begun) return;
    strike(was.tool, 0, true);
    const band = x === null ? 0 : Math.max(0, Math.min(BANDS - 1, Math.floor(((x + 1) / 2) * BANDS)));
    const next = stroke(was, band, at, stop.puffs);
    hair.current.trim = next;
    setTrim(next);
    stand.setPicked(Math.min(2, next.tool));
    if (next.tool === was.tool) return;
    if (next.tool > 2) return leave([cut]);
    play('pick');
    setRemark({ ...THRILLED });
  };
  /** Across the head, from -1 to 1. */
  const across = (x: number, plan: RoomPlan) => (x - headOf(plan)[0]) / 0.36;
  const drag: OnWall = {
    start: ([x, y], at, i) => void (hand.current = { x, y, end: y, at, way: 0, fired: false, moved: false, i }),
    move([x, y], at, plan) {
      const h = hand.current;
      if (!h) return;
      const { tool } = hair.current.trim;
      // The comb goes down, the scissors up; the bottle, whichever.
      const way = tool === 0 ? -1 : 1;
      if (Math.abs(y - h.y) > 0.05 || Math.abs(x - h.x) > 0.05) h.moved = true;
      if (h.fired ? (h.end - y) * way > BACK || (y - h.end) * way > 0 : (y - h.end) * way < 0) {
        // Further on after it counted is still the same stroke; back again makes room for the next.
        if (h.fired && (h.end - y) * way > BACK) h.fired = false;
        h.end = y;
        h.at = at;
      } else if (!h.fired && Math.abs(y - h.end) < 0.012) h.at = at;
      if (h.fired || (y - h.end) * way < FAR) return;
      h.fired = true;
      h.end = y;
      go(across(x, plan), h.at);
    },
    end(_, plan) {
      const h = hand.current;
      hand.current = null;
      if (!h || h.moved) return;
      if (h.i !== null) return tap(h.i, h.at);
      const [hx, hy] = headOf(plan);
      if (Math.hypot(h.x - hx, h.y - hy) < 0.6) go(across(h.x, plan), h.at);
    },
  };
  const tap = (i: number, at: number) => {
    if (begun && i === hair.current.trim.tool) return go(null, at);
    strike(i);
    if (begun && hair.current.trim.tool < 3) stand.setPicked(hair.current.trim.tool);
  };
  const start = () => {
    hair.current.trim = SHAGGY;
    setTrim(SHAGGY);
    setBegun(true);
    stand.setPicked(0);
  };
  const { says } = stop;
  const { tool } = trim;
  const strips = tool === 0 ? trim.comb : tool === 1 ? trim.cut : Array.from({ length: stop.puffs }, (_, i) => i < trim.puffs);
  const choosing = !begun || tool > 2;
  return (
    <Stand
      {...stand}
      picked={begun && tool < 3 ? tool : stand.picked}
      props={props}
      drums
      drag={drag}
      near={begun && tool < 3}
      used={() => false}
      loop={loop}
      done={!!left}
      show={{ hair }}
      onPick={tap}
      line={tool > 2 ? says.after : trim.slip ? says.oops! : !begun ? says.hello : tool ? says.full : says.going}
      action={!choosing ? undefined : { label: tool > 2 ? 'Another cut' : 'Sit them up', onClick: start }}
    >
      {choosing ? (
        <div className="stop-bar" role="group" aria-label="The cut">
          {stop.cuts.map((c) => (
            <button key={c.id} className={c.id === cut ? 'full' : ''} aria-pressed={c.id === cut} onClick={() => setCut(c.id)}>{c.name}</button>
          ))}
        </div>
      ) : (
        <>
          <p className="shop-note">{HOW[tool]}</p>
          <div className="stop-bar pips" role="img" aria-label={`${strips.filter(Boolean).length} of ${strips.length} strokes`}>
            {strips.map((on, n) => <i key={n} className={on ? 'knock got' : 'knock'} />)}
            <span>{tool + 1} of 3</span>
          </div>
        </>
      )}
    </Stand>
  );
}

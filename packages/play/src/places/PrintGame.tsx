import { useEffect, useMemo, useRef, useState } from 'react';
import { soundsOf, stepAt } from '@bb/audio';
import type { StopOf } from '@bb/schema';
import { audio } from '../sound';
import { allInks, blank, isBlank, marked, type Inks } from './poster';
import { since, Stand, THRILLED, useStand, type PlayProps } from './Stand';
import { loopOf, stepOf } from './stop';

/** Bold Type: hit an ink and it is on the sheet, and in the beat, from then on. What you made comes off the press as a poster (poster.ts). */
export function PrintGame({ stop, ...rest }: PlayProps<StopOf<'layer'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [inks, setInks] = useState<Inks>(() => left ?? blank(stop));
  /** The same, a moment later: a mark you have just made has already sounded under your finger. */
  const [heard, setHeard] = useState(inks);
  const [made, setMade] = useState<[ink: number, step: number][]>([]);
  const printed = left?.join() === inks.join();
  const full = allInks(inks);
  const loop = useMemo(() => {
    const beat = loopOf(stop, heard);
    // Somebody counts for you until it is printed.
    return printed ? beat : { ...beat, sounds: beat.sounds.map((s, n) => (n % 4 ? s : ['knock' as const, ...soundsOf(s)])) };
  }, [heard, printed]);
  const latest = useRef(inks);
  latest.current = inks;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const tap = (i: number, at: number) => {
    strike(i, 0, true);
    if (!audio.steady) return;
    const step = stepOf(stop);
    const t = audio.now() - audio.late - since(at);
    const near = Math.round(t / step);
    const n = ((near % stop.steps) + stop.steps) % stop.steps;
    setRemark({ mood: 'happy' });
    if (latest.current[i]![n] === '1') return;
    const next = marked(latest.current, i, n);
    if (allInks(next) && !allInks(latest.current)) setRemark({ ...THRILLED });
    latest.current = next;
    setInks(next);
    setMade((was) => [...was, [i, n]]);
    // Past the step it landed on, and past what the sound card already has.
    timers.current.push(setTimeout(() => setHeard((was) => (latest.current[i]![n] === '1' ? marked(was, i, n) : was)), Math.max(0, near * step - t) * 1000 + 160));
  };
  const back = () => {
    const last = made.at(-1);
    const next = last ? marked(inks, last[0], last[1], false) : blank(stop);
    latest.current = next;
    setInks(next);
    setHeard(next);
    setMade(made.slice(0, -1));
  };

  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = stepAt(loop, audio.now() - audio.late) % stop.steps;
      [...(grid.current?.children ?? [])].forEach((el, n) => el.classList.toggle('now', n % stop.steps === now));
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [loop]);
  const { says } = stop;
  const counted = stop.things.map((t, i) => `${t.name} ${[...inks[i]!].filter((c) => c === '1').length}`).join(', ');
  return (
    <Stand
      {...stand}
      props={props}
      drums
      used={(id) => inks[stop.things.findIndex((t) => t.id === id)]!.includes('1')}
      loop={loop}
      done={printed}
      near={!printed && !isBlank(inks)}
      show={{ poster: { inks, title: stop.poster, printed, now: () => stepAt(loop, audio.now() - audio.late) % stop.steps } }}
      onPick={tap}
      line={printed ? says.after : full ? says.full : isBlank(inks) ? says.hello : says.going}
      action={printed ? { label: 'Printed' } : full ? { label: left ? 'Print this one' : 'Print it', onClick: () => leave(inks) } : undefined}
    >
      <div className="stop-inks">
        <div ref={grid} role="img" aria-label={`Marks on the sheet: ${counted}`}>
          {inks.flatMap((row, i) => [...row].map((c, n) => <i key={`${i}-${n}`} className={c === '1' ? `ink${i}` : n % 4 ? '' : 'beat'} />))}
        </div>
        <button className="bb-quiet" disabled={isBlank(inks)} onClick={back}>
          {made.length ? 'Undo' : 'Clear'}
        </button>
      </div>
    </Stand>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { courseOf, FRESH, isOver, LIVES, passTo, ROWS, stepTime, strikeAt } from './march';
import type { MarchShow } from './sets/arcade-screen';
import { since, Stand, useStand, type PlayProps } from './Stand';

/** Steps you are counted in for, before the first one shows. */
const COUNT = 6;
/** How far ahead the march is handed to the sound card, in seconds. */
const AHEAD = 0.14;

/** Extra Life: visitors come down on the beat, three lanes, three lives, and a score to beat (march.ts). */
export function ArcadeGame({ stop, ...rest }: PlayProps<StopOf<'march'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const paused = useGame((s) => s.paused);
  const best = Number(left?.[0] ?? 0);
  const [on, setOn] = useState<MarchShow['on']>('idle');
  const [seen, setSeen] = useState({ score: 0, lives: LIVES });
  /** The start on the sound card's clock, the next thump, and how late your last few taps were. */
  const run = useRef({ start: 0, thump: 0, lags: [] as number[], ahead: null as number | null });
  /** The sound card's clock goes in jumps. Follow it with the page's own even one, so nobody hops early and no tap is judged by a stale jump. */
  const clock = () => {
    const [r, page] = [run.current, performance.now() / 1000];
    const off = audio.now() - page;
    r.ahead = r.ahead === null || Math.abs(off - r.ahead) > 0.15 ? off : r.ahead + (off - r.ahead) * 0.08;
    return page + r.ahead;
  };
  // The same machine as long as you are in here. It changes every frame, so it lives outside React.
  const show = useMemo<MarchShow>(() => ({ on: 'idle', course: courseOf(stop, 1), march: FRESH, now: () => clock() - audio.late - run.current.start, hit: { lane: 1, at: -9 }, top: stop.top, best, record: false }), []);
  show.best = best;

  const begin = () => {
    const course = courseOf(stop, Math.floor(performance.now()) + 1);
    Object.assign(show, { on: 'play', course, march: FRESH, hit: { lane: 1, at: -9 }, record: false });
    run.current = { start: audio.clock() + (ROWS + COUNT) * course.waves[0]!.step, thump: -(ROWS + COUNT), lags: [], ahead: null };
    setSeen({ score: 0, lives: LIVES });
    setOn('play');
    stand.setPicked(null);
  };
  /** Put what happened on the card, and answer it. */
  const turn = (march: typeof FRESH) => {
    const was = show.march;
    if (march === was) return;
    show.march = march;
    if (march.lives < was.lives) audio.thing('zonk');
    if (march.lives > was.lives) play('pick');
    if (march.wave > was.wave) setRemark({ mood: 'happy' });
    if (march.score !== was.score || march.lives !== was.lives) setSeen({ score: march.score, lives: march.lives });
  };
  useEffect(() => {
    if (on !== 'play' || paused) return;
    let frame = 0;
    const tick = () => {
      // Once over, it is judged once.
      if (show.on !== 'play') return;
      frame = requestAnimationFrame(tick);
      // The clock is only worth reading while the sound runs.
      if (!audio.steady) return;
      turn(passTo(show.course, show.march, show.now()));
      // The march itself: two feet, a thump every other step, quicker every wave.
      const r = run.current;
      for (; ; r.thump += 2) {
        const wait = r.start + stepTime(show.course, r.thump) - audio.clock();
        if (wait > AHEAD) break;
        if (wait > -0.05) audio.thing(r.thump % 4 ? 'stamp' : 'stomp', Math.max(0, wait));
      }
      if (!isOver(show.course, show.march)) return;
      const { score } = show.march;
      show.record = score > best && score >= stop.goal;
      show.on = 'over';
      setOn('over');
      if (show.record) leave([String(score)]);
      else setRemark({ mood: 'happy' });
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [on, paused, best]);
  // For the browser checks: who lands when, and what time it is there.
  useEffect(() => {
    const dev = window as unknown as { __bbMarch?: MarchShow };
    dev.__bbMarch = show;
    return () => void delete dev.__bbMarch;
  }, []);

  const tap = (i: number, at: number) => {
    strike(i, 0, true);
    if (show.on !== 'play' || !audio.steady) return;
    const r = run.current;
    const lean = r.lags.length < 4 ? 0 : Math.max(-0.08, Math.min(0.08, r.lags.reduce((a, b) => a + b, 0) / r.lags.length));
    const t = show.now() - since(at) - lean;
    show.hit = { lane: i, at: show.now() };
    const next = strikeAt(show.course, show.march, i, t);
    const met = Object.keys(next.met).find((n) => !show.march.met[Number(n)]);
    if (met) r.lags = [...r.lags.slice(-7), t + lean - show.course.visitors[Number(met)]!.at];
    turn(next);
  };
  const { says } = stop;
  return (
    <Stand
      {...stand}
      props={props}
      drums
      used={() => false}
      loop={null}
      done={!!left}
      near={on === 'play'}
      show={{ march: show }}
      onPick={tap}
      line={on === 'play' ? says.going : on === 'idle' ? (best ? says.after : says.hello) : show.record ? says.full : best ? says.after : says.oops!}
      action={on === 'play' ? undefined : { label: on === 'idle' ? 'Play' : 'Play again', onClick: begin }}
    >
      <div className="stop-bar pips score" aria-live="off">
        <b role="img" aria-label={`${seen.lives} ${seen.lives === 1 ? 'life' : 'lives'} left`}>
          {Array.from({ length: LIVES }, (_, i) => <i key={i} className={i < seen.lives ? 'knock got' : 'knock'} />)}
        </b>
        <strong>{seen.score}</strong>
        <span>{best ? `Best ${best}` : `Goal ${stop.goal}`}</span>
      </div>
    </Stand>
  );
}

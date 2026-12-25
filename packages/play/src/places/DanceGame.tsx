import { useEffect, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { FASTEST, learned, ROUNDS, STILL, tapFoot, type Foot } from './dance';
import type { Dancing } from './RoomStage';
import { since, Stand, THRILLED, useStand, type PlayProps } from './Stand';

const FEET: readonly Foot[] = ['L', 'R'];

/** Heel & Toe: two shoes, two thumbs. Learn three steps, the last of them a paradiddle, and then see how fast it goes (dance.ts). */
export function DanceGame({ stop, ...rest }: PlayProps<StopOf<'steps'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const paused = useGame((s) => s.paused);
  /** The fastest you have done the last step, in beats a minute; 0 before you know it. */
  const best = left ? Number(left[1] ?? stop.bpm) : 0;
  const [round, setRound] = useState(best ? stop.rounds.length : 0);
  const [dance, setDance] = useState(STILL);
  const latest = useRef(STILL);
  const [slip, setSlip] = useState(false);
  /** How many taps of the step you have been shown; null when nobody is showing you. */
  const [shown, setShown] = useState<number | null>(null);
  const showing = shown !== null;
  const step = stop.rounds[Math.min(round, stop.rounds.length - 1)]!;
  const quick = round >= stop.rounds.length;
  const bpm = quick ? Math.min(FASTEST, best + stop.faster) : stop.bpm;
  const beat = 30 / bpm;
  // Whose feet: yours, or whoever is showing you.
  const moves = useRef<Dancing['current']>({ you: {}, keeper: {} });
  const things = stop.things.map((t) => t.id);

  // Shown once, at the speed you are asked for. Paused halfway, it goes on from the last one you saw.
  useEffect(() => {
    if (shown === null || paused) return;
    // Wireless headphones are still on their way with the sound when a tap is played: its foot waits for them.
    const late = audio.wireless ?? 0;
    const feet = [...step.feet].slice(shown) as Foot[];
    const at = (n: number) => 0.35 + n * beat;
    const timers = feet.flatMap((f, n) => {
      const foot = FEET.indexOf(f);
      const seen = () => {
        const now = performance.now();
        stand.hits.current[things[foot]!] = now;
        moves.current.keeper[f] = now;
        setShown(shown + n + 1);
      };
      return [setTimeout(() => audio.thing(stop.things[foot]!.sound), at(n) * 1000), setTimeout(seen, (at(n) + late) * 1000)];
    });
    timers.push(setTimeout(() => setShown(null), (at(feet.length) + late) * 1000));
    return () => timers.forEach(clearTimeout);
  }, [showing, paused, round]);

  const tap = (i: number, at: number) => {
    strike(i, 0, true);
    // The next one to hit is marked, not the last.
    stand.setPicked(null);
    setShown(null);
    const foot = FEET[i]!;
    moves.current.you[foot] = performance.now();
    // Only the time between taps counts, so by when the fingers landed: the sound card's clock goes in jumps on a busy phone.
    const d = tapFoot(step.feet, beat, latest.current, foot, at);
    latest.current = d;
    // A tick for every other tap, from where your feet are: something to lean on, never something to chase.
    if (d.at % 2 === 1) audio.thing('knock', Math.max(0, beat * 2 - since(at) - (audio.wireless ?? 0)));
    if (d.slip && d.at < 2) setSlip(true);
    else if (d.at > 1) setSlip(false);
    if (!learned(step.feet, d)) return setDance(d);
    latest.current = STILL;
    setDance(STILL);
    setRemark({ ...THRILLED });
    if (round + 1 < stop.rounds.length) {
      play('pick');
      setRound(round + 1);
      setShown(0);
    } else {
      leave(['done', String(bpm)]);
      setRound(stop.rounds.length);
    }
  };
  const { says } = stop;
  const next = dance.at % step.feet.length;
  const line = slip ? says.oops! : quick ? says.after : round + 1 === stop.rounds.length ? says.full : round ? says.going : says.hello;
  return (
    <Stand
      {...stand}
      // While you are learning it, the shoe that is next.
      picked={shown === null && !quick && dance.at < step.feet.length ? FEET.indexOf(step.feet[next] as Foot) : null}
      props={props}
      drums
      used={() => false}
      loop={null}
      done={!!left}
      dance={moves}
      onPick={tap}
      line={line}
      action={{ label: shown === null ? 'Show me' : 'Watch…', onClick: shown === null ? () => ((latest.current = STILL), setDance(STILL), setSlip(false), setShown(0)) : undefined }}
    >
      <p className="shop-note" aria-live="off">
        {quick ? `${step.name}, ${bpm} beats a minute. Best ${best}` : `${step.name}, ${Math.floor(dance.at / step.feet.length) + 1} of ${ROUNDS} times round`}
      </p>
      <ol className="stop-bar feet" aria-label={`${step.name}: ${[...step.feet].map((f) => (f === 'L' ? 'left' : 'right')).join(', ')}`}>
        {[...step.feet].map((f, n) => (
          <li key={n} className={`${f} ${shown === null ? (n < next ? 'got' : n === next ? 'next' : '') : n === shown - 1 ? 'next' : ''}`} aria-hidden>
            {f}
          </li>
        ))}
      </ol>
    </Stand>
  );
}

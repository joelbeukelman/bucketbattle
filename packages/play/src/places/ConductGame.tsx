import { useEffect, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { ahead, along, bandOn, beatOn, conducted, RESTING, wanted, type Round, type Waltz } from './conduct';
import type { RoomPlan } from './plan';
import { since, Stand, THRILLED, useStand, type OnWall, type PlayProps } from './Stand';
import { DONE } from './stop';
import { useGame } from '../store';

const ASKS: Record<Round['to'], string> = { steady: 'Nice and even', faster: 'Faster, a little at a time', slower: 'Slower, till it’s nearly still' };
/** Where a speed goes on the card: slow at the left. */
const onScale = (pace: number) => Math.max(0, Math.min(1, Math.log(1.5 / pace) / Math.log(1.5 / 0.22))) * 100;

/** Band room: your hand goes down, out and up, and the band goes with it (conduct.ts). Tapping the three does the same. */
export function ConductGame({ stop, ...rest }: PlayProps<StopOf<'conduct'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const [round, setRound] = useState(left ? stop.rounds.length : 0);
  const [waltz, setWaltz] = useState(RESTING);
  const latest = useRef<Waltz>(RESTING);
  const [slip, setSlip] = useState(false);
  const chalk = useRef({ trail: [] as { x: number; y: number; at: number }[], next: 0 });
  const from = useRef<[number, number] | null>(null);
  /** Beats since you came in: the tune goes on through a slip. */
  const count = useRef(0);
  const ask = stop.rounds[round];

  /** The beat the band is about to play for wireless headphones, and the last it did. */
  const coming = useRef<ReturnType<typeof setTimeout>>();
  const played = useRef(-1);
  const paused = useGame((s) => s.paused);
  useEffect(() => () => clearTimeout(coming.current), [paused]);
  const band = (n: number) => {
    const { oom, toots } = bandOn(n);
    if (oom !== null) audio.thing('oom', 0, oom);
    for (const t of toots) audio.thing('toot', 0, t);
    played.current = n;
  };

  const beat = (mark: number, at: number) => {
    const w = beatOn(latest.current, mark, at);
    latest.current = w;
    strike(mark, 0, true);
    stand.setPicked(null);
    // Whatever it was about to play was for the speed before this beat.
    clearTimeout(coming.current);
    if (w.at) {
      // The band comes in on whatever beat you gave.
      while (count.current % 3 !== mark) count.current++;
      const n = count.current++;
      if (audio.wireless === null) band(n);
      else {
        // It comes in on your third beat, once it knows how fast you go.
        const next = ahead(w.pace, audio.wireless + since(at));
        if (next && n + next.beats > played.current) coming.current = setTimeout(() => band(n + next.beats), next.wait * 1000);
      }
    }
    chalk.current.next = w.at % 3;
    if (w.slip) setSlip(true);
    else if (w.at > 2) setSlip(false);
    if (!ask || !conducted(ask, w)) return setWaltz(w);
    // Straight on into the next one, from the beat and the speed you are at.
    latest.current = { ...w, at: mark + 1, from: 0 };
    setWaltz(latest.current);
    setRound(round + 1);
    setRemark({ ...THRILLED });
    if (round + 1 < stop.rounds.length) play('pick');
    else leave(DONE);
  };
  /** Through the next one, on the way from the last point to this one? */
  const reach = ([x, y]: [number, number], at: number, { pegs, cell }: RoomPlan) => {
    const [ax, ay] = from.current ?? [x, y];
    from.current = [x, y];
    const [mx, my] = pegs[latest.current.at % 3]!;
    const long = (x - ax) ** 2 + (y - ay) ** 2;
    const k = long ? Math.max(0, Math.min(1, ((mx - ax) * (x - ax) + (my - ay) * (y - ay)) / long)) : 1;
    if (Math.hypot(ax + (x - ax) * k - mx, ay + (y - ay) * k - my) < Math.min(...cell) * 0.4) beat(latest.current.at % 3, at);
    const { trail } = chalk.current;
    trail.push({ x, y, at });
    if (trail.length > 90) trail.splice(0, trail.length - 90);
  };
  const drag: OnWall = {
    start(p, at, i, plan) {
      from.current = null;
      chalk.current.trail = [];
      const next = latest.current.at % 3;
      // A hand may start anywhere; a tap in the middle of a waltz on the wrong one is a slip.
      if (i === next || (i !== null && latest.current.at && at - latest.current.last < 1.5)) beat(i, at);
      else reach(p, at, plan);
    },
    move: reach,
  };
  const { says } = stop;
  const bpm = waltz.pace ? Math.round(60 / waltz.pace) : 0;
  return (
    <Stand
      {...stand}
      picked={waltz.at ? null : 0}
      props={props}
      drums
      drag={drag}
      used={() => false}
      loop={null}
      done={!!left}
      show={{ chalk }}
      onPick={beat}
      line={slip ? says.oops! : !ask ? says.after : round + 1 === stop.rounds.length ? says.full : round ? says.going : says.hello}
      action={ask ? undefined : { label: 'From the top', onClick: () => ((latest.current = RESTING), setWaltz(RESTING), (chalk.current.next = 0), setRound(0)) }}
    >
      <p className="shop-note" aria-live="off">{ask ? `${round + 1} of ${stop.rounds.length}. ${ASKS[ask.to]}` : 'As fast or as slow as you like'}</p>
      <div className="stop-bar pips tempo" role="img" aria-label={bpm ? `${bpm} beats a minute` : 'Down, out, up'}>
        <b style={{ transform: `scaleX(${ask ? along(ask, waltz) : 0})` }} />
        {ask && ask.to !== 'steady' && waltz.from > 0 && <u style={{ left: `${onScale(wanted(ask.to, waltz.from))}%` }} />}
        {waltz.pace > 0 && <s style={{ left: `${onScale(waltz.pace)}%` }} />}
        <span>Slow</span>
        <span>{bpm || '–'}</span>
        <span>Fast</span>
      </div>
    </Stand>
  );
}

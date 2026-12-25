import { useEffect, useMemo, useRef, useState } from 'react';
import type { StopOf } from '@bb/schema';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { between, type RoomPlan } from './plan';
import { flip, pull, SHUT, strokes, TEETH, teeth, type Zip } from './scratch';
import { since, Stand, THRILLED, useStand, type OnWall, type PlayProps } from './Stand';
import { DONE, echo, loopOf, stepOf, type Tap } from './stop';

/** How far the pull goes, in the jacket's own metres. */
const LONG = 0.3;
/** How fast it runs by itself, in whole zips a second. */
const SWIFT = 9;
const near = ({ pegs, cell: [w, h] }: RoomPlan) => between(pegs[0]![0] - w * 0.6, pegs[0]![0] + w * 0.6, pegs[0]![1] - h * 0.56, pegs[0]![1] + h * 0.6);

/** Second Wind: a zip you play like a record, down and up (scratch.ts). Hear her do it, do it back, and then it is yours to play with. */
export function ScratchGame({ stop, ...rest }: PlayProps<StopOf<'scratch'>>) {
  const props = { stop, ...rest };
  const { left, strike, leave, setRemark, ...stand } = useStand(props);
  const paused = useGame((s) => s.paused);
  const zipper = stop.things[0]!;
  const [round, setRound] = useState(left ? stop.calls.length : 0);
  /** `call`: she is playing. `yours`: your turn. */
  const [turn, setTurn] = useState<'idle' | 'call' | 'yours'>('idle');
  const [slip, setSlip] = useState(false);
  const [at, setAt] = useState(0);
  const taps = useRef<Tap[]>([]);
  const call = stop.calls[round];
  // Once it is yours, the others keep time under you.
  const loop = useMemo(() => (call ? null : loopOf({ ...stop, calls: [[]] }, DONE)), [!call]);
  const held = useRef({ pull: { [zipper.id]: 0 } as Record<string, number> });
  const zip = useRef<Zip>(SHUT);
  /** The zip moves without a sound: hers is played by itself (`sing`), and your own would come late through wireless headphones. */
  const quiet = useRef(false);
  quiet.current = turn === 'call' || (turn === 'yours' && audio.wireless !== null);
  const hand = useRef<{ y: number; z: number; moved: boolean; at: number } | null>(null);

  // The pull goes where your hand is, or runs there by itself; every tooth it passes clicks, higher up the higher it is.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const was = held.current.pull[zipper.id]!;
      const z = hand.current?.moved ? zip.current.z : was + Math.sign(zip.current.z - was) * Math.min(Math.abs(zip.current.z - was), dt * SWIFT);
      held.current.pull[zipper.id] = z;
      if (quiet.current) return;
      for (let n = Math.min(3, teeth(was, z)); n > 0; n--) audio.thing('tooth', (n - 1) * 0.006, 7 - z * 12);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);

  const run = (time: number) => {
    zip.current = flip(zip.current, time);
    if (!quiet.current) audio.thing(zipper.sound, 0, zip.current.way > 0 ? 0 : 5);
  };
  /** The sound of a whole stroke, down or up, with every tooth where the pull passes it. */
  const sing = (down: boolean) => {
    audio.thing(zipper.sound, 0, down ? 0 : 5);
    for (let n = 1; n <= TEETH; n++) audio.thing('tooth', n / TEETH / SWIFT, 7 - 12 * (down ? n / TEETH : 1 - n / TEETH));
  };
  useEffect(() => {
    if (turn !== 'call' || paused || !call) return;
    taps.current = [];
    setAt(0);
    zip.current = SHUT;
    hand.current = null;
    const wait = (step: number) => (0.7 + (step - call[0]!) * stepOf(stop)) * 1000;
    // All you see waits until wireless headphones have brought you the sound.
    const late = (audio.wireless ?? 0) * 1000;
    const timers = call.flatMap((step, n) => [
      setTimeout(() => sing(n % 2 === 0), wait(step)),
      setTimeout(() => (run(performance.now() / 1000), setAt(n + 1)), wait(step) + late),
    ]);
    timers.push(setTimeout(() => (setTurn('yours'), setAt(0), (zip.current = SHUT)), wait(call.at(-1)! + 1.5) + late));
    return () => timers.forEach(clearTimeout);
  }, [turn, round, paused]);
  const again = (slipped: boolean) => {
    setSlip(slipped);
    setTurn('idle');
    setTimeout(() => setTurn('call'), 60);
  };
  const stroke = (time: number) => {
    if (turn !== 'yours' || !call) return;
    taps.current.push({ id: 'zip', at: time });
    const said = echo(strokes(call), stepOf(stop), taps.current);
    setAt(taps.current.length);
    if (said === 'more') return;
    if (said === 'no') return setRemark({ mood: 'happy' }), again(true);
    setSlip(false);
    setAt(0);
    setRound(round + 1);
    if (round + 1 === stop.calls.length) {
      setTurn('idle');
      leave(DONE);
    } else {
      play('pick');
      setRemark({ ...THRILLED });
      again(false);
    }
  };
  const tap = (i: number, time: number) => {
    if (turn === 'call') return;
    if (i) return void strike(i);
    run(time);
    stroke(time);
  };
  const drag: OnWall = {
    start([, y], time, i) {
      if (turn === 'call') return;
      if (i) return void strike(i);
      hand.current = { y, z: zip.current.z, moved: false, at: time };
      zip.current = { ...zip.current, left: time };
    },
    move([, y], time, { size = 1 }) {
      const h = hand.current;
      if (!h || turn === 'call') return;
      // Down is open.
      const z = zip.current.z + (h.y - y) / size / LONG;
      if (!h.moved && Math.abs(z - h.z) < 0.05) return void (zip.current = { ...zip.current, left: time });
      h.moved = true;
      h.y = y;
      const next = pull(zip.current, z, time);
      zip.current = next.zip;
      if (next.stroke !== null) stroke(next.stroke);
    },
    end() {
      const h = hand.current;
      hand.current = null;
      if (h && !h.moved && since(h.at) < 0.5) tap(0, h.at);
    },
  };
  const begun = turn !== 'idle' || round > 0;
  const { says } = stop;
  const close = !!call && begun;
  return (
    <Stand
      {...stand}
      picked={close ? null : stand.picked}
      props={props}
      drums
      drag={drag}
      only={close ? 0 : null}
      near={close ? near : undefined}
      held={held}
      used={() => false}
      loop={loop}
      done={!!left}
      onPick={tap}
      line={!call ? says.after : slip ? says.oops! : !begun ? says.hello : round + 1 === stop.calls.length ? says.full : says.going}
      action={!call ? { label: 'Once more', onClick: () => (setRound(0), setTurn('call')) } : { label: turn === 'call' ? 'Listen…' : !begun ? 'Play one' : 'Hear it again', onClick: turn === 'call' ? undefined : () => again(false) }}
    >
      {call ? (
        <div className={`stop-bar pips strokes ${turn}`} aria-hidden>
          {Array.from({ length: stop.steps }, (_, step) => {
            const n = call.indexOf(step);
            return n < 0 ? <i key={step} /> : <em key={step} className={n < at ? 'got' : ''}>{n % 2 ? '↑' : '↓'}</em>;
          })}
          <span>{turn === 'yours' ? 'Your turn' : `${round + 1} of ${stop.calls.length}`}</span>
        </div>
      ) : (
        <p className="shop-note">The zip is yours. Drag it down and up over the beat.</p>
      )}
    </Stand>
  );
}

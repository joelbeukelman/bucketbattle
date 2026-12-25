import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { stepAt } from '@bb/audio';
import { carrying, sticksOf } from '../career';
import { usePlay } from '../play-world';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { CornerRoom } from './CornerRoom';
import { planShelves } from './plan';
import { RoomStage, type Remark } from './RoomStage';
import { Shop } from './ShopFrame';
import { barOf, leaveBeat, loopOf, stopOf, type Bar } from './stop';
import type { RoomProps } from './Visit';

const STOP = stopOf('corner-store')!;
const plan = (w: number, h: number) => planShelves(STOP.things.length, w, h);

/** Fill the quiet with whatever is on the shelves (ADR-0015). The beat you leave plays at the door from then on. */
export function CornerStore({ place, onPurse, onLeave, onReady }: RoomProps) {
  const { player } = usePlay();
  const { gear, purse } = useGame(useShallow((s) => ({ gear: s.gear, purse: s.purse })));
  const [bar, setBar] = useState<Bar>(() => barOf(STOP, purse));
  /** The gap the next thing goes in. */
  const [gap, setGap] = useState(0);
  const [last, setLast] = useState<{ id: string } | null>(null);
  const picked = last && STOP.things.findIndex((t) => t.id === last.id);
  const [remark, setRemark] = useState<Remark | null>({ gesture: 'wave', mood: 'happy' });
  const you = useMemo(() => carrying(player, sticksOf(gear, purse)), [player, gear, purse.sticks]);
  const loop = useMemo(() => loopOf(STOP, bar), [bar]);
  const row = useRef<HTMLDivElement>(null);

  // No radio in here: that is the point.
  useEffect(() => {
    audio.holdRadio(true);
    return () => {
      audio.setLoopLevel(0);
      audio.holdRadio(false);
    };
  }, []);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      audio.setLoop(loop);
      audio.setLoopLevel(1);
      const now = stepAt(loop, audio.now()) % STOP.steps;
      [...row.current!.children].forEach((el, i) => el.classList.toggle('now', i === now));
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [loop]);

  const full = !bar.includes(null);
  const left = !!purse.stops[STOP.id];
  const playing = purse.stops[STOP.id]?.join() === bar.join();
  const put = (i: number) => {
    const thing = STOP.things[i]!;
    audio.thing(thing.sound);
    setLast({ id: thing.id });
    const next = bar.map((id, g) => (g === gap ? thing.id : id));
    setBar(next);
    // On to the next empty gap; once they are full, round and round.
    const empty = [1, 2, 3, 4].map((n) => (gap + n) % next.length).find((g) => next[g] === null);
    setGap(empty ?? (gap + 1) % next.length);
    const done = !next.includes(null);
    setRemark(done && !full ? { gesture: 'nod', mood: 'thrilled' } : { mood: 'happy' });
  };
  const leaveIt = () => {
    onPurse((p) => leaveBeat(p, STOP, bar));
    play(left ? 'pick' : 'prize');
    setRemark({ gesture: 'nod', mood: 'thrilled' });
  };

  return (
    <Shop
      label={place.label}
      wares={STOP.things.map(({ id, name, word }) => ({ id, name, yours: bar.includes(id), tag: word }))}
      picked={picked}
      onPick={put}
      room={(refs) => (
        <RoomStage {...refs} keeper={place.keeper} you={you} picked={picked} remark={remark} planFor={plan} onReady={onReady}>
          {(plan) => <CornerRoom plan={plan} stop={STOP} loop={loop} quiet={left} picked={last} />}
        </RoomStage>
      )}
      title={place.label}
      line={playing ? STOP.says.after : full ? STOP.says.full : bar.some(Boolean) ? STOP.says.going : STOP.says.hello}
      action={playing ? { label: 'Playing' } : !full ? undefined : { label: left ? 'Leave this one on' : 'Leave it on', onClick: leaveIt }}
      onLeave={onLeave}
    >
      <div className="stop-bar" role="group" aria-label="The beat" ref={row}>
        {loop.sounds.map((_, step) => {
          const g = STOP.gaps.indexOf(step);
          if (g < 0) return <i key={step} className={STOP.knock.includes(step) ? 'knock' : ''} />;
          const thing = STOP.things.find((t) => t.id === bar[g]);
          return (
            <button key={step} className={thing ? 'full' : ''} aria-pressed={g === gap} aria-label={`Gap ${g + 1}, ${thing ? thing.name : 'empty'}`} onClick={() => setGap(g)}>
              {thing?.word}
            </button>
          );
        })}
      </div>
    </Shop>
  );
}

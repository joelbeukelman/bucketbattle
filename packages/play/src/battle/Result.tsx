import { useEffect, useState } from 'react';
import { nextStar, starsFor, type BattleResult, type Stars as Count } from '@bb/battle';
import { fansOf, nextReward, opened, rankAt, RANKS, type Career, type Gear, type Reward } from '../career';
import { Stars } from '../hud/Stars';
import { play } from '../sound';
import { reducedMotion } from './transition';

const percent = (s: number) => `${Math.round(s * 100)}%`;
/** Never rounds up to a mark that wasn't reached. */
const matched = (s: number) => `${Math.floor(s * 100 + 1e-9)}%`;

/** What a win was worth, next to what you had. */
export interface Winnings {
  stars: Count;
  score: number;
  /** Best score in this battle before now; null the first time. */
  before: number | null;
  best: number;
  /** Fans before and after. */
  from: number;
  to: number;
}
export function winnings(id: string, { score }: BattleResult, now: Career & { won: ReadonlySet<string> }): Winnings {
  const had = now.won.has(id) ? (now.best[id] ?? 0) : null;
  const best = Math.max(score, had ?? 0);
  return { stars: starsFor(score), score, before: had, best, from: fansOf(now), to: fansOf({ won: new Set([...now.won, id]), best: { ...now.best, [id]: best } }) };
}

const STEP = 420;
/** Stars land, then the crowd arrives, then whatever it opened. */
export function WinReport({ w, gear, onGear }: { w: Winnings; gear: Gear; onGear?: (gear: Gear) => void }) {
  const [fans, setFans] = useState(w.from);
  const still = reducedMotion();
  const prizes = opened(w.from, w.to);
  const rank = rankAt(w.to) > rankAt(w.from) ? RANKS[rankAt(w.to)]! : null;
  useEffect(() => {
    const timers = Array.from({ length: w.stars }, (_, i) => setTimeout(() => play((['star1', 'star2', 'star3'] as const)[i]!), still ? 0 : 200 + i * STEP));
    let raf = 0;
    if (still || w.to === w.from) setFans(w.to);
    else
      timers.push(
        setTimeout(() => {
          const began = performance.now();
          const tick = (now: number) => {
            const k = Math.min(1, (now - began) / 900);
            setFans(Math.round(w.from + (w.to - w.from) * (1 - (1 - k) ** 3)));
            if (k < 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
          play('crowd');
        }, 200 + w.stars * STEP),
      );
    if (prizes.length) timers.push(setTimeout(() => play('prize'), still ? 300 : 1100 + w.stars * STEP));
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
    };
  }, [w]);

  const goal = nextStar(w.best);
  const next = nextReward(w.to);
  const last = [...opened(0, w.to)].at(-1)?.fans ?? 0;
  return (
    <>
      <Stars n={w.stars} pop />
      <p>
        {w.before !== null && w.before > w.score ? `You matched ${matched(w.score)} of the beat. Your best is ${matched(w.best)}.` : `You matched ${matched(w.score)} of the beat${w.before ? ', your best yet' : ''}.`}
        {goal ? ` ${starsFor(w.best) === 1 ? 'Two' : 'Three'} stars at ${percent(goal)}.` : w.stars === 3 ? ' That’s all three stars.' : ''}
      </p>
      <div className="fans">
        <p>
          <b>{fans} fans</b> {w.to > w.from ? <span className="gain">+{w.to - w.from}</span> : goal && <span>Win another star for more.</span>}
        </p>
        <div className="fans-bar" aria-hidden="true">
          <i style={{ transform: `scaleX(${next ? Math.max(0, (fans - last) / (next.fans - last)) : 1})` }} />
        </div>
        <p>{next ? `Next at ${next.fans}: ${next.name}` : 'You’ve opened everything there is.'}</p>
      </div>
      {rank && <p>You went from {RANKS[rankAt(w.from)]!.name.toLowerCase()} to {rank.name.toLowerCase()}.</p>}
      {prizes.map((r) => (
        <Prize key={r.id} reward={r} gear={gear} onGear={onGear} />
      ))}
    </>
  );
}

function Prize({ reward: { kind, id, name }, gear, onGear }: { reward: Reward; gear: Gear; onGear?: (gear: Gear) => void }) {
  const using = kind !== 'wear' && gear[kind] === id;
  return (
    <div className="prize">
      <p>
        <b>You won {name}</b>
        {kind === 'wear' && <br />}
        {kind === 'wear' && 'Find it under “Your look and drums” in the pause menu.'}
      </p>
      {kind !== 'wear' && onGear && (
        <button disabled={using} onClick={() => (play('pick'), onGear({ ...gear, [kind]: id }))}>
          {using ? 'In use' : 'Use now'}
        </button>
      )}
    </div>
  );
}

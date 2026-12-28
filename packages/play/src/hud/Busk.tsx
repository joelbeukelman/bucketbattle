import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { heldUp, type Pad } from '@bb/battle';
import { stepSeconds, streetGroove } from '@bb/audio';
import { usePlay, type PlacedEncounter } from '../play-world';
import { usePlayerDrums } from '../battle/BattleStage';
import { stageSpot } from '../battle/stage-layout';
import { beside, planWalk } from '../battle/walk';
import { busk, buskAt, cornerId, leanOf, onBeat, paying, planBusk, pleased, resetBusk, type BuskPlan } from '../busk';
import { feelOf, songFrom, songOf } from '../sets';
import { fansOf, rankAt } from '../career';
import { listenersAt, wakeOf } from '../scene/corner';
import { crowd } from '../scene/crowd';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { FansIcon, TipsIcon } from './icons';
import { PauseButton } from './Pause';

const KEYS: Record<string, Pad> = { f: 'low', arrowleft: 'low', j: 'high', arrowright: 'high' };
const PADS: [Pad, string, string][] = [['low', 'Low', 'F'], ['high', 'High', 'J']];
/** A phrase is counted this long after its last beat, so a late tap still belongs to it. */
const SETTLE = 0.12;

/**
 * Street performing on a corner of your own (ADR-0012, ADR-0022): no notes to read and nothing to lose. The street stays in view, the
 * musician keeps playing, and you drum along on two pads under your thumbs. A crowd that has tipped you since your last battle still
 * listens and cheers, but keeps its coins.
 */
export function Busk({ encounter, onTips }: { encounter: PlacedEncounter; /** Tips as they land. */ onTips: (tips: number) => void }) {
  const { encounters, world } = usePlay();
  const { kit, colors } = usePlayerDrums();
  /** Their own song to play along with (ADR-0023), or else the groove they play on the street. */
  const song = useMemo(() => songOf(encounter.character.id), [encounter]);
  const groove = useMemo(() => streetGroove(encounter.battle.lessons.at(-1)!), [encounter]);
  /** How close to the grid a tap must land is judged on their song's own feel. */
  const step = song ? 60 / song.bpm / feelOf(encounter.character.id) : stepSeconds(groove);
  const [listeners] = useState(() => {
    const { won, best } = useGame.getState();
    const corner = crowd.corners[encounters.indexOf(encounter)];
    return corner ? listenersAt(corner, wakeOf(encounter, world.tiers.length, won), rankAt(fansOf({ won, best })), stageSpot(encounter)) : 0;
  });
  /** This crowd hasn't tipped you since your last battle. */
  const [fresh] = useState(() => !useGame.getState().purse.busked.includes(cornerId(encounter.id)));
  const [plan, setPlan] = useState<BuskPlan | null>(null);
  /** Beats until you come in, 0 once you have. */
  const [count, setCount] = useState<number | null>(null);
  /** Who paid, phrase by phrase. */
  const [paid, setPaid] = useState<number[]>([]);
  const hits = useRef<number[]>([]);
  const pads = useRef<Record<Pad, HTMLButtonElement | null>>({ low: null, high: null });
  const tips = paid.reduce((a, b) => a + b, 0);
  const done = useRef(onTips);
  done.current = onTips;

  useEffect(() => {
    resetBusk();
    planWalk(encounter, true);
    audio.tune(kit);
    let plan: BuskPlan | null = null;
    let shown: number | null = null;
    const counted: number[] = [];
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const game = useGame.getState();
      // The menu is open, or the sound is still coming back from it.
      if (game.paused || !audio.steady) return;
      const now = audio.now();
      if (!plan) {
        if (!beside()) return;
        plan = song ? planBusk(song, now, song.steps / song.stepsPerBeat) : planBusk(groove, now);
        if (song) busk.song = songFrom(song, plan.start);
        setPlan(plan);
        useGame.setState({ busking: { id: encounter.id, on: true } });
      }
      const { start, phrase, phrases } = plan;
      const at = buskAt(plan, now);
      const left = at.part === 'count' ? at.left : 0;
      if (left !== shown) setCount((shown = left));
      const i = counted.length;
      const from = start + i * phrase;
      if (now < from + phrase + SETTLE) return;
      const mine = hits.current.filter((t) => t >= from - step / 2 && t < from + phrase - step / 2);
      const share = pleased(mine, hits.current, step, plan.beats);
      const n = paying(listeners, share);
      counted.push(n);
      setPaid([...counted]);
      if (n && fresh) {
        Object.assign(busk, { paid: n, times: busk.times + 1, cheer: n === listeners ? now + 1 : busk.cheer });
        play('tips');
        done.current(n);
      } else if (n === listeners) busk.cheer = now + 1;
      if (counted.length < phrases) return;
      cancelAnimationFrame(raf);
      // The last coins are still in the air, and there is a line to read.
      last = window.setTimeout(() => useGame.getState().setBusking(null), 2400);
    };
    let last = 0;
    raf = requestAnimationFrame(frame);
    // For tools: when the beats are, and who has paid.
    if (import.meta.env.DEV) (window as any).__bbBusk = { plan: () => plan, step, listeners, paid: counted, now: () => audio.now(), steady: () => audio.steady };
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(last);
      busk.song = null;
    };
  }, []);

  const strike = useCallback(
    (pad: Pad, stamp: number) => {
      if (!audio.steady) return;
      audio.strike(kit, pad);
      const now = audio.now();
      busk.hit[pad] = now;
      const time = now - heldUp(stamp);
      hits.current.push(time);
      const good = onBeat(time, step, leanOf(hits.current, step));
      pads.current[pad]?.animate(
        [
          { transform: 'scale(.93)', boxShadow: `0 0 0 0 rgba(255,250,236,${good ? 0.95 : 0.3})` },
          { transform: 'none', boxShadow: `0 0 0 ${good ? 16 : 6}px rgba(255,250,236,0)` },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    },
    [kit, step],
  );
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const pad = KEYS[e.key.toLowerCase()];
      if (!pad || e.repeat || useGame.getState().paused) return;
      e.preventDefault();
      strike(pad, e.timeStamp);
    };
    // Nobody comes back to a tab halfway through: it waits in the pause menu.
    const hide = () => document.hidden && useGame.getState().setPaused(true);
    window.addEventListener('keydown', down);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('keydown', down);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [strike]);

  const last = paid.at(-1);
  const over = !!plan && paid.length === plan.phrases;
  const say = !fresh
    ? over
      ? 'Nice set. Tips come back after your next battle'
      : last === undefined ? 'Just for fun: this crowd has tipped you' : last === listeners ? 'Everyone loves it' : last ? `${last} of ${listeners} are into it. Stay on the beat` : 'Tap with the beat'
    : over
    ? tips
      ? `You made ${tips} ${tips === 1 ? 'tip' : 'tips'}`
      : 'No tips this time. Try again'
    : last === undefined ? 'Play what you like, on the beat' : last === listeners ? 'Everyone paid' : last ? `${last} of ${listeners} paid. Stay on the beat` : 'Nobody paid. Tap with the beat';
  return (
    <div className="busk" style={{ '--low': colors.low, '--high': colors.high } as CSSProperties} role="group" aria-label={`Street performing with ${encounter.label}`}>
      <div className="hud-top">
        <PauseButton />
        <div className="busk-purse">
          <p role="img" aria-label={`${listeners} listening, ${tips} tips so far`}>
            <FansIcon />
            {listeners}
            <TipsIcon />
            {tips}
          </p>
          {plan && (
            <ol aria-hidden="true">
              {Array.from({ length: plan.phrases }, (_, i) => (
                <li key={i} className={i === paid.length && count === 0 ? 'now' : ''} style={{ '--paid': listeners ? (paid[i] ?? 0) / listeners : 0, '--long': `${plan.phrase}s` } as CSSProperties} />
              ))}
            </ol>
          )}
        </div>
      </div>
      <div className="busk-low">
        {count !== null && (
          <p className={`busk-say ${count || over ? 'ready' : ''}`} key={count ? 'ready' : say} role="status">
            {count ? (
              <>
                Get ready{count <= 4 && <span>{5 - count}</span>}
              </>
            ) : (
              say
            )}
          </p>
        )}
        {plan && !over &&
          PADS.map(([pad, name, key]) => (
            <button key={pad} ref={(el) => void (pads.current[pad] = el)} className={`busk-pad ${pad}`} onPointerDown={(e) => strike(pad, e.timeStamp)} onClick={(e) => e.detail === 0 && strike(pad, e.timeStamp)}>
              {name}
              <kbd>{key}</kbd>
            </button>
          ))}
      </div>
    </div>
  );
}

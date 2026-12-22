import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { battleResult, createDrums, partAt, planBattle, roundOfHit, scoreRound, STEPS_PER_BAR, type BattlePlan, type BattleResult, type Drums, type Hit, type Pad, type Part, type RoundScore } from '@bb/battle';
import type { PlacedEncounter } from '../play-world';
import { usePlay } from '../play-world';
import { useGame } from '../store';
import { BattleStage, restStrokes, type Performance } from './BattleStage';

const KEYS: Record<string, Pad> = { f: 'low', arrowleft: 'low', j: 'high', arrowright: 'high' };
const PADS: [Pad, string, string][] = [['low', 'Low', 'F'], ['high', 'High', 'J']];
const percent = (s: number) => `${Math.round(s * 100)}%`;

interface Run {
  drums: Drums;
  /** Audio-clock time the battle starts at. */
  zero: number;
  hits: Hit[];
}

/**
 * Drumming mode: they play a pattern, you play it back (BattleConfig → BattleResult, ARCHITECTURE §6).
 * The audio clock is the only clock: sound, notes, animation and scoring all read it.
 */
export function Battle({ encounter, onWin, onLeave, onNext }: { encounter: PlacedEncounter; onWin: (r: BattleResult) => void; onLeave: () => void; onNext?: () => void }) {
  const { world } = usePlay();
  const { battle, character, label, boss } = encounter;
  const plan = useMemo(() => planBattle(battle), [battle]);
  const [stage, setStage] = useState<'ready' | 'playing' | 'done'>('ready');
  const [at, setAt] = useState<{ round: number; part: Part }>({ round: 0, part: 'count' });
  const [scores, setScores] = useState<RoundScore[]>([]);
  const [live, setLive] = useState<RoundScore | null>(null);
  const [result, setResult] = useState<BattleResult | null>(null);
  const run = useRef<Run | null>(null);
  const show = useRef<Performance>({ them: restStrokes(), you: restStrokes(), turn: null });
  const head = useRef<HTMLDivElement>(null);
  const beat = useRef<HTMLSpanElement>(null);
  const pads = useRef<Partial<Record<Pad, HTMLButtonElement | null>>>({});
  const card = useRef<HTMLDivElement>(null);

  const stop = useCallback(() => {
    run.current?.drums.close();
    run.current = null;
    show.current = { them: restStrokes(), you: restStrokes(), turn: null };
  }, []);
  useEffect(() => stop, [stop]);
  useEffect(() => card.current?.querySelector('button')?.focus(), [stage]);

  const start = async () => {
    stop();
    const drums = createDrums(useGame.getState().muted);
    const mine: Run = { drums, zero: Infinity, hits: [] };
    run.current = mine;
    await drums.resume();
    // Left, or started again, while the audio was waking up.
    if (run.current !== mine) return drums.close();
    mine.zero = drums.now() + 0.4;
    setScores([]);
    setLive(null);
    setResult(null);
    setAt({ round: 0, part: 'count' });
    setStage('playing');
  };

  const strike = useCallback(
    (pad: Pad, stamp: number) => {
      const r = run.current;
      const el = pads.current[pad];
      el?.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1)' }], 140);
      if (!r || stage !== 'playing') return;
      r.drums.hit(world.playerInstrument.kind, pad);
      // Score when the finger landed, not when a busy frame got round to telling us.
      const late = Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000));
      const time = r.drums.now() - r.zero - late;
      r.hits.push({ pad, time });
      const i = roundOfHit(plan, time);
      if (i >= 0) setLive(scoreRound(plan, plan.rounds[i]!, r.hits.filter((h) => roundOfHit(plan, h.time) === i)));
    },
    [plan, stage, world.playerInstrument.kind],
  );

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onLeave();
      const pad = KEYS[e.key.toLowerCase()];
      if (!pad || e.repeat) return;
      e.preventDefault();
      strike(pad, e.timeStamp);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [strike, onLeave]);

  // Pausing the audio clock pauses everything.
  useEffect(() => {
    const onHide = () => void (document.hidden ? run.current?.drums.pause() : run.current?.drums.resume());
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  useEffect(() => {
    if (stage !== 'playing') return;
    const r = run.current!;
    const cues = soundCues(plan);
    let next = 0;
    let shown = '';
    let scored = 0;
    const totals: number[] = [];
    if (import.meta.env.DEV) (window as any).__bbBattle = { plan, now: () => r.drums.now() - r.zero };

    // Sound is queued slightly ahead on the audio clock, so a slow frame never makes the beat late.
    const queue = () => {
      const t = r.drums.now() - r.zero;
      while (next < cues.length && cues[next]!.time < t + 0.25) {
        const c = cues[next++]!;
        if (c.pad) r.drums.hit(character.instrument.kind, c.pad, r.zero + c.time);
        else r.drums.click(r.zero + c.time, c.accent);
      }
    };
    const timer = setInterval(queue, 40);

    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const t = r.drums.now() - r.zero;
      const { round, part } = partAt(plan, t);
      const now = plan.rounds[round]!;
      if (`${round}${part}` !== shown) {
        shown = `${round}${part}`;
        setAt({ round, part });
        if (part === 'call') setLive(null);
      }
      // A round is settled once its last note can no longer be hit.
      if (scored < plan.rounds.length && t > plan.rounds[scored]!.end + plan.window) {
        const i = scored++;
        const s = scoreRound(plan, plan.rounds[i]!, r.hits.filter((h) => roundOfHit(plan, h.time) === i));
        totals.push(s.score);
        setScores((all) => [...all, s]);
        if (scored === plan.rounds.length) {
          const res = battleResult(totals, battle.pass);
          setResult(res);
          setStage('done');
          if (res.won) onWin(res);
          return;
        }
      }
      const p = show.current;
      p.turn = part === 'call' ? 'them' : part === 'reply' ? 'you' : null;
      for (const pad of ['low', 'high'] as const) {
        let since = 9;
        let until = 9;
        for (const n of now.notes) {
          if (n.pad !== pad) continue;
          const d = t - now.call - n.time;
          if (d >= 0) since = Math.min(since, d);
          else until = Math.min(until, -d);
        }
        p.them[pad] = { since, until };
        const last = r.hits.filter((h) => h.pad === pad).at(-1);
        p.you[pad] = { since: last ? Math.max(0, t - last.time) : 9, until: 9 };
      }
      if (head.current) {
        const from = part === 'reply' ? now.reply : now.call;
        const k = part === 'count' ? 0 : (t - from) / (now.reply - now.call);
        head.current.style.left = `${Math.min(1, Math.max(0, k)) * 100}%`;
        head.current.style.opacity = part === 'count' ? '0' : '1';
      }
      if (beat.current) beat.current.textContent = String(Math.min(4, Math.max(1, Math.floor((t - now.start) / plan.beat) + 1)));
    };
    raf = requestAnimationFrame(frame);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(raf);
    };
    // onWin is only called once, at the end of this run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, plan]);

  // Close the audio once the last hit has rung out.
  useEffect(() => {
    const ended = run.current;
    if (stage !== 'done' || !ended) return;
    // A quick "Try again" may already have started a new run: leave that one alone.
    const t = setTimeout(() => run.current === ended && stop(), 600);
    return () => clearTimeout(t);
  }, [stage, stop]);

  const last = scores[scores.length - 1];
  return (
    <div className={`battle ${stage}`} role="dialog" aria-label={`Battle with ${label}`}>
      <div className="battle-stage">
        <BattleStage encounter={encounter} performance={show} />
        <div className="battle-top">
          <button className="battle-leave" onClick={onLeave}>
            Leave
          </button>
          <ol className="battle-rounds" aria-label="Rounds">
            {plan.rounds.map((_, i) => (
              <li key={i} className={scores[i] ? (scores[i]!.score >= battle.pass ? 'won' : 'lost') : i === at.round && stage === 'playing' ? 'now' : ''}>
                {scores[i] ? percent(scores[i]!.score) : i + 1}
              </li>
            ))}
          </ol>
        </div>
        {stage === 'playing' && (
          <p className={`battle-call ${at.part}`} aria-live="polite">
            {at.part === 'count' ? (
              <>
                {last ? (last.score >= battle.pass ? 'You took that one. ' : `${label} took that one. `) : 'Get ready. '}
                <span ref={beat} aria-hidden="true" />
              </>
            ) : at.part === 'call' ? (
              `Listen to ${label}`
            ) : at.part === 'reply' ? (
              'Your turn'
            ) : (
              'That’s it'
            )}
          </p>
        )}
        {stage !== 'playing' && (
          <div className="battle-card" ref={card}>
            {stage === 'ready' ? (
              <>
                <h2>{label}</h2>
                <p className="battle-kind">{boss ? `${character.genre}, boss` : character.genre}</p>
                <p>
                  {label} plays a beat, then you play it back. Win {Math.floor(plan.rounds.length / 2) + 1} of {plan.rounds.length} rounds.
                </p>
                <div className="battle-actions">
                  <button className="primary" onClick={() => void start()}>
                    Start
                  </button>
                </div>
              </>
            ) : (
              result && (
                <>
                  <h2>{result.won ? `You beat ${label}` : `${label} wins this time`}</h2>
                  <p>
                    You took {result.rounds} of {plan.rounds.length} rounds, matching {percent(result.score)} of the beat.
                  </p>
                  <div className="battle-actions">
                    {result.won ? (
                      <button className="primary" onClick={onNext ?? onLeave}>
                        {onNext ? 'Go to the next level' : 'Back to the street'}
                      </button>
                    ) : (
                      <button className="primary" onClick={() => void start()}>
                        Try again
                      </button>
                    )}
                    {(!result.won || onNext) && <button onClick={onLeave}>Back to the street</button>}
                  </div>
                </>
              )
            )}
          </div>
        )}
      </div>

      <div className="battle-deck">
        <Lane plan={plan} round={at.round} part={stage === 'playing' ? at.part : 'over'} score={live} head={head} />
        <div className="battle-pads">
          {PADS.map(([pad, name, key]) => (
            <button key={pad} ref={(el) => void (pads.current[pad] = el)} className={`battle-pad ${pad}`} onPointerDown={(e) => strike(pad, e.timeStamp)} onContextMenu={(e) => e.preventDefault()}>
              {name}
              <kbd>{key}</kbd>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The pattern as two rows of dots, high drum above low. It fills in as you play. */
function Lane({ plan, round, part, score, head }: { plan: BattlePlan; round: number; part: Part; score: RoundScore | null; head: React.RefObject<HTMLDivElement> }) {
  const { notes, bars } = plan.rounds[round]!;
  const steps = bars * STEPS_PER_BAR;
  // During the count-in the coming pattern stays hidden: you hear it first.
  const show = part === 'call' || part === 'reply';
  return (
    <div className={`battle-lane ${part}`} aria-hidden="true">
      {Array.from({ length: bars * 4 }, (_, i) => (
        <i key={i} className={i % 4 ? '' : 'bar'} style={{ left: `${(i / (bars * 4)) * 100}%` }} />
      ))}
      {show && notes.map((n, i) => <b key={`${round}-${i}`} className={`${n.pad} ${part === 'reply' ? (score?.marks[i] ?? 'miss') : 'heard'}`} style={{ left: `${(n.step / steps) * 100}%` }} />)}
      <div ref={head} className="battle-head" />
    </div>
  );
}

function soundCues(plan: BattlePlan): { time: number; pad?: Pad; accent: boolean }[] {
  const cues: { time: number; pad?: Pad; accent: boolean }[] = [];
  for (const r of plan.rounds) {
    // A click on every beat keeps your place while you answer.
    const beats = Math.round((r.end - r.start) / plan.beat);
    for (let i = 0; i < beats; i++) {
      const time = r.start + i * plan.beat;
      if (time < r.call - 1e-6 || time >= r.reply - 1e-6) cues.push({ time, accent: i % 4 === 0 });
    }
    for (const n of r.notes) cues.push({ time: r.call + n.time, pad: n.pad, accent: false });
  }
  return cues.sort((a, b) => a.time - b.time);
}

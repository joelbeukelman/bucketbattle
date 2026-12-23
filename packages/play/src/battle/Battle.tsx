import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { battleResult, createDrums, partAt, planBattle, roundOfHit, scoreRound, STEPS_PER_BAR, type BattlePlan, type BattleResult, type Drums, type Hit, type Mark, type Pad, type Part, type RoundScore } from '@bb/battle';
import type { PlacedEncounter } from '../play-world';
import { usePlay } from '../play-world';
import { useGame } from '../store';
import { BattleStage, restStrokes, type Performance } from './BattleStage';
import { noTaps } from './Kit';
import { povLayout, restPoint, tapArea, tapPoint } from './pov-layout';
import { cut, flyToPov, useCut } from './transition';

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
 * Face to face, then through your own eyes: they play a pattern, you play it back on the drums in front of you
 * (BattleConfig → BattleResult, ARCHITECTURE §6; the camera moves are in transition.ts).
 * The audio clock is the only clock: sound, notes, animation and scoring all read it.
 */
export function Battle({ encounter, onWin, onLeave, onNext }: { encounter: PlacedEncounter; onWin: (r: BattleResult) => void; onLeave: () => void; onNext?: () => void }) {
  const { world } = usePlay();
  const { battle, character, label, boss } = encounter;
  const plan = useMemo(() => planBattle(battle), [battle]);
  const [stage, setStage] = useState<'ready' | 'entering' | 'playing' | 'done'>('ready');
  const [at, setAt] = useState<{ round: number; part: Part }>({ round: 0, part: 'count' });
  const [scores, setScores] = useState<RoundScore[]>([]);
  const [live, setLive] = useState<RoundScore | null>(null);
  const [result, setResult] = useState<BattleResult | null>(null);
  /** Sound is awake: the beat can start as soon as the camera arrives. */
  const [awake, setAwake] = useState(false);
  const { view, leaving } = useCut();
  const run = useRef<Run | null>(null);
  const show = useRef<Performance>({ them: restStrokes(), you: restStrokes(), turn: null });
  const head = useRef<HTMLDivElement>(null);
  const beat = useRef<HTMLSpanElement>(null);
  const taps = useRef(noTaps());
  const root = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  // The drums' tap areas follow the shape of the game's own box (the studio also runs it in a phone-sized frame).
  const [aspect, setAspect] = useState(1.6);
  const layout = useMemo(() => povLayout(aspect), [aspect]);
  useLayoutEffect(() => {
    const el = root.current!;
    const measure = () => el.clientHeight && setAspect(el.clientWidth / el.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    cut.cover = cover.current;
    return () => {
      ro.disconnect();
      cut.cover = null;
    };
  }, []);
  const card = useRef<HTMLDivElement>(null);

  const stop = useCallback(() => {
    run.current?.drums.close();
    run.current = null;
    show.current = { them: restStrokes(), you: restStrokes(), turn: null };
  }, []);
  useEffect(() => stop, [stop]);
  // Walking away ends the battle at once; only the camera still has to get home.
  useEffect(() => {
    if (!leaving) return;
    stop();
    setStage('ready');
  }, [leaving, stop]);
  const asking = view === 'face' && (stage === 'ready' || stage === 'done');
  useEffect(() => {
    if (asking) card.current?.querySelector('button')?.focus();
  }, [asking]);

  const start = async () => {
    stop();
    const drums = createDrums(useGame.getState().muted);
    const mine: Run = { drums, zero: Infinity, hits: [] };
    run.current = mine;
    setAwake(false);
    setScores([]);
    setLive(null);
    setResult(null);
    setAt({ round: 0, part: 'count' });
    setStage('entering');
    flyToPov(true);
    useGame.getState().reach('challenged');
    await Promise.all([drums.resume(), drums.load(world.playerInstrument.kind, character.instrument.kind)]);
    // Left, or started again, while the audio was waking up.
    if (run.current !== mine) return drums.close();
    setAwake(true);
  };

  useEffect(() => {
    const r = run.current;
    if (stage !== 'entering' || view !== 'pov' || !awake || !r) return;
    r.zero = r.drums.now() + 0.3;
    setStage('playing');
  }, [stage, view, awake]);

  const strike = useCallback(
    (pad: Pad, stamp: number, where: [number, number] = restPoint(pad)) => {
      const r = run.current;
      const tap = { time: performance.now(), at: where, mark: null as Mark | null };
      taps.current[pad] = tap;
      if (!r || stage !== 'playing') return;
      r.drums.hit(world.playerInstrument.kind, pad);
      // Score when the finger landed, not when a busy frame got round to telling us.
      const late = Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000));
      const time = r.drums.now() - r.zero - late;
      const i = roundOfHit(plan, time);
      const inRound = () => scoreRound(plan, plan.rounds[i]!, r.hits.filter((h) => roundOfHit(plan, h.time) === i));
      const before = i >= 0 ? inRound().marks : [];
      r.hits.push({ pad, time });
      if (i < 0) return;
      const score = inRound();
      // The ripple on the drum says how well it matched.
      tap.mark = score.marks.find((m, n) => m !== 'miss' && before[n] === 'miss') ?? null;
      setLive(score);
    },
    [plan, stage, world.playerInstrument.kind],
  );

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onLeave();
      if (asking && e.key.toLowerCase() === 'e' && !e.repeat) return card.current?.querySelector('button')?.click();
      const pad = KEYS[e.key.toLowerCase()];
      if (!pad || e.repeat || useCut.getState().view !== 'pov') return;
      e.preventDefault();
      strike(pad, e.timeStamp);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [strike, onLeave, asking]);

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

  // Let the last hit land, then step back beside them for the result.
  useEffect(() => {
    if (stage !== 'done') return;
    const t = setTimeout(() => flyToPov(false), 500);
    return () => clearTimeout(t);
  }, [stage]);

  // Close the audio once the last hit has rung out.
  useEffect(() => {
    const ended = run.current;
    if (stage !== 'done' || !ended) return;
    // A quick "Try again" may already have started a new run: leave that one alone.
    const t = setTimeout(() => run.current === ended && stop(), 600);
    return () => clearTimeout(t);
  }, [stage, stop]);

  const last = scores[scores.length - 1];
  const drumming = view === 'pov' && stage === 'playing';
  const onDrum = (pad: Pad, e: React.PointerEvent) => {
    const box = root.current!.getBoundingClientRect();
    strike(pad, e.timeStamp, tapPoint(layout, pad, e.clientX - box.left, e.clientY - box.top, box.width, box.height));
  };
  return (
    <div className={`battle ${stage} ${leaving ? 'leaving' : ''}`} ref={root} role="dialog" aria-label={`Battle with ${label}`}>
      <div className="battle-stage" ref={cover} style={{ opacity: 0 }}>
        <BattleStage encounter={encounter} performance={show} taps={taps} />
      </div>

      <div className={`battle-drums ${view === 'pov' ? 'on' : ''}`}>
        {PADS.map(([pad, name, key]) => {
          const { left, top, width, height, cx, cy } = tapArea(layout, pad, aspect);
          return (
            <button key={pad} className="battle-drum" disabled={view !== 'pov'} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }} onPointerDown={(e) => onDrum(pad, e)} onContextMenu={(e) => e.preventDefault()} aria-label={`${name} drum`}>
              <span style={{ left: `${cx}%`, top: `${cy}%` }}>
                {name}
                <kbd>{key}</kbd>
              </span>
            </button>
          );
        })}
      </div>
      <div className={`battle-deck ${drumming ? 'on' : ''}`}>
        <Lane plan={plan} round={at.round} part={stage === 'playing' ? at.part : 'over'} score={live} head={head} />
      </div>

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
        <div className="battle-say">
          <p key={at.part} className={`battle-call ${at.part}`} aria-live="polite">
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
          {at.part === 'reply' && <p className="battle-hint">Tap the drumheads to play</p>}
        </div>
      )}
      {asking && (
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
                  Battle
                </button>
                <button onClick={onLeave}>Not now</button>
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

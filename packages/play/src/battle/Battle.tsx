import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { winsNeeded, battleResult, battleTrack, createDrums, FAR_AHEAD, heldUp, hitsOf, lagOf, LOUD, loudnessOf, partAt, planBattle, planPractice, playersOf, playTrack, roundOfHit, scoreRound, settled, SPIRITED, type LessonRound, type BattleResult, type Drums, type Hit, type Mark, type Pad, type Part, type RoundScore, type TrackPlayer } from '@bb/battle';
import type { PlacedEncounter } from '../play-world';
import { usePlay } from '../play-world';
import { useGame } from '../store';
import { play } from '../sound';
import { waitFor } from '../wireless';
import { atRest, BattleStage, usePlayerDrums, type Performance } from './BattleStage';
import { starsOf, type Gear } from '../career';
import { Stars } from '../hud/Stars';
import { winnings, WinReport, type Winnings } from './Result';
import { noTaps } from './Kit';
import { povLayout, restPoint, tapArea, tapPoint } from './pov-layout';
import { cut, flyToPov, useCut } from './transition';
import { PauseButton } from '../hud/Pause';

const KEYS: Record<string, Pad> = { f: 'low', arrowleft: 'low', j: 'high', arrowright: 'high' };
const PADS: [Pad, string, string][] = [['low', 'Low', 'F'], ['high', 'High', 'J']];
const percent = (s: number) => `${Math.round(s * 100)}%`;

const newSeed = () => Math.floor(Math.random() * 1e9);

/** How far off this player's taps sit on this phone (see `lagOf`). Kept from battle to battle. */
let lag = 0;
/** The delay of the wireless headphones that `lag` came on top of. */
let lagWith: number | null = null;

interface Run {
  drums: Drums;
  /** What they play, once it has begun. Its clock is the battle's. */
  player: TrackPlayer | null;
  hits: Hit[];
}

export interface BattleProps {
  encounter: PlacedEncounter;
  /** `id` is the battle's: it may be one from an earlier tier. */
  onWin: (id: string, r: BattleResult) => void;
  /** A battle was played to its end, won or lost. */
  onFinish: () => void;
  onGear: (gear: Gear) => void;
  onLeave: () => void;
  onNext?: () => void;
  /** This win opens the next tier. */
  newLessons?: boolean;
  /** Everyone here is beaten and there is nowhere to go yet: what the next level asks for. */
  end?: { stars: number; needed: number };
}
/**
 * Face to face, then through your own eyes: they play a lesson, you play it back on the drums in front of you, first slowly and then
 * over their band (Setlist → BattleResult, ARCHITECTURE §6; the camera moves are in transition.ts).
 * The audio clock is the only clock: sound, notes, animation and scoring all read it.
 */
export function Battle({ encounter, onWin, onFinish, onGear, onLeave, onNext, newLessons = false, end }: BattleProps) {
  const { encounters } = usePlay();
  const { character, label, boss, songs } = encounter;
  const { kit, colors } = usePlayerDrums();
  const progress = useGame();
  /** Battles still to win before their newest one opens (bosses). */
  const [needed] = useState(() => winsNeeded(encounters, encounter, progress.won));
  const [song, setSong] = useState(needed ? songs.length - 2 : songs.length - 1);
  const { id, battle } = songs[song]!;
  /** The lesson being practised slowly, instead of a battle. */
  const [drill, setDrill] = useState<number | null>(null);
  const [won, setWon] = useState<Winnings | null>(null);
  /** Every battle is played to new phrases (ADR-0016); practice stays as written. */
  const [seed, setSeed] = useState(newSeed);
  const plan = useMemo(() => (drill === null ? planBattle(battle.lessons, battle.tier, seed) : planPractice(battle.lessons, battle.tier, drill)), [battle, drill, seed]);
  const track = useMemo(() => battleTrack(plan, battle.backings), [plan, battle]);
  const [stage, setStage] = useState<'ready' | 'entering' | 'playing' | 'done'>('ready');
  const [at, setAt] = useState<{ round: number; part: Part }>({ round: 0, part: 'count' });
  const [scores, setScores] = useState<RoundScore[]>([]);
  const [live, setLive] = useState<RoundScore | null>(null);
  const [result, setResult] = useState<BattleResult | null>(null);
  /** Sound is awake: the beat can start as soon as the camera arrives. */
  const [awake, setAwake] = useState(false);
  const { view, leaving } = useCut();
  const run = useRef<Run | null>(null);
  const show = useRef<Performance>(atRest());
  /** The timeline's strip of notes, moved along with the sound. */
  const strip = useRef<HTMLDivElement>(null);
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
    run.current?.player?.stop();
    run.current?.drums.close();
    run.current = null;
    show.current = { ...atRest(), winner: show.current.winner };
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
    if (asking) card.current?.querySelector<HTMLElement>('.primary')?.focus();
  }, [asking]);

  const start = async (practise: number | null = null) => {
    stop();
    show.current = atRest();
    const drums = createDrums(useGame.getState().muted, waitFor(useGame.getState()));
    const mine: Run = { drums, player: null, hits: [] };
    run.current = mine;
    setAwake(false);
    setScores([]);
    setLive(null);
    setResult(null);
    setWon(null);
    setDrill(practise);
    if (practise === null) setSeed(newSeed());
    setAt({ round: 0, part: 'count' });
    setStage('entering');
    flyToPov(true);
    useGame.getState().reach('challenged');
    // The band plays from the very first count-in, so it has to be here before the beat starts (it loads while the camera flies in).
    await Promise.all([drums.resume(), drums.load(kit, character.instrument.kind), drums.loadBand(playersOf(track))]);
    // Left, or started again, while the audio was waking up.
    if (run.current !== mine) return drums.close();
    setAwake(true);
  };

  useEffect(() => {
    const r = run.current;
    if (stage !== 'entering' || view !== 'pov' || !awake || !r) return;
    r.player = playTrack(r.drums, character.instrument.kind, track, FAR_AHEAD);
    setStage('playing');
  }, [stage, view, awake, track, character.instrument.kind]);

  const strike = useCallback(
    (pad: Pad, stamp: number, where: [number, number] = restPoint(pad)) => {
      const r = run.current;
      const tap = { time: performance.now(), at: where, mark: null as Mark | null };
      taps.current[pad] = tap;
      if (!r?.player || stage !== 'playing') return;
      r.drums.tap(kit, pad);
      const time = r.player.time() - heldUp(stamp);
      const old = r.hits.slice();
      r.hits.push({ pad, time });
      lag = lagOf(plan, r.hits, lag);
      const i = roundOfHit(plan, time - lag);
      const inRound = (hits: Hit[]) => scoreRound(plan.rounds[i]!, hitsOf(plan, hits, i, lag));
      const before = i >= 0 ? inRound(old).marks : [];
      const { heard } = show.current;
      heard.count++;
      heard.mark = null;
      if (i < 0) return;
      const score = inRound(r.hits);
      // The ripple on the drum says how well it matched.
      tap.mark = score.marks.find((m, n) => m !== 'miss' && before[n] === 'miss') ?? null;
      heard.mark = tap.mark;
      // What lit up stays lit, also when a later tap tells us more about this player's lag.
      setLive((old) => ({ ...score, marks: score.marks.map((m, n) => (m === 'miss' ? (old?.marks[n] ?? m) : m)) }));
    },
    [plan, stage, kit],
  );

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (useGame.getState().paused) return;
      if (asking && e.key.toLowerCase() === 'e' && !e.repeat) return card.current?.querySelector('button')?.click();
      const pad = KEYS[e.key.toLowerCase()];
      if (!pad || e.repeat || useCut.getState().view !== 'pov') return;
      e.preventDefault();
      strike(pad, e.timeStamp);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [strike, onLeave, asking]);

  // Pausing the audio clock pauses everything. Nobody comes back to a tab mid-bar: it waits in the pause menu.
  const paused = useGame((s) => s.paused);
  const muted = useGame((s) => s.muted);
  useEffect(() => {
    if (!paused) return;
    run.current?.drums.pause();
    // Leaving from the menu closes the drums in the same breath.
    return () => void run.current?.drums.resume().catch(() => {});
  }, [paused]);
  useEffect(() => run.current?.drums.setMuted(muted), [muted]);
  // Headphones on or off, from the pause menu. The clock jumps by the difference; what you already played moves along.
  const wireless = useGame(waitFor);
  useEffect(() => {
    if (wireless !== lagWith) [lag, lagWith] = [0, wireless];
    const r = run.current;
    const was = r?.player?.time() ?? 0;
    r?.drums.setWireless(wireless);
    const jump = (r?.player?.time() ?? 0) - was;
    if (r && jump) r.hits = r.hits.map((h) => ({ ...h, time: h.time + jump }));
  }, [wireless]);
  useEffect(() => {
    const onHide = () => document.hidden && run.current && useGame.getState().setPaused(true);
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  useEffect(() => {
    if (stage !== 'playing') return;
    const r = run.current!;
    const time = r.player!.time;
    let shown = '';
    let scored = 0;
    const totals: number[] = [];
    const finish = (all: number[]) => {
      const res = battleResult(all, battle.pass);
      setResult(res);
      setStage('done');
      if (drill !== null) return;
      onFinish();
      show.current.winner = res.won ? 'you' : 'them';
      if (!res.won) return;
      setWon(winnings(id, res, useGame.getState()));
      onWin(id, res);
    };
    // `end` is for tools: decides the battle at once, every round at this score.
    const end = (score: number) => {
      scored = plan.rounds.length;
      setScores(plan.rounds.map(() => ({ marks: [], extra: 0, score })));
      finish(plan.rounds.map(() => score));
    };
    if (import.meta.env.DEV) (window as any).__bbBattle = { plan, now: time, end };

    let raf = 0;
    const frame = () => {
      if (scored === plan.rounds.length) return;
      raf = requestAnimationFrame(frame);
      const t = time();
      const { round, part } = partAt(plan, t);
      const now = plan.rounds[round]!;
      if (`${round}${part}` !== shown) {
        if (part === 'call') setLive(null);
        shown = `${round}${part}`;
        setAt({ round, part });
      }
      if (scored < plan.rounds.length && settled(plan.rounds[scored]!, t)) {
        const i = scored++;
        const s = scoreRound(plan.rounds[i]!, hitsOf(plan, r.hits, i, lag));
        totals.push(s.score);
        setScores((all) => [...all, s]);
        if (scored === plan.rounds.length) {
          finish(totals);
          return;
        }
      }
      const p = show.current;
      const flat = !now.notes.some((n) => n.accent);
      p.beats = (t - now.start) / now.beat;
      p.turn = part === 'call' ? 'them' : part === 'reply' ? 'you' : null;
      for (const pad of ['low', 'high'] as const) {
        let since = 9;
        let until = 9;
        let next = LOUD.plain;
        for (const n of now.notes) {
          if (n.pad !== pad) continue;
          const d = t - now.call - n.time;
          if (d >= 0) since = Math.min(since, d);
          else if (-d < until) [until, next] = [-d, flat && !n.grace ? SPIRITED : loudnessOf(n)];
        }
        p.them[pad] = { since, until, next };
        const last = r.hits.filter((h) => h.pad === pad).at(-1);
        p.you[pad] = { since: last ? Math.max(0, t - last.time) : 9, until: 9, next: LOUD.plain };
      }
      if (strip.current) strip.current.style.transform = `translateX(calc(var(--beat) * ${((now.call - t) / now.beat).toFixed(4)}))`;
      if (beat.current) beat.current.textContent = String(Math.min(4, Math.max(1, Math.floor((t - (part === 'ready' ? now.ready : now.start)) / now.beat) + 1)));
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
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

  /** The lesson of the round that went worst. */
  const weakest = plan.parts.find((p) => p.rounds.includes(plan.rounds[scores.reduce((low, s, i) => (s.score < scores[low]!.score ? i : low), 0)]!))?.lesson ?? 0;
  const stretch = plan.parts.find((p) => p.rounds.includes(plan.rounds[at.round]!))!;
  const drumming = view === 'pov' && stage === 'playing';
  const onDrum = (pad: Pad, e: React.PointerEvent) => {
    const box = root.current!.getBoundingClientRect();
    strike(pad, e.timeStamp, tapPoint(layout, pad, e.clientX - box.left, e.clientY - box.top, box.width, box.height));
  };
  return (
    <div className={`battle ${stage} ${leaving ? 'leaving' : ''}`} style={{ '--low': colors.low, '--high': colors.high } as React.CSSProperties} ref={root} role="dialog" aria-label={`Battle with ${label}`}>
      <div className="battle-stage" ref={cover} style={{ opacity: 0 }}>
        <BattleStage encounter={encounter} performance={show} taps={taps} asking={asking} />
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
        <Lane key={at.round} round={plan.rounds[at.round]!} part={stage === 'playing' ? at.part : 'over'} score={live} strip={strip} />
      </div>

      <div className="battle-top">
        <PauseButton />
        <ol className="battle-rounds" aria-label="Rounds">
          {plan.rounds.map((_, i) => {
            const s = scores[i];
            const won = s && s.score >= battle.pass;
            // Seven rounds have to fit a phone, so only the latest score is written out.
            return (
              <li key={i} className={s ? (won ? 'won' : 'lost') : i === at.round && stage === 'playing' ? 'now' : ''}>
                {!s ? i + 1 : i === scores.length - 1 ? percent(s.score) : <span role="img" aria-label={`Round ${i + 1} ${won ? 'won' : 'lost'}, ${percent(s.score)}`}>{won ? '✓' : '✕'}</span>}
              </li>
            );
          })}
        </ol>
      </div>
      {stage === 'playing' && (
        <div className="battle-say">
          <p key={at.part} className={`battle-call ${at.part}`} aria-live="polite">
            {at.part === 'count' ? (
              <>
                <strong>{battle.lessons[stretch.lesson]!.name}</strong>
                <small>
                  {stretch.slow ? 'Slow round' : 'Full speed'}
                  <span ref={beat} aria-hidden="true" />
                </small>
              </>
            ) : at.part === 'call' ? (
              `Listen to ${label}`
            ) : at.part === 'ready' ? (
              <>
                Get ready <span ref={beat} aria-hidden="true" />
              </>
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
              {songs.length > 1 ? (
                <div className="battle-songs" role="group" aria-label="Choose a battle">
                  {songs.map((s, i) => {
                    const closed = needed > 0 && i === songs.length - 1;
                    return (
                      <button key={s.id} aria-pressed={i === song} disabled={closed} onClick={() => (play('pick'), setSong(i))} aria-label={`Season ${s.tier}`}>
                        {closed ? `${needed} to go` : <Stars n={starsOf(s.id, progress)} />}
                        <span>Season {s.tier}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                progress.won.has(id) && <Stars n={starsOf(id, progress)} />
              )}
              <p>
                {boss && !encounter.retired && songs[song]!.tier === songs.at(-1)!.tier ? `${label} is this season's boss. ` : ''}
                {label} plays {list(battle.lessons.map((l) => l.name))}, then you play it back, with the band all the way through. The first round is slow. Win {Math.floor(plan.rounds.length / 2) + 1} of {plan.rounds.length} rounds.
              </p>
              <div className="battle-actions">
                <button className="primary" onClick={() => void start()}>
                  Battle
                </button>
                <button onClick={onLeave}>Not now</button>
              </div>
            </>
          ) : (
            result && (drill !== null ? (
              <>
                <h2>{result.score >= battle.pass ? 'You’ve got it' : 'Getting there'}</h2>
                <p>
                  You matched {percent(result.score)} of {battle.lessons[drill]!.name} at a slow pace. {result.score >= battle.pass ? `Now play it for ${label}.` : 'Go round again, or take it back into the battle.'}
                </p>
                <div className="battle-actions">
                  <button className="primary" onClick={() => void start(result.score >= battle.pass ? null : drill)}>
                    {result.score >= battle.pass ? 'Try the battle again' : 'Practise again'}
                  </button>
                  <button onClick={() => void start(result.score >= battle.pass ? drill : null)}>{result.score >= battle.pass ? 'Practise again' : 'Try the battle again'}</button>
                  <button onClick={onLeave}>Back to the street</button>
                </div>
              </>
            ) : (
              <>
                <h2>{result.won ? `You beat ${label}` : `${label} wins this time`}</h2>
                {won ? (
                  <WinReport w={won} gear={progress.gear} onGear={onGear} />
                ) : (
                  <p>
                    You took {result.rounds} of {plan.rounds.length} rounds and need {Math.floor(plan.rounds.length / 2) + 1}. {battle.lessons[weakest]!.name} gave you the most trouble: play it slowly first, or go again.
                  </p>
                )}
                {result.won && newLessons && <p>A new season starts: everyone has harder songs for you now.</p>}
                {result.won && end && <p>That’s every drummer here. {end.stars < end.needed ? `The next neighbourhood opens at ${end.needed} stars and you have ${end.stars}. Play your old battles again to win more.` : 'The next neighbourhood is still being built.'}</p>}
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
                  <button onClick={() => void start(result.won ? null : weakest)}>{result.won ? 'Play again' : 'Practise slowly'}</button>
                  {(!result.won || onNext) && <button onClick={onLeave}>Back to the street</button>}
                </div>
              </>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!);

/** Beats in view when the notes leave room for that many: two bars. */
const IN_VIEW = 8;
/** What two dots in a row need between their middles so they never touch, in px. A dot is 18. */
const APART = 25;
/** The same for one on each drum, which sit on different rows. */
const STAGGER = 13;

/** Px a beat needs to keep this round's notes apart. A flam's quiet tap belongs to its note, so it may sit close. */
function roomFor({ notes, beat }: LessonRound): number {
  const main = notes.filter((n) => !n.grace);
  let room = 0;
  main.forEach((n, i) => {
    for (const m of main.slice(i + 1)) if (m.time - n.time > 1e-6) room = Math.max(room, ((m.pad === n.pad ? APART : STAGGER) * beat) / (m.time - n.time));
  });
  return Math.ceil(room);
}

/**
 * The timeline: two rows of dots, high drum above low, that slide past a line which stands still. A dot sounds when it reaches the line.
 * One strip holds the whole round (their turn, the count-off, your turn), so your first note is seen coming. How fast it slides depends on how close the notes are.
 */
function Lane({ round, part, score, strip }: { round: LessonRound; part: Part; score: RoundScore | null; strip: React.RefObject<HTMLDivElement> }) {
  const { notes, beat, bars } = round;
  const room = useMemo(() => roomFor(round), [round]);
  const turn = bars * 4;
  const count = Math.round((round.reply - round.ready) / beat);
  const place = (beats: number) => ({ left: `calc(var(--beat) * ${beats.toFixed(4)})` });
  const row = (from: number, mark: (i: number) => string) => notes.map((n, i) => <b key={`${from}-${i}`} className={`${n.pad} ${n.grace ? 'grace' : ''} ${mark(i)}`} style={place(from + n.time / beat)} />);
  return (
    <div className={`battle-lane ${part}`} aria-hidden="true">
      <div className="battle-roll">
        <div ref={strip} className="battle-strip" style={{ '--beat': `max(${100 / IN_VIEW}cqw, ${room}px)` } as React.CSSProperties}>
          {Array.from({ length: turn * 2 + count + 1 }, (_, i) => {
            const counting = i >= turn && i < turn + count;
            const bar = i < turn ? i % 4 === 0 : !counting && (i - turn - count) % 4 === 0;
            return (
              <i key={i} className={counting ? 'count' : bar ? 'bar' : ''} style={place(i)}>
                {counting && i - turn + 1}
              </i>
            );
          })}
          {/* During the count-in the coming pattern stays hidden: you hear it first. */}
          {part !== 'count' && part !== 'over' && (
            <>
              {row(0, () => 'heard')}
              {row(turn + count, (i) => score?.marks[i] ?? 'miss')}
            </>
          )}
        </div>
      </div>
      <div className="battle-head" />
    </div>
  );
}

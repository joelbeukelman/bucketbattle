import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { battleResult, cycleHand, drift, hitsOf, lagOf, lessonProblems, lessonTrack, loopTrack, partAt, planLesson, regrid, scoreRound, settled, vary, withBeats, type Hit, type LessonPlan, type Mark, type Pad } from '@bb/battle';
import { LessonDef, rudimentBeats } from '@bb/schema';
import { Check, Section, Segmented, Select, Slider, TextField } from '@bb/ui';
import { DocActions } from '../shared/DocActions';
import { Editor } from '../shared/Editor';
import { backingFor, curriculum, rudimentNumber } from '../shared/data';
import { lessons } from '../shared/docs';
import { href } from '../shared/route';
import { AskClaude } from './AskClaude';
import { PlayIcon, teacherOf, tierName } from './Directory';
import { noteKey, Timeline } from './Timeline';
import { HeadphonesButton } from './Headphones';
import { usePlayback } from './usePlayback';

const KEYS: Record<string, Pad> = { f: 'low', arrowleft: 'low', j: 'high', arrowright: 'high' };
const PADS: [Pad, string, string][] = [['low', 'Left', 'F'], ['high', 'Right', 'J']];
const GRIDS: [string, string][] = [['2', 'Eighths'], ['3', 'Triplets'], ['4', 'Sixteenths'], ['6', 'Sextuplets'], ['8', 'Thirty-seconds']];
const PASS = 0.6;
const percent = (s: number) => `${Math.round(s * 100)}%`;
/** Typing belongs to the field; arrow keys belong to sliders and lists. */
const busyField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input:not([type="checkbox"]), textarea, select');

interface Turn {
  plan: LessonPlan;
  hits: Hit[];
  scores: number[];
  /** What the screen shows now, so frames only redraw when it changes. */
  shown: string;
  /** The phrase of the turn being played, with Battle phrases on. */
  pattern?: string;
}

export function LessonEditor({ id }: { id: string }) {
  const { def } = lessons.useDoc(id);
  const teacher = teacherOf(def.characterId);
  const tier = curriculum.tiers[def.tier]!;
  const kit = teacher.instrument.kind;
  const beats = tier.turn * 4;
  /** As in a battle (ADR-0016): every turn a phrase of its own, new each time you press a button. */
  const [phrases, setPhrases] = useState(false);
  const [seed, setSeed] = useState(1);
  const plan = useMemo(() => planLesson(def, tier, phrases ? seed : undefined), [def, tier, phrases, seed]);
  /** What the timeline shows: the lesson, or the phrase being heard. */
  const [shown, setShown] = useState<string | null>(null);
  const phrase = useMemo(() => (phrases ? vary(def, beats, 1, seed).pattern : null), [phrases, def, beats, seed]);
  const heard = phrases ? (shown ?? phrase) : null;
  /** What Listen loops. */
  const looped = phrase ? { ...def, pattern: phrase } : def;
  const problems = useMemo(() => lessonProblems(def, tier), [def, tier]);
  const [click, setClick] = useState(true);
  const [band, setBand] = useState(true);
  const backing = backingFor(def.song);
  const playedOver = band ? backing : undefined;
  const [say, setSay] = useState('');
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [scores, setScores] = useState<number[]>([]);
  const heads = useRef<(HTMLElement | null)[]>([]);
  const inView = useRef(-1);
  const turn = useRef<Turn | null>(null);
  const update = (fn: (l: LessonDef) => void) => lessons.update(id, fn);

  /** The playhead, `at` beats into the turn. Below zero hides it. */
  const moveHead = (at: number) =>
    heads.current.forEach((el, bar) => {
      if (!el) return;
      const k = at / 4 - bar;
      const here = at >= 0 && k >= 0 && k < 1;
      el.style.opacity = here ? '1' : '0';
      // On a phone a long turn doesn't fit: follow the bar being played.
      if (here && inView.current !== bar) {
        inView.current = bar;
        el.parentElement!.scrollIntoView({ block: 'nearest' });
      }
      el.style.left = `${k * 100}%`;
    });

  const inRound = (r: Turn, i: number) => hitsOf(r.plan, r.hits, i, lagOf(r.plan, r.hits));
  const frame = (t: number) => {
    const r = turn.current;
    if (!r) return moveHead((Math.max(0, t) / (60 / def.bpm)) % beats);
    if (import.meta.env.DEV) (window as any).__bbLesson.time = t;
    const { round, part } = partAt(r.plan, t);
    const now = r.plan.rounds[round]!;
    if (now.pattern && now.pattern !== r.pattern) setShown((r.pattern = now.pattern));
    moveHead(part === 'count' || part === 'ready' ? -1 : part === 'over' ? beats - 0.001 : (t - (part === 'call' ? now.call : now.reply)) / now.beat);
    if (r.scores.length < r.plan.rounds.length && settled(r.plan.rounds[r.scores.length]!, t)) {
      const i = r.scores.length;
      r.scores.push(scoreRound(r.plan.rounds[i]!, inRound(r, i)).score);
      setScores([...r.scores]);
    }
    if (t > r.plan.end) return finish(r);
    const found = part === 'reply' || part === 'over' ? scoreRound(now, inRound(r, round)).marks : [];
    const next: Record<string, Mark> = {};
    found.forEach((m, i) => {
      const n = now.notes[i]!;
      if (m !== 'miss' || t > now.reply + n.time + now.window) next[noteKey(n.step, n.pad, n.grace)] = m;
    });
    const count = Math.min(4, Math.max(1, Math.floor((t - (part === 'ready' ? now.ready : 0)) / now.beat) + 1));
    const words = part === 'count' || part === 'ready' ? `Get ready: ${count}` : part === 'call' ? `Listen to ${teacher.name}` : 'Your turn';
    const shown = words + JSON.stringify(next);
    if (shown === r.shown) return;
    r.shown = shown;
    setSay(words);
    setMarks(next);
  };
  const { playing, start, stop, hit, set } = usePlayback(frame);

  const rest = useCallback(() => {
    turn.current = null;
    heads.current.forEach((el) => el && (el.style.opacity = '0'));
    setSay('');
    setMarks({});
    setScores([]);
  }, []);
  const halt = useCallback(() => {
    stop();
    rest();
  }, [stop, rest]);
  const listen = useCallback(() => {
    rest();
    void start('listen', kit, loopTrack(looped, beats, click, playedOver));
  }, [rest, start, kit, looped, beats, click, playedOver]);
  const tryIt = () => {
    rest();
    turn.current = { plan, hits: [], scores: [], shown: '' };
    setShown(null);
    if (import.meta.env.DEV) (window as any).__bbLesson = { plan };
    void start('try', kit, lessonTrack(plan, click, playedOver));
  };
  function finish(r: Turn) {
    stop(true);
    turn.current = null;
    moveHead(-1);
    const { score, rounds, won } = battleResult(r.scores, PASS);
    const off = r.plan.rounds.flatMap((round, i) => drift(round, hitsOf(r.plan, r.hits, i, 0)) ?? []);
    const ms = off.length ? Math.round((off.reduce((a, b) => a + b, 0) / off.length) * 1000) : 0;
    setSay(`${won ? 'Passed' : 'Not yet'}: ${percent(score)}, ${rounds} of ${r.plan.rounds.length} turns.${Math.abs(ms) >= 15 ? ` You were about ${Math.abs(ms)} ms ${ms > 0 ? 'late' : 'early'}.` : ''}`);
  }

  // Edits are heard at once while listening. A try-out is scored against the lesson it started with, so it ends.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    if (turn.current) halt();
    else {
      set(loopTrack(looped, beats, click, playedOver));
      setMarks({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def, beats, phrase]);
  const swap = (withClick: boolean, over: typeof backing) => set(turn.current ? lessonTrack(turn.current.plan, withClick, over) : loopTrack(looped, beats, withClick, over));
  const togglePhrases = (on: boolean) => {
    halt();
    setShown(null);
    setPhrases(on);
  };
  const toggleClick = (on: boolean) => {
    setClick(on);
    swap(on, playedOver);
  };
  const toggleBand = (on: boolean) => {
    setBand(on);
    swap(click, on ? backing : undefined);
  };

  const strike = useCallback(
    (pad: Pad, stamp: number) => {
      const time = hit(kit, pad, stamp);
      if (time !== null) turn.current?.hits.push({ pad, time });
      const el = document.getElementById(`pad-${pad}`);
      el?.animate?.([{ filter: 'brightness(1.6)' }, { filter: 'none' }], 160);
    },
    [hit, kit],
  );
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || busyField(e.target)) return;
      // The keys are for whatever is open on top.
      if (document.querySelector('dialog[open]')) return;
      if (e.key === ' ' && !(e.target instanceof HTMLElement && e.target.closest('button, a, summary, input'))) {
        e.preventDefault();
        return playing ? halt() : listen();
      }
      const pad = KEYS[e.key.toLowerCase()];
      if (!pad) return;
      e.preventDefault();
      strike(pad, e.timeStamp);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [strike, playing, halt, listen]);

  const onStep = (step: number, hand: 'L' | 'R') => {
    const steps = def.pattern.split(' ');
    const next = cycleHand(steps[step]!, hand);
    if (steps.every((s, i) => (i === step ? next : s) === '-')) return setSay('A lesson needs at least one note.');
    steps[step] = next;
    update((l) => void (l.pattern = steps.join(' ')));
    if (!playing) {
      setSay('');
      if (next.includes(hand) || next.includes('B')) hit(kit, hand === 'L' ? 'low' : 'high');
    }
  };

  const n = rudimentNumber(id);
  const lengths = [1, 2, 4, 8].map((b) => [String(b), String(b)] as [string, string]);
  const course = lessons.useAll().filter((l) => l.characterId === def.characterId);
  return (
    <Editor
      notesLabel="Prompt and notes"
      edit={
        <>
          <Section title="Lesson">
            <TextField label="Name" value={def.name} maxLength={40} onChange={(v) => v && update((l) => void (l.name = v))} />
            <Slider label="Speed" min={50} max={180} format={(v) => `${v} bpm`} value={def.bpm} onChange={(v) => update((l) => void (l.bpm = v))} />
            <TextField label="What it feels like" value={def.feel} maxLength={200} onChange={(v) => update((l) => void (l.feel = v))} />
          </Section>
          <Section title="Pattern">
            <Select label="Grid" value={String(def.stepsPerBeat)} options={GRIDS} onChange={(v) => update((l) => void Object.assign(l, { stepsPerBeat: Number(v), pattern: regrid(l, Number(v) as LessonDef['stepsPerBeat']) }))} />
            <div className="field">
              <span>Beats before it repeats</span>
              <div>
                <Segmented label="Beats before it repeats" value={String(rudimentBeats(def))} options={lengths} onChange={(v) => shortened(def, Number(v)) && update((l) => void (l.pattern = withBeats(l, Number(v))))} />
              </div>
            </div>
            <PatternField key={def.pattern + def.stepsPerBeat} lesson={def} onChange={(pattern) => update((l) => void (l.pattern = pattern))} />
            <p className="note">In the grid, click a step to go from tap to accent to flam to rest. As text: R, L, B for both, - for a rest, &gt; for an accent, f for a flam.</p>
          </Section>
        </>
      }
      toolbar={
        <>
          <button type="button" className={`btn small ${playing === 'listen' ? 'on' : 'primary'}`} onClick={() => (playing === 'listen' ? halt() : listen())}>
            <PlayIcon on={playing === 'listen'} />
            {playing === 'listen' ? 'Stop' : 'Listen'}
          </button>
          <button type="button" className={`btn small ${playing === 'try' ? 'on' : ''}`} onClick={() => (playing === 'try' ? halt() : tryIt())}>
            {playing === 'try' ? 'Stop' : 'Play it back'}
          </button>
          <Check label="Click" checked={click} onChange={toggleClick} />
          {backing && <Check label="Backing" checked={band} onChange={toggleBand} />}
          <Check label="Battle phrases" checked={phrases} onChange={togglePhrases} />
          {phrases && (
            <button type="button" className="btn small" onClick={() => (halt(), setShown(null), setSeed((n) => n + 1))}>
              New phrases
            </button>
          )}
          <HeadphonesButton onOpen={halt} />
          <span className="stats">
            {def.bpm} bpm, {tier.turn} bar turns
          </span>
        </>
      }
      stage={
        <div className="lesson-stage">
          <div className="lesson-say">
            <p role="status">{say || def.feel}</p>
            {scores.length > 0 && (
              <ol aria-label="Turns">
                {scores.map((s, i) => (
                  <li key={i}>{percent(s)}</li>
                ))}
              </ol>
            )}
          </div>
          <div className="lesson-scroll">
            <Timeline lesson={heard ? { ...def, pattern: heard } : def} bars={tier.turn} marks={marks} heads={heads} onStep={heard ? () => setSay('Turn off Battle phrases to edit the pattern.') : onStep} />
          </div>
          <div className="lesson-pads">
            {PADS.map(([pad, name, key]) => (
              <button key={pad} id={`pad-${pad}`} type="button" className={pad} onPointerDown={(e) => strike(pad, e.timeStamp)} onContextMenu={(e) => e.preventDefault()} aria-label={`${name} drum`}>
                {name} <kbd>{key}</kbd>
              </button>
            ))}
          </div>
        </div>
      }
      notes={
        <>
          <AskClaude lesson={def} tier={tier} onChange={(next) => update((l) => void Object.assign(l, next))} />
          <DocActions docs={lessons} id={id} hint="Matches the files in assets/data/rudiments." />
          {problems.length > 0 && (
            <div className="note-block">
              <h2>Fix before it goes in the game</h2>
              {problems.map((p) => (
                <p className="problem" key={p}>
                  {p}
                </p>
              ))}
            </div>
          )}
          <div className="note-block">
            <h2>{teacher.name}’s course</h2>
            <ul className="lesson-list">
              {course.map((l) => (
                <li key={l.id}>
                  <a href={href('lessons', l.id)} aria-current={l.id === id ? 'page' : undefined}>
                    <span>{l.name}</span>
                    <small>{tierName(l.tier)}</small>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="note-block">
            <h2>About this one</h2>
            <p>
              {n ? `Number ${n} of the 40 standard rudiments. Its speed can change; a different pattern would become a new groove.` : 'A groove of our own, not one of the 40 standard rudiments.'} A tap counts within {Math.round(plan.rounds[0]!.window * 1000)} ms of
              its note.
            </p>
          </div>
        </>
      }
    />
  );
}

/** Cutting a pattern down must leave a note in it. */
const shortened = (l: LessonDef, beats: number) => /[RLB]/.test(withBeats(l, beats));

/** The pattern as text. Only complete, playable text reaches the lesson. */
function PatternField({ lesson, onChange }: { lesson: LessonDef; onChange: (pattern: string) => void }) {
  const [text, setText] = useState(lesson.pattern);
  const [wrong, setWrong] = useState('');
  const commit = () => {
    const pattern = text.trim().replace(/\s+/g, ' ');
    if (pattern === lesson.pattern) return setWrong('');
    const parsed = LessonDef.safeParse({ ...lesson, pattern });
    if (!parsed.success) return setWrong(`Not used: ${parsed.error.issues[0]!.message}.`);
    setWrong('');
    onChange(pattern);
  };
  return (
    <div className="field">
      <label htmlFor="pattern">As text</label>
      <textarea id="pattern" rows={3} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), commit())} />
      {wrong && (
        <span className="problem" role="alert">
          {wrong}
        </span>
      )}
    </div>
  );
}

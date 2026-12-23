import { useEffect, useId, useRef, useState } from 'react';
import { FLAM, lessonProblems, THUMB, type Tier } from '@bb/battle';
import { LessonDef, rudimentBeats } from '@bb/schema';
import { curriculum, rudimentNumber } from '../shared/data';
import { teacherOf, tierName } from './Directory';

/** The part of a published page's `claude.use("sample")` used here: ask Claude, on the viewer's own account. */
interface Sample {
  json: (input: string, options: { signal: AbortSignal; cache?: false; tools?: Tool[] }) => Promise<unknown>;
  limits: () => Promise<{ tools?: { maxCount: number } }>;
}
interface Tool {
  name: string;
  description: string;
  inputSchema: object;
  execute: (input: Record<string, unknown>) => unknown;
}
declare global {
  interface Window {
    claude?: { use?: (name: 'sample') => Promise<Sample | null> };
  }
}

const SORRY: Record<string, string> = {
  rate_limited: 'Claude is busy, or your usage limit is reached. Try again in a while.',
  session_expired: 'Sign in to Claude again, then ask once more.',
  refused: 'Claude won’t answer that one. Try putting it another way.',
  invalid_json: 'Claude’s answer came back garbled. Ask again.',
};
const GONE = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];

const draftKey = (id: string) => `bb-lesson-ask-${id}`;
const remembered = (id: string) => {
  try {
    return localStorage.getItem(draftKey(id)) ?? '';
  } catch {
    return '';
  }
};

/** Merges an answer into the lesson. Throws, in words, when the result can't be played. */
function applied(lesson: LessonDef, tier: Tier, answer: Record<string, unknown>): LessonDef {
  const pick = (key: 'name' | 'stepsPerBeat' | 'pattern' | 'bpm' | 'feel') => answer[key] ?? lesson[key];
  const parsed = LessonDef.safeParse({ ...lesson, name: pick('name'), stepsPerBeat: pick('stepsPerBeat'), pattern: String(pick('pattern')).trim().replace(/\s+/g, ' '), bpm: pick('bpm'), feel: pick('feel') });
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join('; '));
  const problems = lessonProblems(parsed.data, tier);
  if (problems.length) throw new Error(problems.join(' '));
  return parsed.data;
}

const shown = ({ name, stepsPerBeat, pattern, bpm, feel }: LessonDef) => JSON.stringify({ name, stepsPerBeat, pattern, bpm, feel });

function prompt(lesson: LessonDef, tier: Tier, ask: string) {
  const teacher = teacherOf(lesson.characterId);
  const course = curriculum.courses.find((c) => c.characterId === lesson.characterId)!;
  return `You edit drum lessons for Bucket Battle, a rhythm game played with two thumbs on two drums.
Change the lesson below as asked, and change nothing that wasn't asked for.

How a lesson is written:
- "pattern" is steps separated by single spaces: R right hand, L left hand, B both hands together, - rest.
- ">" before a hand is an accent (>R, >B). "f" is a flam, a quiet tap by the other hand ${FLAM * 1000} ms before (fR, >fL). B has no flam.
- "stepsPerBeat" is 2 (eighths), 3 (triplets), 4 (sixteenths), 6 (sextuplets) or 8 (thirty-seconds).
- The pattern repeats. Its number of steps divided by stepsPerBeat is its length in beats: 1, 2, 4 or 8${tier.turn > 2 ? ' or 16' : ''}.
- "bpm" is 50 to 180. One hand never taps twice within ${THUMB * 1000} ms, counting flams. No rolls, buzzes, drags or fast double strokes: thumbs can't play them.
- "feel" is one or two short, plain sentences to a beginner on what it feels like.

Teacher: ${teacher.name}, ${teacher.genre}. The course is ${course.focus.toLowerCase()}: ${course.about} This is ${tierName(lesson.tier).toLowerCase()} of ${curriculum.tiers.length - 1}; higher is harder.
Lesson now: ${shown(lesson)}

Asked for: ${ask}

Reply with only a JSON object with name, stepsPerBeat, pattern, bpm, feel and "why": one short sentence on what you changed.`;
}

/** For when this page can't reach Claude itself: everything a chat about the repo needs. */
const request = (lesson: LessonDef, ask: string) => `In Bucket Battle, change the lesson "${lesson.name}" (${teacherOf(lesson.characterId).name}, ${tierName(lesson.tier).toLowerCase()}): ${ask}

It is now: ${shown(lesson)}
Its pattern is "${lesson.id}" in assets/data/rudiments/${rudimentNumber(lesson.id) ? 'pas-40.json (a standard rudiment, so a new pattern becomes a new groove)' : 'grooves.json'}, its tempo is in curriculum.json.`;

export function AskClaude({ lesson, tier, onChange }: { lesson: LessonDef; tier: Tier; onChange: (next: LessonDef) => void }) {
  const id = useId();
  const [sample, setSample] = useState<Sample | null>(null);
  const [ask, setAsk] = useState(() => remembered(lesson.id));
  const [status, setStatus] = useState('');
  const call = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    // `sample` is itself a function, so it must not be handed to setState as one.
    void window.claude?.use?.('sample').then((s) => !gone && setSample(() => s), () => {});
    return () => {
      gone = true;
      call.current?.abort();
    };
  }, []);

  const type = (text: string) => {
    setAsk(text);
    try {
      localStorage.setItem(draftKey(lesson.id), text);
    } catch {}
  };

  const send = async () => {
    if (!sample || !ask.trim()) return;
    const mine = new AbortController();
    call.current = mine;
    setBusy(true);
    setStatus('Claude is writing. This can take a minute.');
    const check: Tool = {
      name: 'check_lesson',
      description: 'Checks a pattern before you answer. Returns "ok" and its length in beats, or what is wrong with it.',
      inputSchema: { type: 'object', properties: { pattern: { type: 'string' }, stepsPerBeat: { type: 'number' }, bpm: { type: 'number' } }, required: ['pattern', 'stepsPerBeat', 'bpm'] },
      execute: (input) => `ok, ${rudimentBeats(applied(lesson, tier, input))} beats`,
    };
    try {
      const limits = await sample.limits().catch(() => null);
      const answer = (await sample.json(prompt(lesson, tier, ask.trim()), { signal: mine.signal, ...(limits?.tools ? { tools: [check] } : { cache: false as const }) })) as Record<string, unknown>;
      const next = applied(lesson, tier, answer);
      if (mine.signal.aborted) return;
      onChange(next);
      type('');
      setStatus(`${typeof answer.why === 'string' ? answer.why : 'Done.'} Press Listen to hear it; Undo takes it back.`);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'cancelled' || mine.signal.aborted) setStatus('');
      else if (code && GONE.includes(code)) {
        setSample(null);
        setStatus('This page can’t ask Claude here. Copy the request and paste it into the chat instead.');
      } else if (code) setStatus(SORRY[code] ?? 'Claude didn’t answer. Try again.');
      else setStatus(`Claude’s version can’t be played, so nothing changed. ${(e as Error).message}`);
    } finally {
      if (call.current === mine) setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(request(lesson, ask.trim()));
      setStatus('Copied. Paste it into the chat with Claude.');
    } catch {
      setStatus('The browser blocked copying.');
    }
  };

  return (
    <div className="note-block ask">
      <h2>
        <label htmlFor={id}>Change it with a prompt</label>
      </h2>
      <textarea
        id={id}
        rows={3}
        value={ask}
        maxLength={1000}
        placeholder="Make it swing, and put the accent on the last note"
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || busy) return;
          e.preventDefault();
          void (sample ? send() : ask.trim() && copy());
        }}
      />
      <div className="rowwrap">
        {sample && (
          <button type="button" className="btn primary" disabled={!busy && !ask.trim()} onClick={() => (busy ? call.current?.abort() : void send())}>
            {busy ? 'Stop' : 'Ask Claude'}
          </button>
        )}
        <button type="button" className={`btn ${sample ? '' : 'primary'}`} disabled={!ask.trim()} onClick={() => void copy()}>
          Copy for the chat
        </button>
      </div>
      {status && (
        <p className="note" role="status">
          {status}
        </p>
      )}
    </div>
  );
}

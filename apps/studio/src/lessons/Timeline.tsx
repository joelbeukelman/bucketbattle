import type { CSSProperties, MutableRefObject } from 'react';
import { handState, type Mark } from '@bb/battle';
import type { LessonDef } from '@bb/schema';

const HANDS = [['R', 'high', 'Right'], ['L', 'low', 'Left']] as const;
const COUNT: Partial<Record<number, string[]>> = { 2: ['', '&'], 3: ['', 'trip', 'let'], 4: ['', 'e', '&', 'a'] };
const SAYS = { off: 'rest', on: 'tap', accent: 'accent', flam: 'flam' };

/** Names one note of a turn: which step, which drum, and whether it's the quiet tap of a flam. */
export const noteKey = (step: number, pad: string, grace: boolean) => `${step}${pad}${grace ? 'g' : ''}`;

/** A turn of the lesson, one bar per row, right hand over left. The pattern repeats; editing any copy edits them all. */
export function Timeline({ lesson, bars, marks, heads, onStep }: { lesson: LessonDef; bars: number; marks: Record<string, Mark>; heads: MutableRefObject<(HTMLElement | null)[]>; onStep: (step: number, hand: 'L' | 'R') => void }) {
  const steps = lesson.pattern.split(' ');
  const perBar = lesson.stepsPerBeat * 4;
  const count = COUNT[lesson.stepsPerBeat];
  return (
    <div className="timeline" style={{ '--steps': perBar } as CSSProperties}>
      {Array.from({ length: bars }, (_, bar) => (
        <div className="tl-bar" key={bar}>
          <div className="tl-count" aria-hidden="true">
            {Array.from({ length: perBar }, (_, i) => (
              <span key={i}>{i % lesson.stepsPerBeat ? count?.[i % lesson.stepsPerBeat] : i / lesson.stepsPerBeat + 1}</span>
            ))}
          </div>
          {HANDS.map(([hand, pad, label]) => (
            <div className={`tl-lane ${pad}`} key={hand}>
              {Array.from({ length: perBar }, (_, i) => {
                const at = bar * perBar + i;
                const step = at % steps.length;
                const state = handState(steps[step]!, hand);
                const graceHere = state === 'off' && steps[step]!.includes('f');
                const from = at === step ? '' : ' repeat';
                return (
                  <button
                    key={i}
                    type="button"
                    className={`tl-step ${state !== 'off' && steps[step]!.startsWith('>') ? 'accent' : state}${from}${i % lesson.stepsPerBeat ? '' : ' beat'}`}
                    // Copies of the pattern can be clicked, but Tab only goes through it once.
                    tabIndex={at === step ? 0 : -1}
                    aria-label={`${label} hand, bar ${bar + 1}, step ${i + 1}: ${SAYS[state]}`}
                    onClick={() => onStep(step, hand)}
                  >
                    {state !== 'off' && <i className={marks[noteKey(at, pad, false)] ?? ''}>{hand}</i>}
                    {graceHere && <i className={`grace ${marks[noteKey(at, pad, true)] ?? ''}`} />}
                  </button>
                );
              })}
            </div>
          ))}
          <i className="tl-head" ref={(el) => void (heads.current[bar] = el)} />
        </div>
      ))}
    </div>
  );
}

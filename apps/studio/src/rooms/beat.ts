import type { StopDef, StopOf } from '@bb/schema';

/*
 * What a click on a step does to a stop. Each one only ever leaves a stop the game can play: a click that would take away the last thing it
 * needs does nothing.
 */

const sorted = (steps: number[]) => steps.sort((a, b) => a - b);
const flip = (steps: number[], step: number) => (steps.includes(step) ? steps.filter((n) => n !== step) : sorted([...steps, step]));

/** Rest, knock, gap, and round again, past whatever there can't be more or fewer of. */
export function turnBuild(s: StopOf<'build'>, step: number) {
  const now = s.knock.includes(step) ? 1 : s.gaps.includes(step) ? 2 : 0;
  for (const by of [1, 2]) {
    const next = (now + by) % 3;
    const knock = [...s.knock.filter((n) => n !== step), ...(next === 1 ? [step] : [])];
    const gaps = [...s.gaps.filter((n) => n !== step), ...(next === 2 ? [step] : [])];
    if (!knock.length || gaps.length < 2 || gaps.length > 4) continue;
    return void Object.assign(s, { knock: sorted(knock), gaps: sorted(gaps) });
  }
}

/** One thing on one step of a call, in place of what was there. */
export function turnCall(s: StopOf<'answer'>, call: number, thing: string, step: number) {
  const was = s.calls[call]!;
  const same = was.some(([n, id]) => n === step && id === thing);
  const rest = was.filter(([n]) => n !== step);
  if (same && rest.length < 2) return;
  s.calls[call] = same ? rest : [...rest, [step, thing] as [number, string]].sort((a, b) => a[0] - b[0]);
}

export function turnLayer(s: Extract<StopDef, { layers: unknown }>, thing: string, step: number) {
  const next = flip(s.layers[thing]!, step);
  if (next.length) s.layers[thing] = next;
}

export function turnRhythm(s: StopOf<'march'>, row: number, step: number) {
  const next = [...s.rhythms[row]!].map((c, n) => (n !== step ? c : c === 'x' ? '.' : 'x')).join('');
  if (next.includes('x')) s.rhythms[row] = next;
}

/** The other foot. */
export function turnFoot(s: StopOf<'steps'>, round: number, step: number) {
  const r = s.rounds[round]!;
  r.feet = [...r.feet].map((f, n) => (n !== step ? f : f === 'L' ? 'R' : 'L')).join('');
}

/** How often something can sound and still fit the bar. */
export const everies = (steps: number) => Array.from({ length: steps }, (_, i) => i + 1).filter((n) => steps % n === 0);

export function setEvery(s: StopOf<'hold'>, round: number, every: number) {
  const r = s.rounds[round]!;
  r.every = every;
  r.from = Math.min(r.from, every - 1);
}

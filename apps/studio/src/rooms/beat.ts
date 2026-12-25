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

/** A stroke of the zip, down and up in turn. */
export function turnStroke(s: StopOf<'scratch'>, call: number, step: number) {
  const next = flip(s.calls[call]!, step);
  if (next.length >= 3) s.calls[call] = next;
}

export function turnLayer(s: Extract<StopDef, { layers: unknown }>, thing: string, step: number) {
  // At the thrift shop the zip is yours to play.
  if (!s.layers[thing]) return;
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

/** Something else in this place; what was there goes where that came from. Never the order you already had, nor the one after. */
export function swapWant(s: StopOf<'drip'>, want: number, place: number, thing: string) {
  const order = [...s.wants[want]!];
  const from = order.indexOf(thing);
  [order[from], order[place]] = [order[place]!, thing];
  const same = (other?: string[]) => other?.join() === order.join();
  if (same(want ? s.wants[want - 1] : s.things.map((t) => t.id)) || same(s.wants[want + 1])) return;
  s.wants[want] = order;
}

/** The steps a cue can move to without running into the ones beside it. */
export function cueSteps(cues: StopOf<'film'>['reels'][number]['cues'], n: number) {
  const from = n ? cues[n - 1]![0] + 2 : 4;
  const to = cues[n + 1] ? cues[n + 1]![0] - 2 : cues[n]![0] + 4;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** A mark to cut on, never right next to another for the same knife. */
export function turnMark(s: StopOf<'chop'>, course: number, veg: number, knife: 'big' | 'small', mark: number) {
  const v = s.courses[course]![veg]!;
  if (mark < 1 || mark >= v.long || v[knife].includes(mark - 1) || v[knife].includes(mark + 1)) return;
  v[knife] = flip(v[knife], mark);
}

/** How fast a drum wants to go, as near as it can be without falling into step by itself. */
export function setDrift(s: StopOf<'lock'>, round: number, drum: number, drift: number) {
  const d = s.rounds[round]![drum]!;
  const least = d.per === 1 ? 0.12 : 0.06;
  const off = drift - 1;
  d.drift = Math.round((Math.abs(off) >= least ? drift : off < 0 ? 1 - least : 1 + least) * 100) / 100;
}

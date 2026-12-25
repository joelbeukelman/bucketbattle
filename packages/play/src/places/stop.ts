import { StopDef, type PlaceKind, type StopSound } from '@bb/schema';
import type { Loop } from '@bb/audio';
import file from '../../../../assets/data/stops.json';
import type { Purse } from '../purse';

/** What you do in places that sell nothing (ADR-0015). */
export const stops = StopDef.array().parse(file);
export const stopOf = (kind: PlaceKind) => stops.find((s) => s.id === kind);

/**
 * What you leave behind: the thing in each gap, the things still on, or `DONE` where there is only one way to finish. The arcade keeps your best
 * score, Heel & Toe `DONE` and your best speed, Bold Type a row of ones and noughts for each ink, and the Glasshouse
 * what stands under each drip.
 */
export type Bar = readonly (string | null)[];
export const DONE = ['done'] as const;

const isThing = (stop: StopDef, id: string | null) => stop.things.some((t) => t.id === id);
function fits(stop: StopDef, bar: Bar): bar is readonly string[] {
  if (stop.play === 'build') return bar.length === stop.gaps.length && bar.every((id) => isThing(stop, id));
  if (stop.play === 'quiet') return bar.length > 0 && bar.length <= stop.leave && new Set(bar).size === bar.length && bar.every((id) => isThing(stop, id));
  if (stop.play === 'march') return bar.length === 1 && /^\d{1,7}$/.test(bar[0] ?? '') && Number(bar[0]) >= stop.goal;
  if (stop.play === 'steps') return bar[0] === DONE[0] && (bar.length === 1 || (bar.length === 2 && /^\d{2,3}$/.test(bar[1] ?? '')));
  if (stop.play === 'trace') return bar.length >= stop.least && new Set(bar).size === bar.length && bar.every((id) => isThing(stop, id));
  if (stop.play === 'drip') return bar.length === stop.things.length && new Set(bar).size === bar.length && bar.every((id) => isThing(stop, id));
  if (stop.play === 'layer') return bar.length === stop.things.length && bar.every((row) => row?.length === stop.steps && /^0*1[01]*$/.test(row));
  return bar.join() === DONE.join();
}
/** The beat you left there, or null. One left with things that are gone doesn't count. */
export function leftAt(stop: StopDef, purse: Purse): readonly string[] | null {
  const left = purse.stops[stop.id];
  return left && fits(stop, left) ? left : null;
}

export const soundOf = (stop: StopDef, id: string | null | undefined): StopSound | null => stop.things.find((t) => t.id === id)?.sound ?? null;
/** Seconds a step. */
export const stepOf = (stop: StopDef) => 30 / stop.bpm;

/** What goes round for a bar you left, or one with gaps still in it. */
export function loopOf(stop: StopDef, bar: Bar): Loop {
  const on = (step: number): (StopSound | null)[] => {
    switch (stop.play) {
      case 'build':
        return [stop.knock.includes(step) ? 'knock' : soundOf(stop, bar[stop.gaps.indexOf(step)])];
      case 'hold':
        return stop.rounds.map((r) => (step % r.every !== r.from ? null : soundOf(stop, r.thing)));
      case 'answer':
        return stop.calls.at(-1)!.map(([at, id]) => (at === step ? soundOf(stop, id) : null));
      case 'march':
        return stop.things.map((t) => (stop.layers[t.id]!.includes(step) ? t.sound : null));
      case 'steps':
        return [stop.things[stop.rounds.at(-1)!.feet[step % 8] === 'L' ? 0 : 1]!.sound];
      case 'layer':
        return stop.things.map((t, i) => (bar[i]?.[step] === '1' ? t.sound : null));
      case 'conduct':
        return [step % 2 ? null : stop.things[step / 2]!.sound];
      case 'scratch':
        return stop.things.map((t, i) => ((i ? stop.layers[t.id] : stop.calls.at(-1))?.includes(step) ? t.sound : null));
      case 'drip':
        return bar.map((id, i) => (step % stop.every[i]! ? null : soundOf(stop, id)));
      case 'trace':
      case 'quiet':
        return bar.map((id) => (stop.layers[id!]?.includes(step) ? soundOf(stop, id) : null));
    }
  };
  return { step: stepOf(stop), sounds: Array.from({ length: stop.steps }, (_, step) => on(step).filter((s): s is StopSound => !!s)) };
}

/** The purse after leaving a beat playing: paid the first time, changed for nothing after that. The same purse for one that isn't finished. */
export function leaveBeat(purse: Purse, stop: StopDef, bar: Bar): Purse {
  if (!fits(stop, bar) || purse.stops[stop.id]?.join() === bar.join()) return purse;
  return { ...purse, earned: purse.earned + (purse.stops[stop.id] ? 0 : stop.tips), stops: { ...purse.stops, [stop.id]: bar } };
}

export interface Tap {
  id: string;
  /** Seconds, on any clock. */
  at: number;
}
/** How far off a tap may be, in steps. */
const LOOSE = 0.5;
/**
 * Do these taps say the call back? Only the shape counts: which thing, and how long between, at any speed near the one it was called in. So a slow
 * screen or late speaker makes no difference.
 */
export function echo(call: readonly (readonly [step: number, id: string])[], step: number, taps: readonly Tap[]): 'more' | 'yes' | 'no' {
  if (taps.some((t, i) => t.id !== call[i]?.[1])) return 'no';
  if (taps.length < call.length) return 'more';
  const [first, last] = [call[0]![0], call.at(-1)![0]];
  const pace = (taps.at(-1)!.at - taps[0]!.at) / (last - first);
  if (pace < step * 0.55 || pace > step * 1.8) return 'no';
  return taps.every((t, i) => Math.abs((t.at - taps[0]!.at) / pace - (call[i]![0] - first)) <= LOOSE) ? 'yes' : 'no';
}
/** Is the time between two taps close enough to `every` seconds? */
export const steady = (between: number, every: number) => Math.abs(between / every - 1) <= 0.25;

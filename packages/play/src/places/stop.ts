import { StopDef, type PlaceKind } from '@bb/schema';
import type { Loop } from '@bb/audio';
import file from '../../../../assets/data/stops.json';
import type { Purse } from '../purse';

/** What you do in places that sell nothing (ADR-0015). */
export const stops = StopDef.array().parse(file);
export const stopOf = (kind: PlaceKind) => stops.find((s) => s.id === kind);

/** The thing in each of your gaps, by id. */
export type Bar = readonly (string | null)[];

/** The beat you left there, or gaps still to fill. One left with things that are gone doesn't count. */
export function barOf(stop: StopDef, purse: Purse): Bar {
  const left = purse.stops[stop.id];
  return left && fits(stop, left) ? left : stop.gaps.map(() => null);
}
const fits = (stop: StopDef, bar: Bar): bar is readonly string[] => bar.length === stop.gaps.length && bar.every((id) => stop.things.some((t) => t.id === id));

export function loopOf(stop: StopDef, bar: Bar): Loop {
  const sounds = Array.from({ length: stop.steps }, (_, step) => {
    if (stop.knock.includes(step)) return 'knock' as const;
    const mine = bar[stop.gaps.indexOf(step)];
    return stop.things.find((t) => t.id === mine)?.sound ?? null;
  });
  return { step: 30 / stop.bpm, sounds };
}

/** The purse after leaving a beat playing: paid the first time, changed for nothing after that. The same purse for one with gaps in it. */
export function leaveBeat(purse: Purse, stop: StopDef, bar: Bar): Purse {
  if (!fits(stop, bar) || purse.stops[stop.id]?.join() === bar.join()) return purse;
  return { ...purse, earned: purse.earned + (purse.stops[stop.id] ? 0 : stop.tips), stops: { ...purse.stops, [stop.id]: bar } };
}

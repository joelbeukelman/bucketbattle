import { starCount, type Career } from './career';

/**
 * Tips: coins earned by playing and spent on gear (ADR-0012). Fans say how far you have come and are never spent.
 * What stars pay is worked out from the best scores, like fans, so no star pays twice and saves from before tips are paid for the stars
 * they have. Only what can't be worked out is saved.
 */
export interface Purse {
  /** Tips from anything but stars, over the whole game. */
  earned: number;
  /** Tips handed over, over the whole game. */
  spent: number;
  /** Pairs bought, by id, and the plain pair once its colour is changed. */
  sticks: Readonly<Record<string, OwnedSticks>>;
  /** Records bought, by the id of their radio station. */
  records: readonly string[];
  /** Beats you left playing at side stops, by place: the thing in each gap (places/stop.ts). Being here means it has paid. */
  stops: Readonly<Record<string, readonly string[]>>;
  /** Corners that have paid you for busking since your last finished battle (busk.ts). */
  busked: readonly string[];
}
export interface OwnedSticks {
  /** Plays its own sound. */
  tune: boolean;
  /** Leaves a trail and bursts on clean hits. */
  show: boolean;
  /** Id of the colours it is in; null is how it comes. */
  color: string | null;
}
export const EMPTY: Purse = { earned: 0, spent: 0, sticks: {}, records: [], stops: {}, busked: [] };

/** Was 10 when a level had 31 battles of one or two songs; a season battle is three or four (ADR-0020). */
export const TIPS_PER_STAR = 25;
/** What you can spend. Never below nothing, should the marks for a star ever move up. */
export const tipsOf = ({ purse, ...career }: Career & { purse: Purse }) => Math.max(0, starCount(career) * TIPS_PER_STAR + purse.earned - purse.spent);

const id = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]+$/.test(v);
const object = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, any>;
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** From a save, keeping whatever makes sense. A pair this version doesn't know stays: it was paid for. */
export function purseFrom(v: unknown): Purse {
  const { earned, spent, sticks, records, stops, busked } = object(v);
  const pairs = Object.entries(object(sticks)).filter(([key, pair]) => id(key) && pair && typeof pair === 'object');
  return {
    earned: count(earned),
    spent: count(spent),
    sticks: Object.fromEntries(pairs.map(([key, p]): [string, OwnedSticks] => [key, { tune: p.tune === true, show: p.show === true, color: id(p.color) ? p.color : null }])),
    records: [...new Set((Array.isArray(records) ? records : []).filter(id))],
    stops: Object.fromEntries(Object.entries(object(stops)).filter((e): e is [string, string[]] => id(e[0]) && Array.isArray(e[1]) && e[1].length > 0 && e[1].every(id))),
    busked: (Array.isArray(busked) ? busked : []).filter((c) => typeof c === 'string'),
  };
}

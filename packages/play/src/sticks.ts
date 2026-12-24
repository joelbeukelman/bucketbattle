import { StickDef, type StickLook } from '@bb/schema';
import file from '../../../assets/data/sticks.json';
import type { Purse } from './purse';

/** Every pair there is, in the order they hang. What they are for: ADR-0012; how they are built: `packages/characters/src/sticks`. */
export const PAIRS = StickDef.array().parse(file);
export const PLAIN_PAIR = PAIRS.find((p) => p.from === 'start')!;
export const pairOf = (id: string) => PAIRS.find((p) => p.id === id);

/** Pairs bought with tips. A pair with a story is nobody's yet, and neither is a draft. */
export const owns = (id: string, purse: Purse) => pairOf(id)?.from === 'shop' && id in purse.sticks;

/** The colours a pair is in: the ones picked, or as it comes. */
export const colorsOf = (pair: StickDef, purse: Purse) => pair.colors.find((c) => c.id === purse.sticks[pair.id]?.color) ?? pair.colors[0]!;
export const lookOfPair = (pair: StickDef, purse: Purse): StickLook => ({ shape: pair.shape, colors: colorsOf(pair, purse).of, width: pair.width });

/** Colours are free, for the plain pair too. */
export const recolor = (purse: Purse, id: string, color: string): Purse => ({ ...purse, sticks: { ...purse.sticks, [id]: { ...(purse.sticks[id] ?? { tune: false, show: false }), color } } });

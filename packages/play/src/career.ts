import { starsFor, type Stars } from '@bb/battle';
import type { CharacterDef, InstrumentKind, StickLook, WorldDef } from '@bb/schema';
import { EMPTY, type Purse } from './purse';
import { lookOfPair, owns, pairOf, PAIRS, PLAIN_PAIR } from './sticks';

/**
 * How far you have come (ADR-0009). Everything follows from the battles won and the best score in each, so nothing here is saved
 * and nothing can be earned twice. The numbers are first guesses.
 */
export interface Career {
  /** Every battle won, by id. */
  won: Iterable<string>;
  /** Best score of each, 0 to 1. Wins from before scores were kept have none. */
  best: Readonly<Record<string, number>>;
}

export const starsOf = (id: string, { won, best }: { won: ReadonlySet<string>; best: Career['best'] }): Stars => (won.has(id) ? starsFor(best[id] ?? 0) : 0);

/** A battle is three or four songs since the seasons came (ADR-0020), and there are fewer of them: 13 where there were 31. */
const FANS = 35;
/** A star from a later tier is heard by more people. `battleId` puts the tier in the name; a level's first tier has none. */
const crowd = (id: string) => FANS * (Number(id.split('@')[1]) || 1);
const sum = (c: Career, worth: (id: string) => number) => {
  const won = new Set(c.won);
  return [...won].reduce((n, id) => n + starsOf(id, { won, best: c.best }) * worth(id), 0);
};
export const starCount = (c: Career) => sum(c, () => 1);
export const fansOf = (c: Career) => sum(c, crowd);

/** What people call you. */
export const RANKS = [
  { fans: 0, name: 'New kid' },
  { fans: 60, name: 'Familiar face' },
  { fans: 200, name: 'Local drummer' },
  { fans: 500, name: 'Street favourite' },
  { fans: 1000, name: 'Neighbourhood name' },
  { fans: 1800, name: 'City legend' },
] as const;
export const rankAt = (fans: number) => RANKS.filter((r) => fans >= r.fans).length - 1;

/** What the player drums with, by id. Saved with the game. */
export interface Gear {
  sticks: string;
  paint: string;
  sound: string;
}
export const PLAIN: Gear = { sticks: 'plain', paint: 'plain', sound: 'plain' };
type Item<T> = { id: string; label: string } & T;
/** Everybody's pair and the ones won with fans. Pairs from the shop are in the purse. */
export const STICKS: Item<{}>[] = PAIRS.filter((p) => p.from === 'start' || p.from === 'fans').map(({ id, name }) => ({ id, label: name }));
/** Low and High must stay as easy to tell apart as they come, on the drums and on the dark lane. `plain` is the level's own colours. */
export const PAINTS: Item<{ colors?: { low: string; high: string } }>[] = [
  { id: 'plain', label: 'As it comes' },
  { id: 'bubblegum', label: 'Bubblegum', colors: { low: '#ff6fa8', high: '#8fe3ff' } },
  { id: 'electric', label: 'Electric', colors: { low: '#6f7bff', high: '#d6f53a' } },
  { id: 'gold', label: 'Gold', colors: { low: '#e6a817', high: '#fff1c9' } },
];
/** Another drum's recordings. `plain` is the sound of the drum in front of you. */
export const SOUNDS: Item<{ kit?: InstrumentKind }>[] = [
  { id: 'plain', label: 'As it comes' },
  { id: 'big', label: 'Big buckets', kit: 'double-bucket' },
  { id: 'line', label: 'Drumline', kit: 'marching-snare' },
];
export const GEAR = { sticks: STICKS, paint: PAINTS, sound: SOUNDS };

export interface Reward {
  fans: number;
  /** A slot of `Gear`, or something to wear. */
  kind: keyof Gear | 'wear';
  /** Of the piece of gear, or of the choice in the wardrobe. */
  id: string;
  /** As in "Next at 500 fans: gold sticks". */
  name: string;
}
/** To look at and to listen to. None of them makes a battle easier. */
export const REWARDS: readonly Reward[] = [
  { fans: 20, kind: 'paint', id: 'bubblegum', name: 'bubblegum drums' },
  { fans: 60, kind: 'wear', id: 'bucket-hat', name: 'a bucket hat' },
  { fans: 120, kind: 'sticks', id: 'red', name: 'red-tipped sticks' },
  { fans: 200, kind: 'sound', id: 'big', name: 'the sound of big buckets' },
  { fans: 350, kind: 'wear', id: 'medal', name: 'a medal' },
  { fans: 500, kind: 'sticks', id: 'gold', name: 'gold sticks' },
  { fans: 700, kind: 'paint', id: 'electric', name: 'electric drums' },
  { fans: 1000, kind: 'sound', id: 'line', name: 'the sound of a drumline' },
  { fans: 1400, kind: 'sticks', id: 'glow', name: 'glowing sticks' },
  { fans: 1800, kind: 'paint', id: 'gold', name: 'gold drums' },
  { fans: 2300, kind: 'wear', id: 'crown', name: 'a crown' },
];
export const nextReward = (fans: number) => REWARDS.find((r) => r.fans > fans);
/** Opened by going from one number of fans to another. */
export const opened = (from: number, to: number) => REWARDS.filter((r) => r.fans > from && r.fans <= to);
/** Fans still needed for a piece, 0 when it is yours. Whatever isn't a reward is free. */
export const locked = (kind: Reward['kind'], id: string, fans: number) => {
  const r = REWARDS.find((x) => x.kind === kind && x.id === id);
  return r && r.fans > fans ? r.fans : 0;
};

/** Ids from a save, falling back to plain for anything unknown, or for sticks nobody bought. */
export const gearFrom = (v: unknown, purse: Purse = EMPTY): Gear => {
  const saved = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const gear = Object.fromEntries((Object.keys(PLAIN) as (keyof Gear)[]).map((k) => [k, GEAR[k].find((g) => g.id === saved[k])?.id ?? 'plain'])) as unknown as Gear;
  return typeof saved.sticks === 'string' && owns(saved.sticks, purse) ? { ...gear, sticks: saved.sticks } : gear;
};

export interface PlayerDrums {
  kind: InstrumentKind;
  colors: { low: string; high: string };
  /** Which recordings answer a tap. */
  kit: InstrumentKind;
  sticks: StickLook;
}
/** The level's drum the way this player likes it. */
export function playerDrums({ kind, color, color2 = '#f6b91f' }: WorldDef['playerInstrument'], gear: Gear, purse: Purse): PlayerDrums {
  const of = <T extends { id: string }>(all: T[], id: string) => all.find((x) => x.id === id) ?? all[0]!;
  return { kind, colors: of(PAINTS, gear.paint).colors ?? { low: color, high: color2 }, kit: of(SOUNDS, gear.sound).kit ?? kind, sticks: sticksOf(gear, purse) };
}
export const sticksOf = (gear: Gear, purse: Purse) => lookOfPair(pairOf(gear.sticks) ?? PLAIN_PAIR, purse);
export const instrumentOf = ({ kind, colors, sticks }: PlayerDrums): CharacterDef['instrument'] => ({ kind, color: colors.low, color2: colors.high, pair: sticks });
/** On the street, sticks in hand and no drum. */
export const carrying = (player: CharacterDef, pair: StickLook): CharacterDef => ({ ...player, instrument: { kind: 'none', color: player.instrument.color, pair } });

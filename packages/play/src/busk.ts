import { winsNeeded, type Pad } from '@bb/battle';
import { stepSeconds, type Groove } from '@bb/audio';
import type { PlacedEncounter } from './play-world';
import type { Purse } from './purse';
import { SPREAD, stageSpot, STAGE_SCALE } from './battle/stage-layout';

/**
 * Street performing (ADR-0012, ADR-0022; "busking" in the code): on a corner you have won you play along with its musician, whatever you
 * like. Every 8 beats each listener who was kept on the beat drops a tip. Everything here is worked out from times on the street's audio
 * clock; hud/Busk.tsx runs it. Players only ever read "street perform".
 */
export const BUSK_SECONDS = 30;
export const PHRASE_BEATS = 8;
/** Over a performer's own song (ADR-0023) the crowd pays every four bars, all the way through it. */
export const SONG_PHRASE_BEATS = 16;
const COUNT_IN = 4;

/** The same corner at every tier. */
export const cornerId = (encounter: string) => encounter.split('@')[0]!;
/** Somebody plays here and you have beaten them, now or in an earlier tier. */
export const isYours = (e: Pick<PlacedEncounter, 'songs'>, won: ReadonlySet<string>) => e.songs.some((s) => won.has(s.id));
/**
 * You can street perform here (ADR-0022): you have beaten whoever plays on this block, and no battle there is waiting for you, since walking
 * up to an open battle starts it. Whether the crowd has tipped you since your last battle doesn't matter: you can always play.
 */
export const canPerform = (encounters: PlacedEncounter[], e: PlacedEncounter, won: ReadonlySet<string>) =>
  isYours(e, won) && (won.has(e.id) || winsNeeded(encounters, e, won) > 0);
/** The spot on the pavement where you stand to perform: beside the musician, where walk.ts's BESIDE puts you. In city metres. */
export function performSpot(e: Pick<PlacedEncounter, 'at' | 'battleView'>): [number, number] {
  const s = stageSpot(e);
  return [s.x + STAGE_SCALE * SPREAD * Math.cos(s.yaw), s.z - STAGE_SCALE * SPREAD * Math.sin(s.yaw)];
}
/** How far from that spot still counts as standing on it, and as tapping it, in metres. */
export const PERFORM_REACH = 1.4;

export interface BuskPlan {
  /** When the first phrase starts, and how long each is, in seconds. The count-in is the four beats before it. */
  start: number;
  phrase: number;
  phrases: number;
  beat: number;
  /** Beats in a phrase. */
  beats: number;
}
/**
 * Comes in at the top of a bar, or of a shorter loop, after a full count. Only whole phrases, as near to 30 seconds as they go; or, over a
 * song `song` beats long, four bars a phrase for the whole song.
 */
export function planBusk(g: Groove, now: number, song?: number): BuskPlan {
  const beat = 60 / g.bpm;
  const loop = Math.min(4 * beat, stepSeconds(g) * g.steps);
  const beats = song ? SONG_PHRASE_BEATS : PHRASE_BEATS;
  const phrase = beat * beats;
  const phrases = song ? Math.max(1, Math.round(song / beats)) : Math.max(1, Math.round(BUSK_SECONDS / phrase));
  return { start: Math.ceil((now + COUNT_IN * beat) / loop - 1e-9) * loop, phrase, phrases, beat, beats };
}
export type BuskPart = { part: 'count'; left: number } | { part: 'play'; phrase: number } | { part: 'over' };
export function buskAt(p: BuskPlan, t: number): BuskPart {
  if (t < p.start) return { part: 'count', left: Math.ceil((p.start - t) / p.beat - 1e-9) };
  const phrase = Math.floor((t - p.start) / p.phrase);
  return phrase < p.phrases ? { part: 'play', phrase } : { part: 'over' };
}

/** Seconds off the nearest step still heard as on the beat. Under a quarter of a step, or playing between the steps would pass, but never less than a hand needs. */
const windowOf = (step: number) => Math.min(0.08, Math.max(0.045, step * 0.24));
/**
 * How far this player sits behind the grid on this phone, -half to half a step. A speaker and a screen are always a little late, by the
 * same amount every time, so what counts is being steady.
 */
export function leanOf(times: readonly number[], step: number): number {
  let [x, y] = [0, 0];
  for (const t of times) {
    const a = (t / step) * Math.PI * 2;
    x += Math.cos(a);
    y += Math.sin(a);
  }
  return (Math.atan2(y, x) / (Math.PI * 2)) * step;
}
export function onBeat(time: number, step: number, lean: number): boolean {
  const off = (time - lean) / step;
  return Math.abs(off - Math.round(off)) * step <= windowOf(step);
}
/** One hit a beat is playing; four in five of them on the beat keeps everyone. */
const STEADY = 0.8;
/** The share of the listeners who pay for a phrase `beats` long, 0 to 1. `all` is every hit so far. */
export function pleased(hits: readonly number[], all: readonly number[], step: number, beats = PHRASE_BEATS): number {
  if (!hits.length) return 0;
  const lean = leanOf(all, step);
  const good = hits.filter((t) => onBeat(t, step, lean)).length / hits.length;
  return Math.min(1, good / STEADY) * Math.min(1, hits.length / beats);
}
export const paying = (listeners: number, share: number) => Math.round(listeners * share);

/** Tips dropped on a corner. It has paid now, until your next finished battle. */
export const earn = (purse: Purse, corner: string, tips: number): Purse =>
  tips > 0 ? { ...purse, earned: purse.earned + tips, busked: purse.busked.includes(corner) ? purse.busked : [...purse.busked, corner] } : purse;
/** After a finished battle, won or lost, every corner pays again. */
export const refresh = (purse: Purse): Purse => (purse.busked.length ? { ...purse, busked: [] } : purse);

/** What the street shows of it, read every frame outside React. Times are the street's audio clock. */
export const busk = {
  hit: { low: -9, high: -9 } as Record<Pad, number>,
  /** Listeners who paid last, and which time that was: each time their coins fly. */
  paid: 0,
  times: 0,
  /** Everybody paid: they cheer until then. */
  cheer: -9,
  /** The performer's song, once the set is planned: from its count-in to its last bar, on the street's clock (ADR-0023). */
  song: null as Groove | null,
};
export const resetBusk = () => void Object.assign(busk, { hit: { low: -9, high: -9 }, paid: 0, times: 0, cheer: -9, song: null });

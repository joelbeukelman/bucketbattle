import { songGroove, type Groove } from '@bb/audio';
import { BackingDef, SetDef } from '@bb/schema';
import bandFile from '../../../assets/data/rudiments/backing.json';
import setFile from '../../../assets/data/rudiments/sets.json';

/** Every performer's own song to street perform over (ADR-0023), by character. */
export const sets: readonly SetDef[] = SetDef.array().parse(setFile);
const bands = BackingDef.array().parse(bandFile);
const built = new Map<string, Groove>();

/** The song someone plays when you street perform with them, as one long groove from its first beat; null if they have none. */
export function songOf(characterId: string): Groove | null {
  const set = sets.find((s) => s.characterId === characterId);
  if (!set) return null;
  if (!built.has(characterId)) built.set(characterId, songGroove(set, bands));
  return built.get(characterId)!;
}

/** Steps in a beat that their playing is felt in: triplets for a swung song, sixteenths for a straight one. */
export function feelOf(characterId: string): 3 | 4 {
  const set = sets.find((s) => s.characterId === characterId);
  const first = set?.sections.find((x) => x.drums);
  const spb = first ? set!.grooves[first.drums!]!.stepsPerBeat : 4;
  return spb % 3 ? 4 : 3;
}

/** Their song from `origin` on, once through, after four light taps on the high drum to count you in. */
export function songFrom(song: Groove, origin: number): Groove {
  const count = [-4, -3, -2, -1].map((beat) => ({ step: beat * song.stepsPerBeat, hand: 'R' as const, pad: 'high' as const, loudness: beat === -4 ? 0.55 : 0.4 }));
  return { ...song, hits: [...count, ...song.hits], origin, once: true };
}

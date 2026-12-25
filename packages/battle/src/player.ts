import type { InstrumentKind } from '@bb/schema';
import type { Drums } from './drums';
import { cuesBetween, type Track } from './lesson';

/** Queue sound this far ahead, so a busy page never makes it stutter. */
const AHEAD = 0.25;
const EVERY_MS = 40;
/** For a track that nobody changes while it plays: enough to sit out a phone's worst hiccup. A sound queued too late comes off the beat. */
export const FAR_AHEAD = 1;
/** Room for the first sound, and for a flam just before the first beat. */
const LEAD = 0.25;
const FLAM_ROOM = 0.05;

export interface TrackPlayer {
  /** Seconds since the start, as heard. Below zero just before it begins. */
  time: () => number;
  /** Swap the track without stopping. A loop keeps its place in the bar, even at another tempo. */
  set: (track: Track) => void;
  stop: () => void;
}

/** Plays a track on the audio clock. `kit` is whose drums they are. */
export function playTrack(drums: Drums, kit: InstrumentKind, track: Track, ahead = AHEAD): TrackPlayer {
  // Sound is queued by the audio clock itself. What is heard runs behind it, and with a slow speaker that would use up the head start.
  let start = drums.clock() + LEAD;
  let queued = -FLAM_ROOM;
  const tick = () => {
    const to = drums.clock() - start + ahead;
    if (to <= queued) return;
    for (const c of cuesBetween(track, queued, to)) {
      if ('pad' in c) drums.hit(kit, c.pad, start + c.at, c.loudness);
      else if ('voice' in c) drums.note(c.voice, c.midi, start + c.at, c.length);
      else drums.click(start + c.at, c.click !== 'beat');
    }
    queued = to;
  };
  tick();
  const timer = setInterval(tick, EVERY_MS);
  return {
    time: () => drums.now() - start,
    set(next) {
      if (track.period && next.period && track.period !== next.period) {
        // What is already queued keeps the old tempo; everything after it is laid out from the same place in the loop.
        const laps = queued / track.period;
        const at = start + queued;
        queued = laps * next.period;
        start = at - queued;
      }
      track = next;
    },
    stop: () => clearInterval(timer),
  };
}

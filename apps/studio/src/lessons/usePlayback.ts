import { useCallback, useEffect, useRef, useState } from 'react';
import { createDrums, playTrack, type Drums, type Pad, type Track, type TrackPlayer } from '@bb/battle';
import type { InstrumentKind } from '@bb/schema';

/**
 * One thing playing at a time, named by `playing`. `onFrame` gets the seconds since it started, as heard.
 * Start it from a click or key press: browsers keep audio off until then.
 */
export function usePlayback(onFrame: (time: number) => void) {
  const [playing, setPlaying] = useState<string | null>(null);
  const drums = useRef<Drums | null>(null);
  const player = useRef<TrackPlayer | null>(null);
  const frame = useRef(onFrame);
  frame.current = onFrame;

  /** Stops now, with whatever sound was already queued. `ring` lets the last hit fade out by itself. */
  const stop = useCallback((ring = false) => {
    player.current?.stop();
    player.current = null;
    if (!ring) {
      drums.current?.close();
      drums.current = null;
    }
    setPlaying(null);
  }, []);
  useEffect(() => () => stop(), [stop]);
  useEffect(() => {
    // A hidden tab can't keep time.
    const onHide = () => document.hidden && stop();
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [stop]);

  const start = useCallback(
    async (name: string, kit: InstrumentKind, track: Track) => {
      stop();
      const mine = createDrums();
      drums.current = mine;
      setPlaying(name);
      await Promise.all([mine.resume(), mine.load(kit), track.cues.some((c) => 'voice' in c) && mine.loadBand()]);
      // Something else was started, or stopped, while the audio was waking up.
      if (drums.current === mine) player.current = playTrack(mine, kit, track);
    },
    [stop],
  );

  /** A tap: sounds at once, playing or not. Returns when it was heard, or null if nothing is playing. */
  const hit = useCallback((kit: InstrumentKind, pad: Pad, stamp = performance.now()) => {
    drums.current ??= createDrums();
    void drums.current.resume();
    drums.current.hit(kit, pad);
    // When the finger landed, not when a busy page got round to telling us.
    const late = Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000));
    return player.current ? player.current.time() - late : null;
  }, []);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (player.current) frame.current(player.current.time());
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const set = useCallback((track: Track) => {
    if (track.cues.some((c) => 'voice' in c)) void drums.current?.loadBand();
    player.current?.set(track);
  }, []);
  return { playing, start, stop, hit, set };
}

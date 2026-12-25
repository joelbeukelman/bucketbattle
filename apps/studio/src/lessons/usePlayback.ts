import { useCallback, useEffect, useRef, useState } from 'react';
import { createDrums, heldUp, playersOf, playTrack, type Drums, type Pad, type Track, type TrackPlayer } from '@bb/battle';
import { useGame, waitFor } from '@bb/play';
import type { InstrumentKind } from '@bb/schema';

/**
 * One thing playing at a time, named by `playing`. `onFrame` gets the seconds since it started, as heard.
 * Heard through wireless headphones too, once they are set up here or in the game (Headphones.tsx).
 * Start it from a click or key press: browsers keep audio off until then.
 */
export function usePlayback(onFrame: (time: number) => void) {
  const [playing, setPlaying] = useState<string | null>(null);
  const drums = useRef<Drums | null>(null);
  const player = useRef<TrackPlayer | null>(null);
  const frame = useRef(onFrame);
  frame.current = onFrame;
  const wireless = useGame(waitFor);
  const late = useRef(wireless);
  late.current = wireless;
  useEffect(() => drums.current?.setWireless(wireless), [wireless]);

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
      const mine = createDrums(false, late.current);
      drums.current = mine;
      setPlaying(name);
      await Promise.all([mine.resume(), mine.load(kit), mine.loadBand(playersOf(track))]);
      // Something else was started, or stopped, while the audio was waking up.
      if (drums.current === mine) player.current = playTrack(mine, kit, track);
    },
    [stop],
  );

  /**
   * A tap: sounds at once, playing or not. Only in time with something it is silent through wireless headphones, which would play it late. Returns when it was heard,
   * or null if nothing is playing.
   */
  const hit = useCallback((kit: InstrumentKind, pad: Pad, stamp = performance.now()) => {
    drums.current ??= createDrums(false, late.current);
    void drums.current.resume();
    if (player.current || late.current === null) drums.current.tap(kit, pad);
    else drums.current.hit(kit, pad);
    return player.current ? player.current.time() - heldUp(stamp) : null;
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
    void drums.current?.loadBand(playersOf(track));
    player.current?.set(track);
  }, []);
  return { playing, start, stop, hit, set };
}

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { cut } from '../battle/transition';
import { usePlay } from '../play-world';
import { audio } from '../sound';
import { live, useGame } from '../store';
import { barOf, loopOf, stopOf } from './stop';

/** How far a beat you left behind carries from its door, in metres. */
const REACH = 18;

/** Beats you left at side stops play at their doors when you pass, under any drummer you can hear. */
export function DoorLoop() {
  const { places } = usePlay();
  const purse = useGame((s) => s.purse);
  const doors = useMemo(
    () =>
      places.flatMap(({ kind, at }) => {
        const stop = stopOf(kind);
        if (!stop || !purse.stops[stop.id]) return [];
        const bar = barOf(stop, purse);
        return bar.includes(null) ? [] : [{ at, loop: loopOf(stop, bar) }];
      }),
    [places, purse.stops],
  );
  useEffect(() => () => {
    audio.setLoopLevel(0);
    audio.setLoop(null);
  }, []);
  useFrame(() => {
    const { visiting, busking } = useGame.getState();
    if (visiting?.stage === 'inside') return;
    let [near, away] = [null as (typeof doors)[number] | null, REACH];
    for (const d of doors) {
      const m = Math.hypot(live.player.x - d.at[0], live.player.z - d.at[1]);
      if (m < away) [near, away] = [d, m];
    }
    if (near) audio.setLoop(near.loop);
    const clear = busking || cut.zoom > 0.05 ? 0 : 1 - Math.min(1, audio.bandLevel * 1.6);
    audio.setLoopLevel(near ? (1 - away / REACH) ** 1.4 * 0.8 * clear : 0);
  });
  return null;
}

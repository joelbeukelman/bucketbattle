import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { reducedMotion } from '../battle/transition';
import type { Gear } from '../career';
import type { PlacedPlace } from '../play-world';
import type { Purse } from '../purse';
import { audio, play } from '../sound';
import { live, useGame } from '../store';
import { DrumShop } from './DrumShop';
import { RecordShop } from './RecordShop';
import { StopRoom } from './StopRoom';

/** What every room gets. A new kind of shop is one more entry here and in `PlaceKind` (ADR-0014); a new side stop needs none (ADR-0015). */
export interface RoomProps {
  place: PlacedPlace;
  onPurse: (change: (purse: Purse) => Purse) => void;
  onGear: (gear: Gear) => void;
  /** Back to the street. */
  onLeave: () => void;
  /** The room has been drawn. */
  onReady: () => void;
}
const SHOPS: Partial<Record<PlacedPlace['kind'], (props: RoomProps) => JSX.Element>> = { 'drum-shop': DrumShop, 'record-shop': RecordShop };

export const roomOf = (place: PlacedPlace) => SHOPS[place.kind] ?? StopRoom;

/** Seconds you are seen walking through the door, and that the dark takes to come and go. */
const WALK = 0.55;
const FADE = 0.28;

/** In at a door, the room behind it, and out again, with a short dark moment over each change of scene. */
export function Visit({ place, stage, ...props }: { place: PlacedPlace; stage: 'in' | 'inside' | 'out' } & Pick<RoomProps, 'onPurse' | 'onGear'>) {
  const [dark, setDark] = useState(false);
  const paused = useGame((s) => s.paused);
  const step = (stage: 'inside' | 'out') => useGame.setState({ visiting: { id: place.id, stage } });
  useEffect(() => {
    if (paused || stage === 'inside') return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (s: number, run: () => void) => timers.push(setTimeout(run, s * 1000));
    if (stage === 'in') {
      const walk = reducedMotion() ? 0 : WALK;
      after(walk, () => {
        setDark(true);
        play('door');
      });
      after(walk + FADE + 0.05, () => step('inside'));
    } else {
      // Outside again, with your back to the door. The street needs a moment to be drawn.
      Object.assign(live.player, { x: place.at[0], z: place.at[1], heading: THREE.MathUtils.degToRad(place.facing) });
      after(0.12, () => setDark(false));
      after(0.12 + FADE, () => useGame.setState({ visiting: null }));
    }
    return () => timers.forEach(clearTimeout);
  }, [stage, paused]);
  useEffect(() => {
    // The street stops being drawn, so nothing else turns its drummers down.
    if (stage === 'inside') audio.setBandLevel(0);
  }, [stage]);
  const leave = () => {
    setDark(true);
    play('door');
    setTimeout(() => step('out'), FADE * 1000 + 30);
  };
  const Room = roomOf(place);
  return (
    <>
      {stage === 'inside' && <Room place={place} {...props} onLeave={leave} onReady={() => setDark(false)} />}
      <div className={`visit-dark ${dark ? 'on' : ''}`} />
    </>
  );
}

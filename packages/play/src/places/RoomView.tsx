import { useEffect, useLayoutEffect, useState } from 'react';
import type { PlaceKind, StopDef } from '@bb/schema';
import { PlayProvider, type PlacedPlace, type PlayWorld } from '../play-world';
import { EMPTY } from '../purse';
import { useRadio } from '../radio/RadioPlayer';
import { audio } from '../sound';
import { resetGame, useGame } from '../store';
import { roomOf } from './Visit';
import '../play.css';

/** Long enough to drag a slider or click a few steps before the room starts again. */
const SETTLE = 450;
/** What a room can only take in by starting again: everything but the words and the pay. */
const shapeOf = (stop?: StopDef) => stop && JSON.stringify({ ...stop, says: 0, tips: 0, things: stop.things.map(({ id, sound }) => [id, sound]) });

/** The stop to play now: new words at once, a new beat when the edits come to rest. */
function useSettled(stop?: StopDef) {
  const shape = shapeOf(stop);
  const [held, setHeld] = useState({ shape, stop });
  useEffect(() => {
    if (shape === held.shape) return;
    const timer = setTimeout(() => setHeld({ shape, stop }), SETTLE);
    return () => clearTimeout(timer);
  }, [shape, stop, held.shape]);
  return shape === held.shape ? { shape, stop } : held;
}

export interface RoomViewProps {
  play: PlayWorld;
  kind: PlaceKind;
  /** In your pocket when you come in. */
  tips?: number;
}

/**
 * One room of the game without the street, for the studio. Leaving is coming straight back in, with whatever you left playing. Mount one at a
 * time, and never next to `Game`: they share the store and the sound. A new `key` starts with an empty shelf.
 */
export function RoomView({ play, kind, tips = 0 }: RoomViewProps) {
  const place = play.places.find((p) => p.kind === kind);
  const [ready, setReady] = useState(false);
  // Before the room is drawn, so it never sees what another one left behind.
  useLayoutEffect(() => {
    resetGame({ purse: { ...EMPTY, earned: tips } });
    setReady(true);
    return () => resetGame();
  }, []);
  useEffect(() => {
    const wake = () => audio.unlock();
    const on = ['pointerdown', 'pointerup', 'keydown'] as const;
    on.forEach((type) => window.addEventListener(type, wake));
    audio.setBandLevel(0);
    return () => {
      on.forEach((type) => window.removeEventListener(type, wake));
      audio.dispose();
    };
  }, []);
  if (!place) return null;
  return (
    <div className="bb-game bb-room">
      <PlayProvider value={play}>{ready && <Inside place={place} />}</PlayProvider>
    </div>
  );
}

function Inside({ place }: { place: PlacedPlace }) {
  const [visit, setVisit] = useState(0);
  const { shape, stop } = useSettled(place.stop);
  useRadio();
  const Room = roomOf(place);
  return (
    <Room
      key={`${visit} ${shape}`}
      place={{ ...place, stop }}
      onPurse={(change) => useGame.setState((s) => ({ purse: change(s.purse) }))}
      onGear={(gear) => useGame.setState({ gear })}
      onLeave={() => setVisit(visit + 1)}
      onReady={() => {}}
    />
  );
}

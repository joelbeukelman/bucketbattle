import { useCallback, useEffect, useRef, useState } from 'react';
import { play } from '../sound';

type Phase = 'open' | 'closing' | 'shut' | 'opening';
/** ms, matched in home.css. */
const CLOSE = 420;
const OPEN = 460;
/** Something is wrong with the 3D by then; better a late picture than none. */
const GIVE_UP = 12_000;

/** A drumhead drops over the screen between places, and lifts once the next one has really been drawn. */
export function useCurtain() {
  const [phase, setPhase] = useState<Phase>('shut');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, then: () => void) => void timers.current.push(setTimeout(then, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const lift = useCallback(() => {
    setPhase((p) => (p === 'shut' ? 'opening' : p));
    later(OPEN, () => setPhase((p) => (p === 'opening' ? 'open' : p)));
  }, []);
  /** Cover the screen, then change what is behind it. */
  const drop = useCallback((change: () => void) => {
    play('go');
    setPhase('closing');
    later(CLOSE, () => {
      setPhase('shut');
      // Let the closed drumhead reach the screen first: building the next place can hold a phone up for a second
      // or two the first time, and it should hold on a closed drum, not one caught half way.
      requestAnimationFrame(() => requestAnimationFrame(() => change()));
    });
  }, []);
  useEffect(() => {
    if (phase !== 'shut') return;
    const t = setTimeout(lift, GIVE_UP);
    return () => clearTimeout(t);
  }, [phase, lift]);
  return { phase, lift, drop };
}

export const Curtain = ({ phase }: { phase: Phase }) => (
  <div className={`curtain ${phase}`} role="status" aria-label={phase === 'shut' ? 'Loading' : undefined}>
    <div className="curtain-head" />
    <p>{phase === 'shut' && 'Setting up the drums'}</p>
  </div>
);

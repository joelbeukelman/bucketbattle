import { useEffect, useRef, useState } from 'react';
import { CLICK_EVERY, CLICKS_FIRST, CLICKS_MOST, createDrums, delayOf, heldUp, LATE_FROM, type Drums } from '@bb/battle';
import { useGame } from '../store';

/** Before the first click, so the sound is awake. */
const LEAD = 0.7;
const KEYS = ['f', 'j', ' ', 'enter'];

/**
 * Setting wireless headphones up (ADR-0006), for the game's pause menu and the studio: tap along with a click until it is clear how late you
 * hear it. Has its own sound. `pad` goes on the button you tap.
 */
export function useMeasure() {
  const known = useGame((s) => s.wireless);
  const setWireless = useGame((s) => s.setWireless);
  const [at, setAt] = useState<'menu' | 'tapping' | 'unsure' | 'wired'>('menu');
  const [taps, setTaps] = useState(0);
  const pad = useRef<HTMLButtonElement>(null);
  const run = useRef<{ drums: Drums; start: number; taps: number[]; timer: number } | null>(null);

  const stop = () => {
    clearTimeout(run.current?.timer);
    run.current?.drums.close();
    run.current = null;
  };
  useEffect(() => stop, []);

  const measure = async () => {
    stop();
    setTaps(0);
    setAt('tapping');
    // No delay taken off: that is what we are after.
    const drums = createDrums(false, 0);
    const mine = (run.current = { drums, start: Infinity, taps: [] as number[], timer: 0 });
    await drums.resume();
    if (run.current !== mine) return;
    mine.start = drums.clock() + LEAD;
    for (let i = 0; i < CLICKS_MOST; i++) drums.click(mine.start + i * CLICK_EVERY, false);
    mine.timer = window.setTimeout(() => finish(null), (LEAD + CLICKS_MOST * CLICK_EVERY) * 1000);
  };
  const finish = (delay: number | null) => {
    stop();
    if (delay === null) return setAt('unsure');
    const late = delay >= LATE_FROM;
    if (late || known) setWireless({ on: late, delay });
    setAt(late ? 'menu' : 'wired');
  };
  const tap = (stamp: number) => {
    const r = run.current;
    if (!r) return;
    pad.current?.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    const t = r.drums.now() - heldUp(stamp) - r.start;
    // You have to have heard a click or two to tap along.
    if (!(t > (CLICKS_FIRST - 0.5) * CLICK_EVERY)) return;
    r.taps.push(t);
    setTaps(r.taps.length);
    const delay = delayOf(r.taps);
    if (delay !== null) finish(delay);
  };
  const latest = useRef(tap);
  latest.current = tap;
  useEffect(() => {
    if (at !== 'tapping') return;
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      // Space and Enter still press Cancel when that is where you are.
      if (!KEYS.includes(key) || (key.length !== 1 || key === ' ' ? document.activeElement !== pad.current : false)) return;
      e.preventDefault();
      if (!e.repeat) latest.current(e.timeStamp);
    };
    // Nobody taps along in a hidden tab.
    const hide = () => document.hidden && (stop(), setAt('menu'));
    window.addEventListener('keydown', down);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('keydown', down);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [at]);
  /** Measured before, and late enough to turn on again without another go. */
  const worth = known !== null && known.delay >= LATE_FROM;
  const cancel = () => (stop(), setAt('menu'));
  return { at, known, worth, taps, pad, tap, measure, cancel, turn: (on: boolean) => known && setWireless({ ...known, on }) };
}

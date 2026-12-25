import { useEffect, useRef, useState } from 'react';
import { CLICK_EVERY, CLICKS_FIRST, CLICKS_MOST, createDrums, delayOf, heldUp, LATE_FROM, TAPS_NEEDED, type Drums } from '@bb/battle';
import { useGame } from '../store';

/** Before the first click, so the sound is awake. */
const LEAD = 0.7;
const KEYS = ['f', 'j', ' ', 'enter'];
const seconds = (t: number) => `${t.toFixed(2)} seconds`;

/**
 * Wireless headphones (ADR-0006): tap along with a click, and from then on the game waits for the sound to reach you. Has its own
 * sound, because everything else is held behind the pause menu.
 */
export function Headphones({ onBack }: { onBack: () => void }) {
  const known = useGame((s) => s.wireless);
  const setWireless = useGame((s) => s.setWireless);
  const [at, setAt] = useState<'menu' | 'tapping' | 'unsure' | 'wired'>('menu');
  const [taps, setTaps] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLButtonElement>(null);
  const run = useRef<{ drums: Drums; start: number; taps: number[]; timer: number } | null>(null);

  const stop = () => {
    clearTimeout(run.current?.timer);
    run.current?.drums.close();
    run.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => card.current?.querySelector<HTMLElement>('.primary, .phones-pad')?.focus(), [at]);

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

  const big = (label: string, onClick: () => void, primary = false) => (
    <button key={label} className={`bb-big ${primary ? 'primary' : ''}`} onClick={onClick}>
      {label}
    </button>
  );
  return (
    <div className="pause-card phones" ref={card}>
      <h2>Wireless headphones</h2>
      {at === 'tapping' ? (
        <>
          <p>Listen first, then tap with every click you hear.</p>
          <button ref={pad} className="phones-pad" onPointerDown={(e) => tap(e.timeStamp)} /* Screen readers press without a pointer. */ onClick={(e) => e.detail === 0 && tap(e.timeStamp)}>
            Tap
          </button>
          <div className="phones-taps" role="progressbar" aria-label="Taps" aria-valuemax={TAPS_NEEDED} aria-valuenow={Math.min(taps, TAPS_NEEDED)}>
            {Array.from({ length: TAPS_NEEDED }, (_, i) => <i key={i} className={i < taps ? 'got' : ''} />)}
          </div>
          {big('Cancel', () => (stop(), setAt('menu')))}
        </>
      ) : at === 'unsure' ? (
        <>
          <p role="status">Those taps were too uneven to measure. Listen to a few clicks, then tap with each one.</p>
          {big('Try again', measure, true)}
          {big('Back', () => setAt('menu'))}
        </>
      ) : at === 'wired' ? (
        <>
          <p role="status">Your sound isn’t late, so you don’t need this. The game plays as normal.</p>
          {big('Done', onBack, true)}
          {big('Measure again', measure)}
        </>
      ) : known?.on ? (
        <>
          <p role="status">
            <b>On.</b> You hear sound {seconds(known.delay)} late, and the notes wait for it. Your own drum is silent, because you would hear it late.
          </p>
          {big('Done', onBack, true)}
          {big('Measure again', measure)}
          {big('Turn off', () => setWireless({ ...known, on: false }))}
        </>
      ) : (
        <>
          <p>Bluetooth sound arrives late. Put your headphones on and tap along to a click for a few seconds, so the notes can wait for it. Your own drum will be silent.</p>
          {known && known.delay >= LATE_FROM ? big(`Turn on (${seconds(known.delay)})`, () => setWireless({ ...known, on: true }), true) : big('Start', measure, true)}
          {known && known.delay >= LATE_FROM && big('Measure again', measure)}
          {big('Back', onBack)}
        </>
      )}
    </div>
  );
}

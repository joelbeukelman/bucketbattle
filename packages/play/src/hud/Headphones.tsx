import { useEffect, useRef } from 'react';
import { TAPS_NEEDED } from '@bb/battle';
import { useMeasure } from './useMeasure';

const seconds = (t: number) => `${t.toFixed(2)} seconds`;

/** Wireless headphones (ADR-0006): tap along with a click, and from then on the game waits for the sound to reach you. */
export function Headphones({ onBack }: { onBack: () => void }) {
  const { at, known, worth, taps, pad, tap, measure, cancel, turn } = useMeasure();
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => card.current?.querySelector<HTMLElement>('.primary, .phones-pad')?.focus(), [at]);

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
          {big('Cancel', cancel)}
        </>
      ) : at === 'unsure' ? (
        <>
          <p role="status">Those taps were too uneven to measure. Listen to a few clicks, then tap with each one.</p>
          {big('Try again', measure, true)}
          {big('Back', cancel)}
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
          {big('Turn off', () => turn(false))}
        </>
      ) : (
        <>
          <p>Bluetooth sound arrives late. Put your headphones on and tap along to a click for a few seconds, so the notes can wait for it. Your own drum will be silent.</p>
          {known && worth ? big(`Turn on (${seconds(known.delay)})`, () => turn(true), true) : big('Start', measure, true)}
          {worth && big('Measure again', measure)}
          {big('Back', onBack)}
        </>
      )}
    </div>
  );
}

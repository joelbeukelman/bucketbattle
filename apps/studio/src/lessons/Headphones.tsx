import { useEffect, useRef, useState } from 'react';
import { TAPS_NEEDED } from '@bb/battle';
import { useGame, useMeasure } from '@bb/play';

const seconds = (t: number) => `${t.toFixed(2)} seconds`;

/** Wireless headphones play late. Set up here or in the game, it is one setting for this browser. `onOpen`: stop what is playing. */
export function HeadphonesButton({ onOpen }: { onOpen: () => void }) {
  const on = useGame((s) => !!s.wireless?.on);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn small" aria-haspopup="dialog" onClick={() => (onOpen(), setOpen(true))}>
        Headphones: {on ? 'on' : 'off'}
      </button>
      {open && <Dialog onClose={() => setOpen(false)} />}
    </>
  );
}

function Dialog({ onClose }: { onClose: () => void }) {
  const { at, known, worth, taps, pad, tap, measure, cancel, turn } = useMeasure();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => box.current?.showModal(), []);
  useEffect(() => box.current?.querySelector<HTMLElement>('.primary, .phones-pad')?.focus(), [at, known?.on]);
  const button = (label: string, onClick: () => void, primary = false) => (
    <button key={label} type="button" className={`btn ${primary ? 'primary' : ''}`} onClick={onClick}>
      {label}
    </button>
  );
  const close = () => box.current?.close();
  return (
    <dialog ref={box} className="phones" aria-labelledby="phones-title" onClose={onClose}>
      <h2 id="phones-title">Wireless headphones</h2>
      {at === 'tapping' ? (
        <>
          <p>Listen first, then tap with every click you hear.<span className="keys"> F, J and the space bar work too.</span></p>
          <button ref={pad} type="button" className="phones-pad" onPointerDown={(e) => tap(e.timeStamp)} /* Screen readers press without a pointer. */ onClick={(e) => e.detail === 0 && tap(e.timeStamp)}>
            Tap
          </button>
          <progress aria-label="Taps" max={TAPS_NEEDED} value={Math.min(taps, TAPS_NEEDED)} />
          <div className="rowwrap">{button('Cancel', cancel)}</div>
        </>
      ) : at === 'unsure' ? (
        <>
          <p role="status">Those taps were too uneven to measure. Listen to a few clicks, then tap with each one.</p>
          <div className="rowwrap">
            {button('Try again', measure, true)}
            {button('Back', cancel)}
          </div>
        </>
      ) : at === 'wired' ? (
        <>
          <p role="status">Your sound isn’t late, so you don’t need this. Lessons play as normal.</p>
          <div className="rowwrap">
            {button('Done', close, true)}
            {button('Measure again', measure)}
          </div>
        </>
      ) : known?.on ? (
        <>
          <p role="status">
            <b>On.</b> You hear sound {seconds(known.delay)} late, and lessons wait for it. While one plays, your own drum is silent, because you would hear it late.
          </p>
          <div className="rowwrap">
            {button('Done', close, true)}
            {button('Measure again', measure)}
            {button('Turn off', () => turn(false))}
          </div>
        </>
      ) : (
        <>
          <p>Bluetooth sound arrives late. Put your headphones on and tap along to a click for a few seconds, so the lesson can wait for it. The game in this browser uses the same setting.</p>
          <div className="rowwrap">
            {known && worth ? button(`Turn on (${seconds(known.delay)})`, () => turn(true), true) : button('Start', measure, true)}
            {worth && button('Measure again', measure)}
            {button('Close', close)}
          </div>
        </>
      )}
    </dialog>
  );
}

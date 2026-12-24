import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { FM } from '@bb/schema';
import { audio } from '../sound';
import { useGame } from '../store';
import { songsOf, stations } from './stations';

const along = (frequency: number) => `${((frequency - FM[0]) / (FM[1] - FM[0])) * 100}%`;

/** The game's own box, not the window: the studio also runs it in a phone-sized frame. */
function useFrame(root: RefObject<HTMLElement>, open: boolean) {
  const [frame, setFrame] = useState({ x: 0, y: 0, w: 0, h: 0, corners: '' });
  useLayoutEffect(() => {
    const el = root.current?.closest('.bb-game');
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setFrame({ x: r.x, y: r.y, w: r.width, h: r.height, corners: getComputedStyle(el).borderRadius });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // The frame can also move without changing size.
    if (open) for (const type of ['scroll', 'resize']) window.addEventListener(type, measure, true);
    return () => {
      ro.disconnect();
      for (const type of ['scroll', 'resize']) window.removeEventListener(type, measure, true);
    };
  }, [root, open]);
  return frame;
}

/** Keeps the station you chose playing, except while it is held. For whatever fills the screen. */
export function useRadio(held = false) {
  const station = useGame((s) => s.station);
  useEffect(() => audio.setStation(songsOf(station)), [station]);
  useEffect(() => {
    audio.holdRadio(held);
    return () => audio.holdRadio(false);
  }, [held]);
}

/** The radio you carry: tap the pill, then turn the dial or step through the stations. `compact` is a round button, for a top right corner. */
export function RadioPlayer({ compact = false }: { compact?: boolean }) {
  const tuned = useGame((s) => s.station);
  const root = useRef<HTMLDivElement>(null);
  const set = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const frame = useFrame(root, open);
  /** On a phone, either way up, the open radio takes the whole screen. */
  const low = frame.h <= 480;
  const full = low || frame.w <= 520;
  const on = tuned !== null;
  // Switched off, the set still shows where the needle was left.
  const [at, setAt] = useState(() => Math.max(0, stations.findIndex((s) => s.id === tuned)));
  const station = stations[at];

  const tune = (i: number) => {
    const next = (i + stations.length) % stations.length;
    setAt(next);
    useGame.getState().setStation(stations[next]!.id);
    audio.static();
  };
  const power = () => {
    useGame.getState().setStation(on ? null : station!.id);
    audio.tap();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range';
      if (e.key.toLowerCase() === 'r' && !typing && !e.metaKey && !e.ctrlKey && !useGame.getState().paused) setOpen((o) => !o);
      // Escape puts the radio away first; the next one pauses.
      if (e.key === 'Escape' && open) {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    const el = set.current;
    if (!open || !full || !el) return;
    el.showModal();
    // Nobody wanders into a battle behind the radio.
    useGame.getState().setTarget(null);
    return () => el.close();
  }, [open, full]);

  if (!station) return null;
  return (
    <div
      className={`radio ${on ? 'on' : ''} ${compact ? 'compact' : ''}`}
      ref={root}
      style={{ '--station': on ? station.color : '#9a9aa3' } as CSSProperties}
      // Space and the arrows work the radio here, not the player.
      onKeyDown={(e) => !['Escape', 'r', 'R'].includes(e.key) && e.stopPropagation()}
    >
      {open && (
        <dialog key={full ? 'full' : 'small'} ref={set} className={`radio-set ${low ? 'low' : ''}`} open={!full} style={full ? ({ left: frame.x, top: frame.y, width: frame.w, height: frame.h, borderRadius: frame.corners, '--key': `${Math.min(72, Math.max(60, frame.w * 0.18))}px` } as CSSProperties) : undefined} aria-label="Radio" onCancel={() => setOpen(false)} onClick={(e) => full && e.target === e.currentTarget && setOpen(false)}>
          {full && (
            <button className="radio-close" onClick={() => setOpen(false)} aria-label="Close the radio">
              <Chevron d="M6 6l12 12M18 6L6 18" />
            </button>
          )}
          <div className="radio-face">
            <strong>{on ? station.name : 'Radio off'}</strong>
            <span>
              {station.frequency.toFixed(1)} FM{on && ` · ${station.style}`}
            </span>
            <div className="radio-dial">
              {stations.map((s) => (
                <i key={s.id} style={{ left: along(s.frequency) }} />
              ))}
              <b style={{ left: along(station.frequency) }} />
              <input type="range" min={0} max={stations.length - 1} value={at} onChange={(e) => tune(Number(e.target.value))} aria-label="Station" aria-valuetext={station.name} />
            </div>
          </div>
          <div className="radio-keys">
            <button onClick={() => tune(at - 1)} aria-label="Previous station">
              <Chevron d="M15 5l-7 7 7 7" />
            </button>
            <button className="power" onClick={power}>
              {on ? 'Turn off' : 'Turn on'}
            </button>
            <button onClick={() => tune(at + 1)} aria-label="Next station">
              <Chevron d="M9 5l7 7-7 7" />
            </button>
          </div>
        </dialog>
      )}
      <button className="radio-pill" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Radio, ${on ? station.name : 'off'}`}>
        <span className="radio-bars" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        {!compact && <span className="radio-name">{on ? station.name : 'Radio off'}</span>}
      </button>
    </div>
  );
}

const Chevron = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

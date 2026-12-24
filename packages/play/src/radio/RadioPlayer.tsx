import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { FM } from '@bb/schema';
import { audio } from '../sound';
import { useGame } from '../store';
import { stations } from './stations';

const along = (frequency: number) => `${((frequency - FM[0]) / (FM[1] - FM[0])) * 100}%`;

/** The radio you carry: tap the pill, then turn the dial or step through the stations. */
export function RadioPlayer() {
  const tuned = useGame((s) => s.station);
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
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
      if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) setOpen((o) => !o);
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  if (!station) return null;
  return (
    <div
      className={`radio ${on ? 'on' : ''}`}
      ref={root}
      style={{ '--station': on ? station.color : '#9a9aa3' } as CSSProperties}
      // Space and the arrows work the radio here, not the player.
      onKeyDown={(e) => !['Escape', 'r', 'R'].includes(e.key) && e.stopPropagation()}
    >
      {open && (
        <div className="radio-set" role="group" aria-label="Radio">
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
        </div>
      )}
      <button className="radio-pill" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Radio, ${on ? station.name : 'off'}`}>
        <span className="radio-bars" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        {on ? station.name : 'Radio off'}
      </button>
    </div>
  );
}

const Chevron = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

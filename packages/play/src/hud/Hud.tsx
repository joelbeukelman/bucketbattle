import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { winsNeeded } from '@bb/battle';
import { usePlay } from '../play-world';
import { live, useGame } from '../store';
import { MapView } from './MapView';

/** Wins the HUD has already reacted to. It unmounts during battles, so this outlives it. */
let announced: ReadonlySet<string> = new Set();

/** U4: stats on the top edge, actions bottom-right in thumb reach (U2), world in the middle. */
export function Hud({ onNext }: { onNext?: () => void }) {
  const { encounters, world } = usePlay();
  const root = useRef<HTMLDivElement>(null);
  // Sized from the game's own box, not the window: the studio also runs it in a phone-sized frame.
  const [box, setBox] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(root.current!);
    return () => ro.disconnect();
  }, []);
  const nearby = useGame((s) => s.nearbyEncounter);
  const mapOpen = useGame((s) => s.mapOpen);
  const toast = useGame((s) => s.toast);
  const encounter = encounters.find((e) => e.id === nearby);

  const won = useGame((s) => s.won);
  const needed = encounter ? winsNeeded(encounters, encounter, won) : 0;
  const open = !!encounter && !needed;

  // Coming back from a win that opened a boss: say so once.
  const wins = useRef(announced);
  useEffect(() => {
    if (won === wins.current) return;
    const before = wins.current;
    announced = won;
    wins.current = won;
    if (won.size <= before.size) return;
    const boss = encounters.find((e) => e.boss && !won.has(e.id) && !winsNeeded(encounters, e, won) && winsNeeded(encounters, e, before));
    if (boss) useGame.getState().showToast(`${boss.label} is ready to battle you`);
  }, [won, encounters]);

  const interact = () => {
    if (encounter && !needed) useGame.getState().setBattle(encounter.id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'e' || k === ' ') interact();
      if (k === 'm' || k === 'b') useGame.getState().toggleMap();
      if (k === 'escape') useGame.getState().toggleMap(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [encounter, needed]);

  return (
    <div className="hud" ref={root}>
      <div className="hud-top">
        <div className="hud-chip">{world.name}</div>
        <div className="hud-minimap">
          <MapView size={box.w < 500 ? 104 : 150} />
        </div>
      </div>

      <div className="hud-arrow" ref={(el) => void (live.arrow = el)} />

      {encounter && (
        <div className={`hud-prompt ${needed ? 'locked' : ''}`}>
          {needed ? (
            <>
              <strong>{encounter.label}</strong> is a boss. Win {needed} more {needed === 1 ? 'battle' : 'battles'} first
            </>
          ) : (
            <>
              <strong>{encounter.label}</strong> {won.has(encounter.id) ? 'wants a rematch' : 'is playing'}. Tap <span className="key">A</span> to battle
            </>
          )}
        </div>
      )}
      {onNext && (
        <button className="hud-next" onClick={onNext}>
          Go to the next level
        </button>
      )}
      {toast && <div className="hud-toast">{toast}</div>}

      <div className="hud-buttons">
        <button className="hud-btn hud-btn-b" onPointerDown={(e) => (e.stopPropagation(), useGame.getState().toggleMap())} aria-label="Map">
          B
        </button>
        <button
          className="hud-btn hud-btn-a"
          style={{ '--glow': open ? 1 : 0 } as CSSProperties}
          disabled={!open}
          onPointerDown={(e) => (e.stopPropagation(), interact())}
          aria-label="Battle"
        >
          A
        </button>
      </div>

      {mapOpen && (
        <div className="hud-fullmap" onPointerDown={() => useGame.getState().toggleMap(false)}>
          <div className="hud-fullmap-card" onPointerDown={(e) => e.stopPropagation()}>
            <MapView size={Math.max(120, Math.min(box.w, box.h) - 64)} full />
            <p>Tap the map to walk there · B / M to close</p>
          </div>
        </div>
      )}
    </div>
  );
}

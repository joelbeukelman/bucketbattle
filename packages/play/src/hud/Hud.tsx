import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { winsNeeded } from '@bb/battle';
import { usePlay } from '../play-world';
import { live, useGame } from '../store';
import { setMuted } from '../sound';
import { PauseButton } from './Pause';
import { MapView } from './MapView';
import { VIEW_NAMES } from '../scene/views';
import { RadioPlayer } from '../radio/RadioPlayer';
import { FansIcon, SoundIcon, TipsIcon, ViewIcon } from './icons';
import { Stars } from './Stars';
import { fansOf, starsOf } from '../career';
import { tipsOf } from '../purse';

/** Wins the HUD has already reacted to. It unmounts during battles, so this outlives it. */
let announced: ReadonlySet<string> = new Set();

/** The level on a phone: its number, in a ring with a piece for each tier, lit up to the one you are on. */
function LevelRing({ name, tier, tiers }: { name: string; tier: number; tiers: number }) {
  const gap = tiers > 1 ? 0.22 : 0;
  const ring = { cx: 24, cy: 24, r: 21, pathLength: tiers, strokeDashoffset: -gap / 2, transform: 'rotate(-90 24 24)' };
  return (
    <div className="hud-ring" role="img" aria-label={tiers > 1 ? `${name}, tier ${tier} of ${tiers}` : name}>
      <svg viewBox="0 0 48 48" aria-hidden>
        <circle {...ring} strokeDasharray={`${1 - gap} ${gap}`} />
        {tiers > 1 && <circle {...ring} className="lit" strokeDasharray={`${`${1 - gap} ${gap} `.repeat(tier)}0 ${tiers}`} />}
      </svg>
      {name.match(/\d+/)?.[0] ?? name[0]}
    </div>
  );
}

/** U4: stats on the top edge, actions bottom-right in thumb reach (U2), world in the middle. */
export function Hud({ onNext, away = false }: { onNext?: () => void; /** Fades out while the camera flies into a battle. */ away?: boolean }) {
  const { encounters, world, tier } = usePlay();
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
  const muted = useGame((s) => s.muted);
  const paused = useGame((s) => s.paused);
  const view = useGame((s) => s.view);
  const toast = useGame((s) => s.toast);
  const encounter = encounters.find((e) => e.id === nearby);

  const won = useGame((s) => s.won);
  const needed = encounter ? winsNeeded(encounters, encounter, won) : 0;
  const best = useGame((s) => s.best);
  const fans = fansOf({ won, best });
  const purse = useGame((s) => s.purse);
  const tips = tipsOf({ won, best, purse });
  /** A boss who won't take you on yet still plays your old battles. */
  const old = !!encounter && encounter.songs.length > 1;
  const open = !!encounter && (!needed || old);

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

  const changeView = () => {
    const g = useGame.getState();
    if (g.battle) return;
    g.changeView();
    const { view } = useGame.getState();
    const how = matchMedia('(pointer: coarse)').matches ? 'Two fingers' : 'Right-drag';
    g.showToast(`${VIEW_NAMES[view]}. ${how} to ${view === 'city' ? 'slide the view' : 'look around'}`);
  };

  const interact = () => {
    if (open && !useGame.getState().battle) useGame.getState().setBattle(encounter.id);
  };

  useEffect(() => {
    if (away || paused) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'e' || k === ' ') interact();
      if (k === 'v' && !e.repeat) changeView();
      if (k === 'm' || k === 'b') useGame.getState().toggleMap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [encounter, open, away, paused]);

  return (
    <div className={`hud ${away ? 'away' : ''}`} ref={root}>
      <div className="hud-top">
        <div className="hud-left">
          <div className="hud-tools">
            <PauseButton />
            <button className="hud-sound" onClick={() => setMuted(!muted)} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
              <SoundIcon muted={muted} />
            </button>
            <button className="hud-view" onClick={changeView} aria-label={`Change view. Now: ${VIEW_NAMES[view]}`}>
              <ViewIcon view={view} />
            </button>
          </div>
          <div className="hud-chips">
          <LevelRing name={world.name} tier={world.tiers.indexOf(tier) + 1} tiers={world.tiers.length} />
          <div className="hud-chip hud-level">
            {world.name}
            {world.tiers.length > 1 && <small>Tier {world.tiers.indexOf(tier) + 1} of {world.tiers.length}</small>}
          </div>
          {fans > 0 && (
            <div className="hud-chip hud-fans" role="img" aria-label={`${fans} fans, ${tips} tips`}>
              <FansIcon />
              {fans}
              <TipsIcon />
              {tips}
            </div>
          )}
          </div>
        </div>
        <div className="hud-minimap">
          <MapView size={box.w < 500 ? 104 : 150} />
        </div>
      </div>

      <div className="hud-arrow" ref={(el) => void (live.arrow = el)} />

      {encounter && (
        <div className={`hud-prompt ${needed ? 'locked' : ''}`}>
          {needed ? (
            <>
              <strong>{encounter.label}</strong> is a boss. Win {needed} more {needed === 1 ? 'battle' : 'battles'} first{old && <>, or tap <span className="key">A</span> to replay an old one</>}
            </>
          ) : (
            <>
              <strong>{encounter.label}</strong> {won.has(encounter.id) ? <><Stars n={starsOf(encounter.id, { won, best })} /> wants a rematch</> : 'is playing'}. Tap <span className="key">A</span> to battle
            </>
          )}
        </div>
      )}
      <div className="hud-dock">
        {onNext && (
          <button className="hud-next" onClick={onNext}>
            Go to the next level
          </button>
        )}
        <RadioPlayer />
      </div>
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
            <MapView size={Math.max(120, Math.min(box.w - 56, box.h - 120))} full />
            <p>Tap the map to walk there, or <span className="key">B</span> to close</p>
          </div>
        </div>
      )}
    </div>
  );
}

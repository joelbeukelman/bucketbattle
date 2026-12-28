import { useEffect, useRef, useState } from 'react';
import { winsNeeded } from '@bb/battle';
import type { PlaceKind } from '@bb/schema';
import { takesYouOn, usePlay } from '../play-world';
import { live, occupied, useGame } from '../store';
import { PauseButton } from './Pause';
import { drawDoor } from './draw-map';
import { MapView } from './MapView';
import { nextView, VIEW_NAMES, type View } from '../scene/views';
import { look } from './look';
import { RadioPlayer } from '../radio/RadioPlayer';
import { FansIcon, TipsIcon, ViewIcon } from './icons';
import { Stars } from './Stars';
import { fansOf, starsOf } from '../career';
import { tipsOf } from '../purse';
import { canPerform, cornerId } from '../busk';

/** Wins the HUD has already reacted to. It unmounts during battles, so this outlives it. */
let announced: ReadonlySet<string> = new Set();

/** The level on a phone: its number, in a ring with a piece for each tier, lit up to the one you are on. */
function LevelRing({ name, tier, tiers }: { name: string; tier: number; tiers: number }) {
  const gap = tiers > 1 ? 0.22 : 0;
  const ring = { cx: 24, cy: 24, r: 21, pathLength: tiers, strokeDashoffset: -gap / 2, transform: 'rotate(-90 24 24)' };
  return (
    <div className="hud-ring" aria-hidden>
      <svg viewBox="0 0 48 48" aria-hidden>
        <circle {...ring} strokeDasharray={`${1 - gap} ${gap}`} />
        {tiers > 1 && <circle {...ring} className="lit" strokeDasharray={`${`${1 - gap} ${gap} `.repeat(tier)}0 ${tiers}`} />}
      </svg>
      {name.match(/\d+/)?.[0] ?? name[0]}
    </div>
  );
}

/** The same marker as on the map. */
function DoorIcon({ kind }: { kind: PlaceKind }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    ctx.clearRect(0, 0, 54, 54);
    drawDoor(ctx, kind, 27, 27, 23);
  }, [kind]);
  return <canvas ref={canvas} width={54} height={54} aria-hidden />;
}

/** What the markers on the big map mean: only those that are on it. */
function Legend() {
  const { encounters, places } = usePlay();
  const { won } = useGame.getState();
  const free = encounters.filter((e) => !winsNeeded(encounters, e, won));
  const rows = [
    free.some((e) => !won.has(e.id)) && (['battle', 'Battle'] as const),
    encounters.some((e) => canPerform(encounters, e, won)) && (['busk', 'Street perform'] as const),
    ...places.map((p) => [p.kind, p.label] as const),
  ].filter((r) => !!r);
  return (
    <small className="hud-legend">
      {rows.map(([kind, label]) => (
        <span key={label}>
          {kind === 'battle' || kind === 'busk' ? <i className={`to-${kind}`} /> : <DoorIcon kind={kind} />}
          {label}
        </span>
      ))}
    </small>
  );
}

/** A badge fits three figures: past that it says 1k, 12k. */
const short = (n: number) => (n < 1000 ? `${n}` : `${Math.floor(n / 1000)}k`);

/**
 * The level, with your fans on it as a badge. Fans and tips stay out of the way until you tap it; they put themselves away again after a
 * few seconds, or at a tap anywhere else.
 */
function Status({ name, tier, tiers, fans, tips }: { name: string; tier: number; tiers: number; fans: number; tips: number }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const t = setTimeout(() => setOpen(false), 5000);
    addEventListener('pointerdown', off, true);
    return () => {
      clearTimeout(t);
      removeEventListener('pointerdown', off, true);
    };
  }, [open]);
  const where = tiers > 1 ? `${name}, season ${tier} of ${tiers}` : name;
  const counts = `${fans} ${fans === 1 ? 'fan' : 'fans'}, ${tips} ${tips === 1 ? 'tip' : 'tips'}`;
  return (
    <div className="hud-status-wrap" ref={wrap}>
      <button
        className="hud-status"
        aria-expanded={open}
        aria-label={`${where}. ${counts}`}
        onClick={(e) => {
          if (e.detail) e.currentTarget.blur();
          setOpen((o) => !o);
        }}
      >
        <LevelRing name={name} tier={tier} tiers={tiers} />
        <span className="hud-chip hud-level" aria-hidden>
          {name}
          {tiers > 1 && <small>Season {tier} of {tiers}</small>}
        </span>
        {fans > 0 && (
          <b className="hud-badge" key={fans} aria-hidden>
            {short(fans)}
          </b>
        )}
      </button>
      {open && (
        <div className="hud-chip hud-fans" role="status" aria-label={counts}>
          <FansIcon />
          {fans} {fans === 1 ? 'fan' : 'fans'}
          <TipsIcon />
          {tips} {tips === 1 ? 'tip' : 'tips'}
        </div>
      )}
    </div>
  );
}

/** How you look at the street: shows the view you are in, and a tap moves on to the next (the V key does the same). */
function ViewButton() {
  const view = useGame((s) => s.view);
  const next: View = nextView(view);
  return (
    <button
      className="hud-view"
      aria-label={`${VIEW_NAMES[view]}. Switch to ${VIEW_NAMES[next]}`}
      onClick={(e) => {
        if (e.detail) e.currentTarget.blur();
        look(next);
      }}
    >
      <ViewIcon view={view} />
    </button>
  );
}

/** U4: the street is the interface. Pause, level and map on the top edge, the radio below, and an offer to battle when there is one. */
export function Hud({ onNext, away = false }: { onNext?: () => void; /** Fades out while the camera flies into a battle. */ away?: boolean }) {
  const { encounters, places, world, tier } = usePlay();
  const root = useRef<HTMLDivElement>(null);
  // Sized from the game's own box, not the window: the studio also runs it in a phone-sized frame.
  const [box, setBox] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(root.current!);
    return () => ro.disconnect();
  }, []);
  const nearby = useGame((s) => s.nearbyEncounter);
  const at = useGame((s) => s.nearbyPlace);
  const door = places.find((p) => p.id === at);
  const mapOpen = useGame((s) => s.mapOpen);
  const paused = useGame((s) => s.paused);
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
  const open = !!encounter && takesYouOn(encounters, encounter, won);

  /** Their corner is yours, and they are there to play along with (ADR-0022): always, tipped or not. */
  const yours = !!encounter && canPerform(encounters, encounter, won);
  /** The crowd here has tipped you since your last battle: you play for fun. */
  const paid = yours && purse.busked.includes(cornerId(encounter.id));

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

  const enter = () => door && useGame.getState().visit(door.id);
  const interact = () => {
    if (door) return enter();
    if (open && !useGame.getState().battle) useGame.getState().setBattle(encounter.id);
  };

  const busk = () => {
    if (yours && !occupied(useGame.getState())) useGame.getState().setBusking(encounter.id);
  };

  useEffect(() => {
    if (away || paused) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'e' || k === ' ') interact();
      if ((k === 'p' || k === 'b') && !e.repeat) busk();
      if (k === 'v' && !e.repeat && !useGame.getState().battle) look(nextView(useGame.getState().view));
      if (k === 'm') useGame.getState().toggleMap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [encounter, door, open, yours, away, paused]);

  return (
    <div className={`hud ${away ? 'away' : ''}`} ref={root}>
      <div className="hud-top">
        <div className="hud-left">
          <PauseButton />
          <Status name={world.name} tier={world.tiers.indexOf(tier) + 1} tiers={world.tiers.length} fans={fans} tips={tips} />
          <ViewButton />
        </div>
        <button
          className="hud-minimap"
          aria-label="Map"
          onClick={(e) => {
            // Left in focus, the space bar would open the map again and not start a battle.
            if (e.detail) e.currentTarget.blur();
            useGame.getState().toggleMap(true);
          }}
        >
          <MapView size={box.w < 560 || box.h < 480 ? 68 : 116} />
        </button>
      </div>

      <div className="hud-way">
        <div className="hud-arrow" ref={(el) => void (live.arrow = el)} />
      </div>

      <div className="hud-low">
        {door && (
          <div className="hud-prompt">
            <p>
              <strong>{door.label}</strong>
            </p>
            <button className="hud-battle" onClick={enter}>
              Go in
            </button>
          </div>
        )}
        {encounter && !door && (
          <div className={`hud-prompt ${needed ? 'locked' : ''}`}>
            <p>
              {/* The name and its stars stay together: a line break between them reads as two things. */}
              <span className="hud-who">
                <strong>{encounter.label}</strong>
                {won.has(encounter.id) && !needed && (
                  <>
                    {' '}
                    <Stars n={starsOf(encounter.id, { won, best })} />
                  </>
                )}
              </span>{' '}
              {needed ? (
                `is this season’s boss. Win ${needed} more ${needed === 1 ? 'battle' : 'battles'} first${old ? ', or replay an old one' : ''}.`
              ) : won.has(encounter.id) ? (
                paid ? 'has tipped you. Play for fun, or win tips again after a battle.' : 'will back you up. Street perform here for tips.'
              ) : (
                'is ready when you are'
              )}
            </p>
            {(yours || open) && (
              <div className="hud-prompt-actions">
                {open && (
                  <button className={yours ? 'bb-quiet' : 'hud-battle'} onClick={interact}>
                    {needed ? 'Replay' : won.has(encounter.id) ? 'Rematch' : 'Battle'}
                  </button>
                )}
                {/* On a corner you have won, playing there is the thing to do: the rematch steps back. */}
                {yours && (
                  <button className="hud-battle" onClick={busk}>
                    Street perform
                  </button>
                )}
              </div>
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
      </div>
      {toast && <div className="hud-toast">{toast}</div>}

      {mapOpen && (
        <div className="hud-fullmap" onPointerDown={() => useGame.getState().toggleMap(false)}>
          <div className="hud-fullmap-card" onPointerDown={(e) => e.stopPropagation()}>
            <MapView size={Math.max(120, box.w > box.h ? Math.min(box.w - 340, box.h - 76) : Math.min(box.w - 56, box.h - 120))} full />
            <div>
              <p>
                Tap a place to walk there
                <Legend />
              </p>
              <button className="bb-quiet" onClick={() => useGame.getState().toggleMap(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

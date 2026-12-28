import { useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterDef, WorldDef } from '@bb/schema';
import { randomLook } from '@bb/characters';
import { PlayProvider, type PlayWorld } from '../play-world';
import { SoundIcon, BackIcon } from '../hud/icons';
import { carrying, fansOf, playerDrums, starCount, sticksOf, type Gear } from '../career';
import { EMPTY, type Purse } from '../purse';
import { latest, lookOf, POCKET, useSaves, type SavedGame } from '../saves';
import { audio, play, setMuted } from '../sound';
import { useGame } from '../store';
import { RadioPlayer, useRadio } from '../radio/RadioPlayer';
import { bare, Creator, shotOf, type Tab } from './Creator';
import { FrontStage, type Reaction } from './FrontStage';
import { ThumbStudio, Thumb } from './thumbs';
import { Wordmark } from './Wordmark';
import '../play.css';
import './home.css';

export interface HomeProps {
  /** The first level: its corner is the stage, its musician the company. */
  play: PlayWorld;
  /** What a level is called. */
  levelName: (world: string) => string;
  onPlay: (game: string) => void;
  onStart: (who: string) => void;
  /** Came here from the pause menu to change how this game's player looks. */
  dressing?: SavedGame;
  /** Open the creator on this tab, as asked for in the pause menu. */
  dressingTab?: Tab;
  /** The level `dressing` is on. */
  drum?: WorldDef['playerInstrument'];
  onReady: () => void;
}

type Screen =
  | { at: 'menu' }
  /** Choosing who to start a new game with. */
  | { at: 'who' }
  | { at: 'games' }
  /** `id` is the character being changed; none means a new one, kept as a draft until it's done. */
  | { at: 'create'; id?: string; from: 'menu' | 'who' | 'game' };

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const progress = (g: SavedGame) => (g.won.length ? `${plural(starCount(g), 'star')}, ${plural(fansOf(g), 'fan')}` : 'no wins yet');
const day = 86_400_000;
const when = (t: number) => {
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / day + 0.5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
};

export function Home({ play: world, levelName, onPlay, onStart, dressing, dressingTab, drum = world.world.playerInstrument, onReady }: HomeProps) {
  const saves = useSaves();
  const { games, characters, draft } = saves;
  const pocket = world.player;
  const [screen, setScreen] = useState<Screen>(dressing ? { at: 'create', id: dressing.who === POCKET ? undefined : dressing.who, from: 'game' } : { at: 'menu' });
  const [tab, setTab] = useState<Tab>(dressing && dressingTab ? dressingTab : 'outfit');
  const [reaction, setReaction] = useState<Reaction | null>(null);
  /** What the creator is working on. */
  const [editing, setEditing] = useState<CharacterDef>(() => (dressing ? lookOf(dressing.who, characters, pocket) : pocket));
  const [who, setWho] = useState<string>(() => characters.at(-1)?.id ?? POCKET);
  const view = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const spin = useRef(0);
  const muted = useGame((s) => s.muted);
  const [gear, setGear] = useState<Gear | undefined>(dressing?.gear);
  const [purse, setPurse] = useState<Purse>(dressing?.purse ?? EMPTY);
  /** What you have won stays yours in every game. */
  const fans = Math.max(0, ...games.map(fansOf));
  const recent = latest(games);
  const last = recent[0];

  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('pointerup', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('pointerup', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
  // One radio for all your games here: every record you have bought in any of them.
  const records = useMemo(() => [...new Set(games.flatMap((g) => g.purse.records))], [games]);
  useRadio(false, records);
  const radio = useGame((s) => s.station !== null);
  // Two songs at two speeds is noise: while the radio is on, the musician here only mimes.
  useEffect(() => audio.setBandLevel(radio ? 0 : screen.at === 'create' ? 0.16 : 0.42), [screen.at, radio]);
  // The next screen starts at its own first control, for keys and screen readers.
  const shown = useRef(screen.at);
  useEffect(() => {
    if (shown.current === screen.at) return;
    shown.current = screen.at;
    panel.current?.querySelector<HTMLElement>('h2, [aria-selected=true], button')?.focus({ preventScroll: true });
  }, [screen.at]);

  const go = (to: Screen) => {
    play('pick');
    setScreen(to);
  };
  const back = () => {
    play('back');
    if (screen.at !== 'create') return setScreen({ at: 'menu' });
    if (screen.from === 'game') return onPlay(dressing!.id);
    setScreen({ at: screen.from });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && screen.at !== 'menu' && back();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const create = (from: 'menu' | 'who') => {
    const look = draft ?? randomLook(pocket);
    setEditing(look);
    saves.setDraft(look);
    setTab('outfit');
    go({ at: 'create', from });
    setReaction({ gesture: 'wave' });
  };
  const edit = (id: string) => {
    setEditing(lookOf(id, characters, pocket));
    setTab('outfit');
    go({ at: 'create', id, from: 'who' });
  };
  const change = (look: CharacterDef, r?: Reaction) => {
    setEditing(look);
    if (r) setReaction({ ...r });
    if (screen.at === 'create' && screen.from !== 'game' && !screen.id) saves.setDraft(look);
  };
  /** Store the character on show and forget the draft. */
  const keep = () => {
    if (screen.at !== 'create') return POCKET;
    const id = saves.keep({ ...editing, name: editing.name.trim() }, screen.id);
    if (!screen.id && screen.from !== 'game') saves.setDraft(null);
    return id;
  };
  const finish = () => {
    if (screen.at !== 'create') return;
    const id = keep();
    setReaction({ gesture: 'cheer', mood: 'thrilled' });
    if (screen.from === 'game') {
      saves.update(dressing!.id, { who: id, gear, purse });
      return onPlay(dressing!.id);
    }
    if (!screen.id) return onStart(id);
    play('close');
    setWho(id);
    setScreen({ at: 'who' });
  };

  // Kept the same object until something changes, so the character isn't rebuilt for nothing.
  const dressed = useMemo(() => (tab === 'drums' && gear ? carrying(editing, sticksOf(gear, purse)) : bare(editing, tab)), [editing, tab, gear, purse]);
  const onShow = screen.at === 'create' ? dressed : screen.at === 'who' ? lookOf(who, characters, pocket) : lookOf(last?.who ?? characters.at(-1)?.id ?? POCKET, characters, pocket);

  // Turn the character round with a finger, a mouse or the arrow keys.
  const drag = useRef<number | null>(null);
  const turning = screen.at === 'create';

  return (
    <div className={`bb-game home at-${screen.at}`}>
      <ThumbStudio>
        <div className="home-stage">
          <PlayProvider value={world}>
            <FrontStage look={onShow} shot={screen.at === 'create' ? shotOf(tab) : 'pair'} view={view} spin={spin} reaction={reaction} onReady={onReady} />
          </PlayProvider>
        </div>
        <div
          className="home-view"
          ref={view}
          {...(turning && { role: 'slider', tabIndex: 0, 'aria-label': 'Turn your character', 'aria-valuenow': 0, 'aria-valuetext': 'Use the left and right arrow keys' })}
          onPointerDown={(e) => {
            if (!turning) return;
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current === null) return;
            spin.current += (e.clientX - drag.current) * 0.012;
            drag.current = e.clientX;
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            if (turning && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) spin.current += e.key === 'ArrowLeft' ? -0.4 : 0.4;
          }}
        />

        {screen.at === 'create' ? (
          <div className="creator" ref={panel}>
            <Creator
              look={editing}
              tab={tab}
              onTab={(t) => {
                setTab(t);
                spin.current = 0;
              }}
              onChange={change}
              roll={() => randomLook(pocket)}
              onBack={back}
              done={screen.from === 'game' ? 'Back to the game' : screen.id ? 'Save changes' : 'Start playing'}
              onDone={finish}
              fans={fans}
              kit={gear && { gear, onGear: setGear, purse, onPurse: setPurse, drums: playerDrums(drum, gear, purse) }}
              onKeep={
                screen.from !== 'game' && !screen.id
                  ? () => {
                      play('close');
                      setWho(keep());
                      setReaction({ gesture: 'wave' });
                      setScreen({ at: 'who' });
                    }
                  : undefined
              }
            />
          </div>
        ) : (
          <div className="home-panel" ref={panel}>
            {screen.at === 'menu' && (
              <>
                <Wordmark />
                <nav className="home-actions" aria-label="Main menu">
                  {last && (
                    <button className="bb-big primary" onClick={() => onPlay(last.id)}>
                      Continue
                      <small>
                        {lookOf(last.who, characters, pocket).name}, {levelName(last.world)}, {progress(last)}
                      </small>
                    </button>
                  )}
                  <button className={`bb-big ${last ? '' : 'primary'}`} onClick={() => go({ at: 'who' })}>
                    New game
                  </button>
                  <button className="bb-big" onClick={() => create('menu')}>
                    {draft ? 'Finish your character' : 'Create a character'}
                  </button>
                  {games.length > 0 && (
                    <button className="bb-plain" onClick={() => go({ at: 'games' })}>
                      Saved games ({games.length})
                    </button>
                  )}
                </nav>
                {!saves.kept && <p className="home-warning">This browser isn’t letting the game save. You can play, but your progress will be gone when you close the page.</p>}
              </>
            )}
            {screen.at === 'who' && (
              <Sheet title="Who’s playing?" onBack={back}>
                <div className="tiles people">
                  <button className="tile new" onClick={() => create('who')}>
                    <b aria-hidden="true">+</b>
                    <span>{draft ? 'Finish yours' : 'Create one'}</span>
                  </button>
                  {[...characters].reverse().concat({ id: POCKET, look: pocket }).map((c) => (
                    <button
                      key={c.id}
                      className="tile"
                      aria-pressed={c.id === who}
                      onClick={() => {
                        play('pick');
                        setWho(c.id);
                        setReaction({ gesture: 'wave' });
                      }}
                    >
                      <Thumb def={c.look} area="head" />
                      <span>{c.look.name}</span>
                    </button>
                  ))}
                </div>
                <button className="bb-big primary" onClick={() => (setReaction({ gesture: 'cheer' }), onStart(who))}>
                  Play as {lookOf(who, characters, pocket).name}
                </button>
                {who !== POCKET && (
                  <div className="row">
                    <button className="bb-plain" onClick={() => edit(who)}>
                      Change how they look
                    </button>
                    {!games.some((g) => g.who === who) && (
                      <Delete
                        key={who}
                        what={lookOf(who, characters, pocket).name}
                        onDelete={() => {
                          saves.forget(who);
                          setWho(POCKET);
                        }}
                      />
                    )}
                  </div>
                )}
              </Sheet>
            )}
            {screen.at === 'games' && (
              <Sheet title="Saved games" onBack={back}>
                {recent.length ? (
                  <ul className="games">
                    {recent.map((g) => {
                      const look = lookOf(g.who, characters, pocket);
                      return (
                        <li key={g.id}>
                          <button className="game" onClick={() => onPlay(g.id)}>
                            <Thumb def={look} area="head" />
                            <span>
                              <b>{look.name}</b>
                              {levelName(g.world)}
                              <br />
                              {progress(g)}, played {when(g.updated)}
                            </span>
                          </button>
                          <Delete what={`${look.name}’s game`} onDelete={() => saves.remove(g.id)} />
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <button className="bb-big primary" onClick={() => go({ at: 'who' })}>
                    Start a new game
                  </button>
                )}
              </Sheet>
            )}
          </div>
        )}
        {screen.at !== 'create' && (
          <div className="home-corner">
            <button className="round" onClick={() => setMuted(!muted)} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
              <SoundIcon muted={muted} />
            </button>
            <RadioPlayer compact records={records} />
          </div>
        )}
      </ThumbStudio>
    </div>
  );
}

function Sheet({ title, onBack, children }: { title: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <section className="sheet" aria-label={title}>
      <header>
        <button className="round" onClick={onBack} aria-label="Back">
          <BackIcon />
        </button>
        <h2 tabIndex={-1}>{title}</h2>
      </header>
      {children}
    </section>
  );
}

/** Asks once, in place. */
function Delete({ what, onDelete }: { what: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button className="bb-plain" onClick={() => (play('back'), setAsking(true))} aria-label={`Delete ${what}`}>
        Delete
      </button>
    );
  return (
    <span className="ask" role="group" aria-label={`Delete ${what}?`}>
      <button className="bb-plain danger" autoFocus onClick={() => (play('back'), onDelete())}>
        Delete for good
      </button>
      <button className="bb-plain" onClick={() => setAsking(false)}>
        Keep
      </button>
    </span>
  );
}

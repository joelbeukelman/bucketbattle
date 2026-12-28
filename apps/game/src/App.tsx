import { useEffect, useMemo, useState } from 'react';
import { BackingDef, CharacterDef, CurriculumDef, EnvironmentDef, GrooveDef, lessonsOf, MusicianDef, RudimentDef, WorldDef } from '@bb/schema';
import { createPlayWorld, Curtain, Game, Home, latest, lookOf, POCKET, setMuted, tierReached, useCurtain, useGame, useSaves, type SavedGame } from '@bb/play';
import backingFile from '../../../assets/data/rudiments/backing.json';
import curriculumFile from '../../../assets/data/rudiments/curriculum.json';
import grooveFile from '../../../assets/data/rudiments/grooves.json';
import rudimentFile from '../../../assets/data/rudiments/pas-40.json';

const load = <T,>(files: Record<string, unknown>, parse: (raw: unknown) => T) => Object.values(files).map(parse);

const worlds = load(import.meta.glob('../../../assets/data/worlds/*.json', { eager: true, import: 'default' }), (r) => WorldDef.parse(r));
const curriculum = CurriculumDef.parse(curriculumFile);
const cast = {
  curriculum,
  lessons: lessonsOf(curriculum, [...RudimentDef.array().parse(rudimentFile), ...GrooveDef.array().parse(grooveFile)]),
  backings: BackingDef.array().parse(backingFile),
  environments: load(import.meta.glob('../../../assets/data/environments/*.json', { eager: true, import: 'default' }), (r) => EnvironmentDef.parse(r)),
  characters: load(import.meta.glob('../../../assets/data/characters/*.json', { eager: true, import: 'default' }), (r) => CharacterDef.parse(r)),
  musicians: load(import.meta.glob('../../../assets/data/musicians/*.json', { eager: true, import: 'default' }), (r) => MusicianDef.parse(r)),
};
const pocket = cast.characters.find((c) => c.role === 'player')!;
useSaves.getState().refit(pocket);
const level = (id: string) => worlds.find((w) => w.id === id);

const first = worlds.find((w) => w.id.endsWith('.level-01'))!;
/** Older saves may name a level that is gone. */
const levelOf = (g: SavedGame) => level(g.world) ?? first;
/** "Level 1 — The Bucket Corner" is too long for a button. */
const levelName = (id: string) => (level(id) ?? first).name.replace(/^.*— /, '');

/** `?map=level-02` skips the home screen and opens that level in the game played last. For tools and bug reports. */
function asked(): string | null {
  const map = new URLSearchParams(location.search).get('map');
  const world = map && worlds.find((w) => w.id.endsWith(`.${map}`));
  if (!world) return null;
  const { games, start, update } = useSaves.getState();
  const game = latest(games)[0];
  if (!game) return start(POCKET, world.id);
  update(game.id, { world: world.id, at: null });
  return game.id;
}

type Screen = { at: 'home'; /** Changing the look of this game's player. */ dressing?: string; /** Their look, or their drums. */ to?: 'look' | 'drums' } | { at: 'play'; game: string };

export function App() {
  const [screen, setScreen] = useState<Screen>(() => {
    const game = asked();
    return game ? { at: 'play', game } : { at: 'home' };
  });
  const { phase, lift, drop } = useCurtain();
  const games = useSaves((s) => s.games);
  const front = useMemo(() => createPlayWorld({ world: first, ...cast }), []);
  // The sound switch is remembered too.
  useEffect(() => {
    setMuted(useSaves.getState().muted);
    useGame.setState({ view: useSaves.getState().view });
    return useGame.subscribe((s, before) => {
      if (s.muted !== before.muted) useSaves.getState().setMuted(s.muted);
      if (s.view !== before.view) useSaves.getState().setView(s.view);
    });
  }, []);

  const playing = screen.at === 'play' ? games.find((g) => g.id === screen.game) : undefined;
  const dressed = screen.at === 'home' ? games.find((g) => g.id === screen.dressing) : undefined;
  const open = (game: string) => drop(() => setScreen({ at: 'play', game }));
  return (
    <>
      {playing ? (
        <Session key={playing.id} game={playing} onHome={() => drop(() => setScreen({ at: 'home' }))} onChangeLook={(to) => drop(() => setScreen({ at: 'home', dressing: playing.id, to }))} onReady={lift} />
      ) : (
        <Home
          play={front}
          levelName={levelName}
          onPlay={open}
          onStart={(who) => open(useSaves.getState().start(who, first.id))}
          dressing={dressed}
          dressingTab={screen.at === 'home' && screen.to === 'drums' ? 'drums' : undefined}
          drum={dressed && levelOf(dressed).playerInstrument}
          onReady={lift}
        />
      )}
      <Curtain phase={phase} />
    </>
  );
}

/** One saved game being played: everything that happens in it is written back. */
function Session({ game, onHome, onChangeLook, onReady }: { game: SavedGame; onHome: () => void; onChangeLook: (to: 'look' | 'drums') => void; onReady: () => void }) {
  const world = levelOf(game);
  const player = lookOf(game.who, useSaves((s) => s.characters), pocket);
  // Moves up when the player is back on the street, not at the winning beat.
  const [tier, setTier] = useState(() => tierReached(world, game.won));
  const play = useMemo(() => createPlayWorld({ world, tier, ...cast, player }), [world, tier, player]);
  const save = (change: Parameters<ReturnType<typeof useSaves.getState>['update']>[1]) => useSaves.getState().update(game.id, change);
  const { next } = world;
  return (
    <Game
      key={world.id}
      play={play}
      won={game.won}
      best={game.best}
      gear={game.gear}
      onGear={(gear) => save({ gear })}
      purse={game.purse}
      onPurse={(purse) => save({ purse })}
      start={game}
      onWin={(won, best) => save({ won, best })}
      // The old map says goodbye after the next level has begun: that spot is not on the new one.
      onPlace={(at, discovered) => useSaves.getState().games.find((g) => g.id === game.id)?.world === world.id && save({ at, discovered })}
      onTier={setTier}
      onNext={
        next
          ? () => {
              save({ world: next });
              setTier(tierReached(level(next)!, game.won));
            }
          : undefined
      }
      onHome={onHome}
      onChangeLook={onChangeLook}
      onReady={onReady}
    />
  );
}

import { useMemo, useState } from 'react';
import { BackingDef, CharacterDef, CurriculumDef, EnvironmentDef, GrooveDef, lessonsOf, MusicianDef, RudimentDef, WorldDef } from '@bb/schema';
import { createPlayWorld, Game, tierReached } from '@bb/play';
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
const level = (id: string) => worlds.find((w) => w.id === id);

/** Progress on this device: the level you're on and every battle won. Losing it only means starting over. */
const SAVE = 'bb-progress-v1';
interface Progress {
  world: string;
  won: string[];
}
function loadProgress(): Progress {
  let saved: Partial<Progress> = {};
  try {
    saved = JSON.parse(localStorage.getItem(SAVE) ?? '{}') ?? {};
  } catch {
    // Unreadable or blocked storage: start fresh.
  }
  // `?map=level-02` opens a level directly.
  const asked = worlds.find((w) => w.id.endsWith(`.${new URLSearchParams(location.search).get('map')}`));
  return {
    world: (asked ?? level(saved.world ?? '') ?? worlds.find((w) => w.id.endsWith('.level-01'))!).id,
    won: Array.isArray(saved.won) ? saved.won.filter((x) => typeof x === 'string') : [],
  };
}

export function App() {
  const [progress, setProgress] = useState(loadProgress);
  const [tier, setTier] = useState(() => tierReached(level(progress.world)!, progress.won));
  const play = useMemo(() => createPlayWorld({ world: level(progress.world)!, tier, ...cast }), [progress.world, tier]);
  const save = (next: Partial<Progress>) =>
    setProgress((p) => {
      const all = { ...p, ...next };
      try {
        localStorage.setItem(SAVE, JSON.stringify(all));
      } catch {
        // Playing still works without saving.
      }
      return all;
    });
  const { next } = play.world;
  const goOn = (world: string) => {
    save({ world });
    setTier(tierReached(level(world)!, progress.won));
  };
  return <Game key={progress.world} play={play} won={progress.won} onWin={(won) => save({ won })} onTier={setTier} onNext={next ? () => goOn(next) : undefined} />;
}

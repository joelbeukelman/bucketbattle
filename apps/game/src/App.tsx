import { CharacterDef, EnvironmentDef, MusicianDef, WorldDef } from '@bb/schema';
import { createPlayWorld, Game } from '@bb/play';

const load = <T,>(files: Record<string, unknown>, parse: (raw: unknown) => T) => Object.values(files).map(parse);

const worlds = load(import.meta.glob('../../../assets/data/worlds/*.json', { eager: true, import: 'default' }), (r) => WorldDef.parse(r));
/** Levels aren't chained yet, so `?map=level-02` opens a later one directly. Anything else starts at level 1. */
const wanted = new URLSearchParams(location.search).get('map') ?? 'level-01';
const world = worlds.find((w) => w.id.endsWith(`.${wanted}`)) ?? worlds.find((w) => w.id.endsWith('.level-01'))!;

/** The map being played, validated once at startup. Data-first: the scene only reads this. */
const play = createPlayWorld({
  world,
  environments: load(import.meta.glob('../../../assets/data/environments/*.json', { eager: true, import: 'default' }), (r) => EnvironmentDef.parse(r)),
  characters: load(import.meta.glob('../../../assets/data/characters/*.json', { eager: true, import: 'default' }), (r) => CharacterDef.parse(r)),
  musicians: load(import.meta.glob('../../../assets/data/musicians/*.json', { eager: true, import: 'default' }), (r) => MusicianDef.parse(r)),
});

export function App() {
  return <Game play={play} />;
}

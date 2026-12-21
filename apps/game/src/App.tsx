import { CharacterDef, EnvironmentDef, MusicianDef, WorldDef } from '@bb/schema';
import { createPlayWorld, Game } from '@bb/play';
import level01 from '../../../assets/data/worlds/level-01.json';

const load = <T,>(files: Record<string, unknown>, parse: (raw: unknown) => T) => Object.values(files).map(parse);

/** Level 1, validated once at startup. Data-first: the scene only reads this. */
const play = createPlayWorld({
  world: WorldDef.parse(level01),
  environments: load(import.meta.glob('../../../assets/data/environments/*.json', { eager: true, import: 'default' }), (r) => EnvironmentDef.parse(r)),
  characters: load(import.meta.glob('../../../assets/data/characters/*.json', { eager: true, import: 'default' }), (r) => CharacterDef.parse(r)),
  musicians: load(import.meta.glob('../../../assets/data/musicians/*.json', { eager: true, import: 'default' }), (r) => MusicianDef.parse(r)),
});

export function App() {
  return <Game play={play} />;
}

import { CharacterDef, MusicianDef, WorldDef } from '@bb/schema';
import { layoutWorld, resolvePoint } from '@bb/world';
import level01 from '../../../assets/data/worlds/level-01.json';

/** The active world, validated once at startup. Data-first: the scene only reads this. */
export const world = WorldDef.parse(level01);
export const layout = layoutWorld(world);
export const spawn = resolvePoint(layout, world.spawn.position);

const load = <T>(files: Record<string, unknown>, parse: (raw: unknown) => T) => Object.values(files).map(parse);
const characters = load(import.meta.glob('../../../assets/data/characters/*.json', { eager: true, import: 'default' }), (r) => CharacterDef.parse(r));
const musicians = load(import.meta.glob('../../../assets/data/musicians/*.json', { eager: true, import: 'default' }), (r) => MusicianDef.parse(r));

/** The character model for an encounter's musician. Broken links fail loudly at startup. */
function characterFor(musicianId: string): CharacterDef {
  const musician = musicians.find((m) => m.id === musicianId);
  const character = characters.find((c) => c.id === musician?.characterId);
  if (!character) throw new Error(`no character for musician "${musicianId}"`);
  return character;
}

export const encounters = world.encounters.map((e) => ({ ...e, at: resolvePoint(layout, e.position), character: characterFor(e.musicianId) }));

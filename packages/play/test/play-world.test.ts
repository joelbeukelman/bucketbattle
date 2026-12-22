import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CharacterDef, EnvironmentDef, MusicianDef, WorldDef } from '@bb/schema';
import { createPlayWorld } from '../src/play-world';

const read = <T>(dir: string, parse: (raw: unknown) => T) =>
  readdirSync(`assets/data/${dir}`).map((f) => parse(JSON.parse(readFileSync(`assets/data/${dir}/${f}`, 'utf8'))));
const worlds = read('worlds', (r) => WorldDef.parse(r));
const sources = {
  environments: read('environments', (r) => EnvironmentDef.parse(r)),
  musicians: read('musicians', (r) => MusicianDef.parse(r)),
  characters: read('characters', (r) => CharacterDef.parse(r)),
};

describe('game data links up', () => {
  it('every map plays in its own environment with its whole cast', () => {
    for (const world of worlds) expect(createPlayWorld({ world, ...sources }).encounters).toHaveLength(world.encounters.length);
  });

  it('every environment works on the map it is framed for', () => {
    for (const env of sources.environments) {
      const world = worlds.find((w) => w.id === env.map)!;
      expect(createPlayWorld({ world, ...sources, environmentId: env.id }).environment.id).toBe(env.id);
    }
  });

  it('every character has a musician, so any of them can be placed on a map', () => {
    expect(sources.musicians.map((m) => m.characterId).sort()).toEqual(sources.characters.filter((c) => c.role === 'musician').map((c) => c.id).sort());
  });

  it('levels lead to maps that exist', () => {
    for (const w of worlds) if (w.next) expect(worlds.map((x) => x.id)).toContain(w.next);
  });

  it('a broken link fails loudly', () => {
    expect(() => createPlayWorld({ world: worlds[0]!, ...sources, environmentId: 'env.nope' })).toThrow(/env\.nope/);
    expect(() => createPlayWorld({ world: worlds[0]!, ...sources, musicians: [] })).toThrow(/no character/);
  });
});

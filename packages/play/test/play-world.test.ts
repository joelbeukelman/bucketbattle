import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CharacterDef, EnvironmentDef, MusicianDef, WorldDef } from '@bb/schema';
import { solidFor } from '@bb/world';
import { createPlayWorld } from '../src/play-world';
import { battleStage } from '../src/battle/stage-layout';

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

describe('battles are staged where the musician was met', () => {
  it('keeps the place around them and leaves nothing between camera and drummers', () => {
    for (const world of worlds) {
      const play = createPlayWorld({ world, ...sources });
      for (const e of play.encounters) {
        const { layout, position: [x, , z], yaw } = battleStage(play.layout, e);
        expect(layout.props.length, e.id).toBeGreaterThan(10);
        expect(layout.facades.length, e.id).toBeGreaterThan(50);
        const solids = [
          ...layout.blocks.flatMap((b) => b.lots.filter((l) => l.kind === 'building').map((l) => l.rect)),
          ...layout.props.filter((p) => p.y < 3).flatMap((p) => solidFor(p) ?? []),
        ];
        // The camera stands about 7 m out; walk the view from there to both drummers.
        for (let near = 0; near <= 7; near += 0.5)
          for (const side of [-1.1, 0, 1.1]) {
            const px = x + Math.sin(yaw) * near + Math.cos(yaw) * side;
            const pz = z + Math.cos(yaw) * near - Math.sin(yaw) * side;
            expect(solids.some((r) => px > r.x && px < r.x + r.w && pz > r.z && pz < r.z + r.d), `${e.id} blocked ${near} m out`).toBe(false);
          }
      }
    }
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BackingDef, CharacterDef, CurriculumDef, EnvironmentDef, GrooveDef, lessonsOf, MusicianDef, RudimentDef, WorldDef } from '@bb/schema';
import { solidFor } from '@bb/world';
import { createPlayWorld, tierReached } from '../src/play-world';
import { battleStage, stageSpot } from '../src/battle/stage-layout';
import { onKerb } from '../src/battle/kerb';
import { cornerOf, crowdAt, CROWD, inFront, wakeOf } from '../src/scene/corner';

const read = <T>(dir: string, parse: (raw: unknown) => T) =>
  readdirSync(`assets/data/${dir}`).map((f) => parse(JSON.parse(readFileSync(`assets/data/${dir}/${f}`, 'utf8'))));
const worlds = read('worlds', (r) => WorldDef.parse(r));
const rudiments = (f: string) => JSON.parse(readFileSync(`assets/data/rudiments/${f}.json`, 'utf8'));
const curriculum = CurriculumDef.parse(rudiments('curriculum'));
const sources = {
  curriculum,
  lessons: lessonsOf(curriculum, [...RudimentDef.array().parse(rudiments('pas-40')), ...GrooveDef.array().parse(rudiments('grooves'))]),
  backings: BackingDef.array().parse(rudiments('backing')),
  environments: read('environments', (r) => EnvironmentDef.parse(r)),
  musicians: read('musicians', (r) => MusicianDef.parse(r)),
  characters: read('characters', (r) => CharacterDef.parse(r)),
};

describe('game data links up', () => {
  it('every map plays in its own environment, with everyone who is in town by its last season', () => {
    for (const world of worlds) expect(createPlayWorld({ world, tier: world.tiers.at(-1), ...sources }).encounters).toHaveLength(world.encounters.length);
  });

  it('everyone on a map teaches their own lessons of its tier, with a band', () => {
    const setlist = (id: string) => Object.fromEntries(createPlayWorld({ world: worlds.find((w) => w.id.endsWith(id))!, ...sources }).encounters.map((e) => [e.label, e.battle.lessons.map((l) => l.id)]));
    expect(setlist('level-01')).toEqual({ Gallon: ['pulse', 'single-stroke-roll', 'single-paradiddle'] });
    expect(setlist('level-02')).toEqual({
      Rudy: ['flam', 'flam-accent', 'inverted-flam-tap'],
      Deuce: ['fours', 'gallop', 'single-stroke-four'],
      Bap: ['boom-bap', 'boom-boom-bap', 'the-and'],
      Casey: ['boom-chicka', 'shuffle', 'train'],
      Dot: ['triplet-steps', 'triplets', 'comping'],
      Click: ['paradiddle-walk', 'double-paradiddle', 'triple-paradiddle'],
      Rook: ['corner-shuffle', 'crown-gallop', 'crate-dig', 'rooks-move'],
    });
    for (const world of worlds) for (const tier of world.tiers) for (const e of createPlayWorld({ world, tier, ...sources }).encounters) expect(e.battle.backings.every(Boolean), e.id).toBe(true);
  });

  it('beating everyone moves a level up a season, on the same map, with that season’s boss in town (ADR-0020)', () => {
    const world = worlds.find((w) => w.tiers.length > 1)!;
    const at = (tier: number) => createPlayWorld({ world, tier, ...sources }).encounters;
    const ids = (tier: number) => at(tier).filter((e) => !e.retired).map((e) => e.id);
    expect(world.tiers).toEqual([1, 2, 3]);
    expect(tierReached(world, [])).toBe(1);
    expect(at(1).map((e) => e.label)).toEqual(['Rudy', 'Deuce', 'Bap', 'Casey', 'Dot', 'Click', 'Rook']);
    expect(tierReached(world, ids(1).slice(1))).toBe(1);
    expect(tierReached(world, ids(1))).toBe(2);
    // Rook's season is over: still there, beaten, playing season one again. Cadence has come to town.
    expect(at(2).map((e) => [e.label, e.retired, e.songs.length])).toEqual([
      ['Rudy', false, 2], ['Deuce', false, 2], ['Bap', false, 2], ['Casey', false, 2], ['Dot', false, 2], ['Click', false, 2], ['Rook', true, 1], ['Cadence', false, 1],
    ]);
    expect(tierReached(world, [...ids(1), ...ids(2)])).toBe(3);
    expect(at(3).map((e) => e.label).sort()).toEqual(['Bap', 'Cadence', 'Casey', 'Click', 'Deuce', 'Dot', 'Echo', 'Rook', 'Rudy']);
    expect(tierReached(world, world.tiers.flatMap(ids))).toBe(3);
    expect(createPlayWorld({ world, tier: 2, ...sources }).layout).toBe(createPlayWorld({ world, tier: 1, ...sources }).layout);
  });

  it('together the levels teach every lesson once', () => {
    const taught = worlds.flatMap((world) => world.tiers.flatMap((tier) => createPlayWorld({ world, tier, ...sources }).encounters.filter((e) => !e.retired).flatMap((e) => e.battle.lessons.map((l) => l.id))));
    expect(taught.sort()).toEqual(sources.lessons.filter((l) => !l.encore).map((l) => l.id).sort());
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
    expect(() => createPlayWorld({ world: worlds[0]!, ...sources, lessons: [] })).toThrow(/teaches nothing/);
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

describe('corners that wake up (ADR-0009)', () => {
  // Their last season, so every musician is in town.
  const plays = worlds.map((world) => createPlayWorld({ world, tier: world.tiers.at(-1), ...sources }));

  it('have room for people, on the pavement, out of walls, and never between you and the battle', () => {
    for (const { encounters, layout } of plays)
      for (const e of encounters) {
        const { spots, poles } = cornerOf(layout, e);
        expect(spots.length, e.label).toBeGreaterThanOrEqual(4);
        const { x, z, yaw } = stageSpot(e);
        for (const [px, pz] of [...spots, ...poles]) {
          expect(onKerb(layout, px, pz), e.label).toBe(true);
          expect(layout.colliders.some((r) => px > r.x && px < r.x + r.w && pz > r.z && pz < r.z + r.d), e.label).toBe(false);
          const near = (px - x) * Math.sin(yaw) + (pz - z) * Math.cos(yaw);
          const side = (px - x) * Math.cos(yaw) - (pz - z) * Math.sin(yaw);
          if (near > 0 && !inFront({ x, z, yaw }, px, pz)) expect(Math.abs(side), e.label).toBeGreaterThan(3.5);
          else if (near > 0) expect(Math.abs(side), e.label).toBeGreaterThan(near * 0.9);
        }
      }
  });

  it('fill up battle by battle', () => {
    const [e] = plays[0]!.encounters;
    expect(crowdAt(wakeOf(e!, 1, new Set()))).toBe(0);
    expect(crowdAt(wakeOf(e!, 1, new Set([e!.id])))).toBe(CROWD);
    expect([0.2, 0.4, 0.6, 0.8, 1].map(crowdAt)).toEqual([2, 3, 4, 6, 7]);
  });
});

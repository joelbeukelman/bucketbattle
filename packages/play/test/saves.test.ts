import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CharacterDef } from '@bb/schema';
import { latest, lookOf, POCKET, readSaves, SAVE_KEY, useSaves } from '../src/saves';

const kid = CharacterDef.parse(JSON.parse(readFileSync('assets/data/characters/07-kid.json', 'utf8')));
const NOW = 1_800_000_000_000;

describe('reading saves', () => {
  it('starts empty', () => {
    expect(readSaves(null, null)).toEqual({ games: [], characters: [], draft: null, muted: false, view: 'city' });
  });

  it('turns the one game of earlier versions into a saved game, once', () => {
    const { games } = readSaves(null, JSON.stringify({ world: 'world.nyc.level-02', won: ['a', 7, 'b'] }), NOW);
    expect(games).toMatchObject([{ who: POCKET, world: 'world.nyc.level-02', won: ['a', 'b'], at: null, updated: NOW }]);
    // Deleted since: it must not come back.
    expect(readSaves('{"games":[]}', '{"won":["a"]}').games).toEqual([]);
  });

  it('keeps what it can of a damaged file', () => {
    expect(readSaves('not json', null).games).toEqual([]);
    const { games, characters } = readSaves(JSON.stringify({ characters: [{ id: 'x', look: { skin: 'blue' } }, { id: 'y', look: kid }], games: [null, { id: 'g', who: 'x', world: 'w', won: 'no', at: { x: 1, z: null } }] }), null);
    expect(characters.map((c) => c.id)).toEqual(['y']);
    expect(games).toMatchObject([{ id: 'g', who: POCKET, won: [], at: null, discovered: [] }]);
  });
});

describe('saving', () => {
  const disk = new Map<string, string>();
  beforeEach(() => {
    disk.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) });
    useSaves.setState({ games: [], characters: [], draft: null, muted: false, kept: true });
  });
  const reread = () => readSaves(disk.get(SAVE_KEY)!, null);

  it('writes a game down as it goes, and reads back the same', () => {
    const who = useSaves.getState().keep({ ...kid, name: 'Maple' });
    const id = useSaves.getState().start(who, 'one');
    useSaves.getState().update(id, { won: ['a'], at: { x: 1, z: 2, heading: 3 }, discovered: ['0,1'] });
    expect(reread().games).toEqual(useSaves.getState().games);
    expect(lookOf(reread().games[0]!.who, reread().characters, kid).name).toBe('Maple');
    expect(latest(reread().games)[0]).toMatchObject({ id, won: ['a'], at: { x: 1, z: 2, heading: 3 } });
  });

  it('starts the next level at its own beginning, with the wins', () => {
    const id = useSaves.getState().start(POCKET, 'one');
    useSaves.getState().update(id, { won: ['a'], at: { x: 1, z: 2, heading: 3 }, discovered: ['0,1'] });
    useSaves.getState().update(id, { world: 'two' });
    expect(useSaves.getState().games[0]).toMatchObject({ world: 'two', won: ['a'], at: null, discovered: [] });
  });

  it('never drops a character someone is playing', () => {
    const { keep, start, forget, remove } = useSaves.getState();
    const who = keep(kid);
    const id = start(who, 'one');
    forget(who);
    expect(useSaves.getState().characters).toHaveLength(1);
    remove(id);
    forget(who);
    expect(reread()).toMatchObject({ games: [], characters: [] });
  });

  it('says so when the browser will not store anything, and plays on', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('blocked'); } });
    useSaves.getState().start(POCKET, 'one');
    expect(useSaves.getState()).toMatchObject({ kept: false, games: [{ who: POCKET }] });
  });

  it("brings saved characters up to Pocket's proportions, once, and keeps what was chosen", () => {
    const { measured: _, street: __, ...rest } = kid;
    const old = CharacterDef.parse({ ...rest, form: 'classic', name: 'Maple', skin: '#8a573a', body: { ...kid.body, height: 1.6, build: 1.2 } });
    const who = useSaves.getState().keep(old);
    const id = useSaves.getState().start(who, 'one');
    useSaves.getState().update(id, { won: ['a'] });
    useSaves.getState().setDraft(old);
    useSaves.getState().refit(kid);
    expect(reread().characters).toEqual([{ id: who, look: { ...old, history: [], form: 'sculpted', measured: kid.measured } }]);
    expect(reread().draft).toMatchObject({ form: 'sculpted', name: 'Maple' });
    expect(reread().games[0]).toMatchObject({ id, who, won: ['a'] });
    const { characters } = useSaves.getState();
    useSaves.getState().refit(kid);
    expect(useSaves.getState().characters).toBe(characters);
  });
});

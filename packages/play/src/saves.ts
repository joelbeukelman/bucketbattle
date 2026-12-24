import { create } from 'zustand';
import { CharacterDef } from '@bb/schema';
import { isView, type View } from './scene/views';
import { gearFrom, PLAIN, type Gear } from './career';
import { EMPTY, purseFrom, type Purse } from './purse';

/** Where you were standing, in metres. */
export interface Spot {
  x: number;
  z: number;
  heading: number;
}
export interface SavedCharacter {
  id: string;
  look: CharacterDef;
}
export interface SavedGame {
  id: string;
  /** Whose game it is: a `SavedCharacter`, or `POCKET`. */
  who: string;
  world: string;
  /** Every battle won. Ids are unique across levels. */
  won: string[];
  /** Best score of each battle won, 0 to 1. Stars and fans are worked out from it (career.ts). */
  best: Record<string, number>;
  /** What the player drums with. */
  gear: Gear;
  /** Tips earned and spent, and what they bought (purse.ts). */
  purse: Purse;
  /** null = at the start of the level. */
  at: Spot | null;
  /** Blocks seen on this level's map. */
  discovered: string[];
  created: number;
  updated: number;
}
interface Saves {
  games: SavedGame[];
  characters: SavedCharacter[];
  /** A character still being made. */
  draft: CharacterDef | null;
  muted: boolean;
  view: View;
}

/** The game's own kid, for anyone who would rather just play. */
export const POCKET = 'pocket';
export const SAVE_KEY = 'bb-save-v2';
/** One game, before there were characters. Read once, left alone. */
const OLD_KEY = 'bb-progress-v1';

const text = (v: unknown): v is string => typeof v === 'string' && v !== '';
const texts = (v: unknown) => (Array.isArray(v) ? v.filter(text) : []);
const number = (v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const scores = (v: unknown): Record<string, number> => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, s]) => typeof s === 'number' && s >= 0 && s <= 1)) : {});
const json = (raw: string | null): Record<string, any> => {
  try {
    const v = JSON.parse(raw ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};
const look = (v: unknown) => {
  const parsed = CharacterDef.safeParse(v);
  return parsed.success ? parsed.data : null;
};

/** Reads what is stored, keeping whatever still makes sense. `old` is the single game saved before this version. */
export function readSaves(raw: string | null, old: string | null, now = Date.now()): Saves {
  const all = json(raw);
  const characters = (Array.isArray(all.characters) ? all.characters : []).flatMap((c: any): SavedCharacter[] => {
    const def = look(c?.look);
    return def && text(c.id) ? [{ id: c.id, look: def }] : [];
  });
  const games = (Array.isArray(all.games) ? all.games : []).flatMap((g: any): SavedGame[] => {
    if (!g || !text(g.id) || !text(g.world)) return [];
    const at = g.at && [g.at.x, g.at.z, g.at.heading].every(Number.isFinite) ? { x: g.at.x, z: g.at.z, heading: g.at.heading } : null;
    // A game whose character can't be read goes on as Pocket rather than being lost.
    const who = characters.some((c) => c.id === g.who) ? g.who : POCKET;
    const purse = purseFrom(g.purse);
    return [{ id: g.id, who, world: g.world, won: texts(g.won), best: scores(g.best), gear: gearFrom(g.gear, purse), purse, at, discovered: texts(g.discovered), created: number(g.created, now), updated: number(g.updated, now) }];
  });
  if (raw === null) {
    const before = json(old);
    const won = texts(before.won);
    if (won.length || text(before.world)) games.push({ id: 'first', who: POCKET, world: text(before.world) ? before.world : '', won, best: {}, gear: PLAIN, purse: EMPTY, at: null, discovered: [], created: now, updated: now });
  }
  return { games, characters, draft: look(all.draft), muted: all.muted === true, view: isView(all.view) ? all.view : 'city' };
}

const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

interface SavesStore extends Saves {
  /** False when this browser won't store anything: playing works, but nothing is kept. */
  kept: boolean;
  /** Returns the new game's id. */
  start: (who: string, world: string) => string;
  update: (id: string, change: Partial<Omit<SavedGame, 'id' | 'created' | 'updated'>>) => void;
  remove: (id: string) => void;
  /** Adds a character, or changes the one with this id. Returns the id. */
  keep: (look: CharacterDef, id?: string) => string;
  /** Only for characters nobody is playing. */
  forget: (id: string) => void;
  /** Gives every saved character, and the one being made, the proportions Pocket has now. Everything the player chose stays. */
  refit: (pocket: CharacterDef) => void;
  setDraft: (draft: CharacterDef | null) => void;
  setMuted: (muted: boolean) => void;
  setView: (view: View) => void;
}

export const useSaves = create<SavesStore>((set, get) => {
  const save = (change: Partial<Saves>) => {
    const { games, characters, draft, muted, view } = { ...get(), ...change };
    let kept = true;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ games, characters, draft, muted, view }));
    } catch {
      kept = false;
    }
    set({ ...change, kept });
  };
  return {
    ...readSaves(stored(SAVE_KEY), stored(OLD_KEY)),
    kept: true,
    start: (who, world) => {
      const id = newId();
      const now = Date.now();
      save({ games: [...get().games, { id, who, world, won: [], best: {}, gear: PLAIN, purse: EMPTY, at: null, discovered: [], created: now, updated: now }] });
      return id;
    },
    update: (id, change) => {
      // Another level is another map.
      const fresh = (g: SavedGame) => (change.world && change.world !== g.world ? { at: null, discovered: [] } : {});
      save({ games: get().games.map((g) => (g.id === id ? { ...g, ...fresh(g), ...change, updated: Date.now() } : g)) });
    },
    remove: (id) => save({ games: get().games.filter((g) => g.id !== id) }),
    keep: (def, id = newId()) => {
      const mine = { id, look: { ...def, history: [] } };
      const { characters } = get();
      save({ characters: characters.some((c) => c.id === id) ? characters.map((c) => (c.id === id ? mine : c)) : [...characters, mine] });
      return id;
    },
    forget: (id) => {
      if (!get().games.some((g) => g.who === id)) save({ characters: get().characters.filter((c) => c.id !== id) });
    },
    refit: ({ form, measured }) => {
      const fits = (l: CharacterDef) => l.form === form && JSON.stringify(l.measured) === JSON.stringify(measured);
      const { characters, draft } = get();
      if (characters.every((c) => fits(c.look)) && (!draft || fits(draft))) return;
      save({ characters: characters.map((c) => (fits(c.look) ? c : { ...c, look: { ...c.look, form, measured } })), draft: draft && { ...draft, form, measured } });
    },
    setDraft: (draft) => save({ draft }),
    setView: (view) => get().view !== view && save({ view }),
    setMuted: (muted) => get().muted !== muted && save({ muted }),
  };
});

/** The game played last comes first. */
export const latest = (games: readonly SavedGame[]) => [...games].sort((a, b) => b.updated - a.updated);
export const lookOf = (who: string, characters: readonly SavedCharacter[], pocket: CharacterDef) => characters.find((c) => c.id === who)?.look ?? pocket;

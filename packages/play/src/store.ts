import { create } from 'zustand';
import { loadStation, saveStation } from './radio/stations';
import { loadWireless, saveWireless, type Wireless } from './wireless';
import { PLAIN, type Gear } from './career';
import { EMPTY, type Purse } from './purse';
import { CITY_YAW, type View } from './scene/views';

/** Steps of the gameplay flow, ticked off the first time they happen in a run (studio playtest). */
export type Milestone = 'walked' | 'opened-map' | 'found-musician' | 'challenged' | 'won';

interface GameState {
  milestones: Set<Milestone>;
  reach: (m: Milestone) => void;
  /** Tap-to-move destination (world x, z) or null. */
  target: [number, number] | null;
  /** The musician or the door you tapped, on your way there: they battle you once you are there, beaten or not, and doors open. */
  asked: string | null;
  nearbyEncounter: string | null;
  /** The door you stand at. Never together with a musician: the nearer one counts. */
  nearbyPlace: string | null;
  /** Encounters walked up to in this run; the edge arrow moves on to the next one. */
  met: Set<string>;
  /** Battles won, by encounter id. Ids are unique across levels, so progress carries over. */
  won: Set<string>;
  /** Best score of each, 0 to 1. */
  best: Record<string, number>;
  /** What the player drums with. */
  gear: Gear;
  /** Tips earned and spent, and what they bought. */
  purse: Purse;
  /** The musician you are face to face with, or battling. Nobody walks meanwhile. */
  battle: string | null;
  /** Whose corner you are busking on, and whether your drums are out yet. Nobody walks meanwhile. */
  busking: { id: string; on: boolean } | null;
  /** The corner whose performing spot you tapped, on your way there: you start performing once you stand on it (ADR-0022). */
  toPerform: string | null;
  /** The place you are going into, are in, or are coming out of. The street is only drawn on the way. */
  visiting: { id: string; stage: 'in' | 'inside' | 'out' } | null;
  mapOpen: boolean;
  /** Everything stands still behind the pause menu. */
  paused: boolean;
  discovered: Set<string>;
  toast: string | null;
  muted: boolean;
  /** How you look at the street. Kept across levels and battles. */
  view: View;
  /** The camera is, or is on its way to or from, down among the buildings, so they need all their sides. */
  low: boolean;
  setView: (view: View) => void;
  /** Id of the radio station you're tuned to; null is off. Remembered on this device. */
  station: string | null;
  setStation: (id: string | null) => void;
  /** Remembered on this device; null until measured. */
  wireless: Wireless | null;
  setWireless: (wireless: Wireless) => void;
  setTarget: (t: [number, number] | null, asked?: string | null) => void;
  setNearby: (id: string | null) => void;
  win: (id: string, score: number) => void;
  setBattle: (id: string | null) => void;
  setBusking: (id: string | null) => void;
  /** Go in at a door. */
  visit: (id: string) => void;
  toggleMap: (open?: boolean) => void;
  setPaused: (paused: boolean) => void;
  discover: (keys: string[]) => void;
  showToast: (msg: string) => void;
}

export const useGame = create<GameState>((set, get) => ({
  milestones: new Set(),
  reach: (m) => {
    if (!get().milestones.has(m)) set({ milestones: new Set([...get().milestones, m]) });
  },
  target: null,
  asked: null,
  nearbyEncounter: null,
  nearbyPlace: null,
  met: new Set(),
  won: new Set(),
  best: {},
  gear: PLAIN,
  purse: EMPTY,
  battle: null,
  busking: null,
  toPerform: null,
  visiting: null,
  mapOpen: false,
  paused: false,
  discovered: new Set(),
  toast: null,
  muted: false,
  view: 'city',
  low: false,
  setView: (view) => set({ view, target: null, asked: null }),
  station: loadStation(),
  setStation: (station) => {
    set({ station });
    saveStation(station);
  },
  wireless: loadWireless(),
  setWireless: (wireless) => {
    set({ wireless });
    saveWireless(wireless);
  },
  // Somewhere new to go is not the performing spot you were on your way to.
  setTarget: (target, asked = null) => set({ target, asked, ...(target && { toPerform: null }) }),
  setNearby: (nearbyEncounter) => {
    set({ nearbyEncounter });
    if (!nearbyEncounter) return;
    get().reach('found-musician');
    if (!get().met.has(nearbyEncounter)) set({ met: new Set([...get().met, nearbyEncounter]) });
  },
  win: (id, score) => {
    get().reach('won');
    const { won, best } = get();
    // Winning again changes nothing unless it went better.
    if (!won.has(id) || score > (best[id] ?? 0)) set({ won: new Set([...won, id]), best: { ...best, [id]: Math.max(score, best[id] ?? 0) } });
  },
  setBattle: (battle) => {
    set({ battle, target: null, asked: null, ...(battle && { mapOpen: false, toPerform: null }) });
  },
  setBusking: (id) => set({ busking: id ? { id, on: false } : null, target: null, asked: null, toPerform: null, mapOpen: false }),
  visit: (id) => {
    if (!occupied(get())) set({ visiting: { id, stage: 'in' }, target: null, asked: null, toPerform: null, mapOpen: false });
  },
  toggleMap: (open) => {
    const mapOpen = open ?? !get().mapOpen;
    set({ mapOpen });
    if (mapOpen) get().reach('opened-map');
  },
  setPaused: (paused) => {
    if (get().paused !== paused) set({ paused });
  },
  discover: (keys) => {
    const cur = get().discovered;
    if (keys.every((k) => cur.has(k))) return;
    set({ discovered: new Set([...cur, ...keys]) });
  },
  showToast: (toast) => {
    set({ toast });
    setTimeout(() => get().toast === toast && set({ toast: null }), 2500);
  },
}));

/** Your feet and the camera are not yours to steer. */
export const occupied = ({ battle, busking, visiting }: Pick<GameState, 'battle' | 'busking' | 'visiting'>) => !!(battle || busking || visiting);

/**
 * Per-frame values live outside React state so the render loop never triggers re-renders.
 * The scene writes, HUD canvases read in their own rAF loops.
 */
export const live = {
  player: { x: 0, z: 0, heading: 0 },
  cameraYaw: CITY_YAW,
  /** Set by the player's own body: the ground they stand on, and their eyes above it. */
  ground: 0,
  eye: 2,
  /** Where a held finger is steering you right now. */
  steer: null as [number, number] | null,
  /** On your way somewhere, face first: the camera comes along. */
  walking: false,
  /** When the view was last turned by hand, in ms: the camera then leaves it alone for a while. */
  turned: -Infinity,
  /** Smoothed camera distance and look-at point; the shadow box fits to them. */
  cameraDist: 46,
  focus: { x: 0, z: 0 },
  arrow: null as HTMLDivElement | null,
};

/** Back to the start of a run: nobody nearby, only the given battles won and blocks seen. */
export function resetGame({ won = [], best = {}, discovered = [], gear = PLAIN, purse = EMPTY }: { won?: Iterable<string>; best?: Record<string, number>; discovered?: Iterable<string>; gear?: Gear; purse?: Purse } = {}) {
  live.steer = null;
  useGame.setState({ target: null, asked: null, nearbyEncounter: null, nearbyPlace: null, met: new Set(), won: new Set(won), best, gear, purse, battle: null, busking: null, toPerform: null, visiting: null, mapOpen: false, paused: false, discovered: new Set(discovered), toast: null, milestones: new Set() });
}

/** Put the player at a world position (metres). The camera catches up on its own. */
export function teleport(x: number, z: number) {
  Object.assign(live.player, { x, z });
  useGame.getState().setTarget(null);
}
